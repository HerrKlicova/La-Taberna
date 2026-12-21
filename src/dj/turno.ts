import type Anthropic from "@anthropic-ai/sdk";
import { env } from "../config/env.js";
import { costeUsd } from "../config/precios.js";
import { buscarPnj } from "../comun/confianza.js";
import { obtenerSistema } from "../engine/registro.js";
import { rngSeguro } from "../engine/rng.js";
import type { ResultadoMecanico, Rng, TiradaAnunciada } from "../engine/tipos.js";
import {
  costeCampana,
  costeMes,
  estadoActual,
  guardarTurno,
  listarLore,
  listarResumenes,
  listarTurnos,
  obtenerCampana,
  obtenerPersonaje,
  registrarUso,
} from "../db/repos.js";
import { clienteLLM, textoDe } from "./claude.js";
import { construirContexto, inicioVentana } from "./contexto.js";
import { aplicarHerramientaMundo, esHerramientaMundo, herramientasMundo, type EfectosTurno } from "./herramientasMundo.js";
import { asegurarResumenes } from "./memoria.js";
import type { Opcion } from "./mundo.js";
import { filtroMarca, schemaOpciones, separarOpciones, SISTEMA_OPCIONES } from "./opciones.js";

const MODELO_OPCIONES = "claude-haiku-5-5";

/** Si el narrador no propuso opciones, las pide aparte a Haiku (unas décimas de céntimo). */
async function opcionesDeRespaldo(
  campanaId: string,
  turno: number,
  narracion: string,
  uso: UsoTurno,
  sistema: ReturnType<typeof obtenerSistema>,
): Promise<Opcion[]> {
  const habilidades = sistema.movimientos.map((m) => m.id);
  const dificultades = sistema.id === "d20" ? ["muy_facil", "facil", "normal", "dificil", "muy_dificil", "casi_imposible"] : ["normal"];
  const m = await clienteLLM().crear({
    modelo: MODELO_OPCIONES,
    system: [{ type: "text", text: SISTEMA_OPCIONES }],
    messages: [{ role: "user", content: `Final de la escena:\n${narracion.slice(-1500)}` }],
    maxTokens: 400,
    formatoJson: schemaOpciones(habilidades, dificultades),
  });
  const coste = costeUsd(MODELO_OPCIONES, m.usage);
  uso.llamadas++;
  uso.input += m.usage.input_tokens;
  uso.output += m.usage.output_tokens;
  uso.costeUsd += coste;
  await registrarUso({
    campanaId,
    turno,
    proposito: "opciones",
    modelo: MODELO_OPCIONES,
    input: m.usage.input_tokens,
    cacheWrite: 0,
    cacheRead: 0,
    output: m.usage.output_tokens,
    costeUsd: coste,
  });
  const datos = JSON.parse(textoDe(m)) as { opciones?: Opcion[] };
  return Array.isArray(datos.opciones) ? datos.opciones.filter((o) => o && typeof o.texto === "string" && o.texto.trim() !== "").slice(0, 4) : [];
}

export type EventoTurno =
  | { tipo: "texto"; texto: string }
  | { tipo: "tirada"; resultado: ResultadoMecanico }
  | { tipo: "cambio"; herramienta: string; ok: boolean; mensaje: string; entrada: unknown; datos?: Record<string, unknown>; automatico?: boolean }
  | { tipo: "aviso"; mensaje: string }
  | { tipo: "opciones"; opciones: Opcion[] };

export interface UsoTurno {
  llamadas: number;
  input: number;
  cacheWrite: number;
  cacheRead: number;
  output: number;
  costeUsd: number;
}

export interface ResultadoTurno {
  numero: number;
  narracion: string;
  opciones: Opcion[];
  uso: UsoTurno;
  costeCampana: number;
  costeMes: number;
}

export class ErrorTurno extends Error {}

const MAX_ITERACIONES = 5;
const MAX_MOVIMIENTOS = 2;
const bloqueos = new Set<string>();

interface Cambio {
  herramienta: string;
  entrada: unknown;
  ok: boolean;
  mensaje: string;
  automatico?: boolean;
  datos?: Record<string, unknown>;
  /** Índice del movimiento tras el que se aplicó (para comprobar consecuencias). */
  trasMovimiento: number;
}

export async function jugarTurno(
  campanaId: string,
  accion: string,
  emitir: (e: EventoTurno) => void,
  opciones: { rng?: Rng; /** Índice de la opción sugerida que se ha pulsado. */ opcion?: number | null } = {},
): Promise<ResultadoTurno> {
  if (bloqueos.has(campanaId)) throw new ErrorTurno("Ya hay un turno en curso en esta campaña.");
  bloqueos.add(campanaId);
  try {
    return await turnoInterno(campanaId, accion.trim(), emitir, opciones.rng ?? rngSeguro(), opciones.opcion ?? null);
  } finally {
    bloqueos.delete(campanaId);
  }
}

async function turnoInterno(campanaId: string, accion: string, emitir: (e: EventoTurno) => void, rng: Rng, opcion: number | null): Promise<ResultadoTurno> {
  if (!accion) throw new ErrorTurno("Escribe qué hace tu personaje.");
  if (accion.length > 2000) throw new ErrorTurno("La acción es demasiado larga (máx. 2000 caracteres).");

  if (env.LIMITE_MENSUAL_USD > 0) {
    const mes = await costeMes();
    if (mes >= env.LIMITE_MENSUAL_USD) {
      throw new ErrorTurno(`Se ha alcanzado el límite de gasto mensual (${env.LIMITE_MENSUAL_USD} $). Súbelo en LIMITE_MENSUAL_USD si quieres seguir.`);
    }
  }

  const campana = await obtenerCampana(campanaId);
  if (!campana) throw new ErrorTurno("Campaña no encontrada.");
  const numero = campana.turno_actual + 1;
  const sistema = obtenerSistema(campana.sistema_id);

  // Los turnos que salen de la ventana deben estar resumidos antes de narrar.
  await asegurarResumenes(campanaId, campana.turno_actual);

  const [personaje, estadoAntes, lore, resumenes] = await Promise.all([
    obtenerPersonaje(campanaId),
    estadoActual(campanaId),
    listarLore(campanaId),
    listarResumenes(campanaId),
  ]);
  const historial = await listarTurnos(campanaId, inicioVentana(campana.turno_actual), campana.turno_actual);

  // Si pulsó una opción con tirada, lo que se le anunció es lo que se tira.
  const elegida = opcion === null ? undefined : estadoAntes.estado_mundo.opciones[opcion];
  const anuncio: TiradaAnunciada | null =
    elegida?.habilidad && elegida.texto === accion && sistema.respetarAnuncio
      ? { habilidad: elegida.habilidad, dificultad: elegida.dificultad, pnj: buscarPnj(estadoAntes.pnjs, elegida.pnj)?.nombre ?? null }
      : null;

  const ctx = construirContexto({ campana, personaje, estado: estadoAntes, sistema, lore, resumenes, historial, accion, rng, anuncio });
  const tools: Anthropic.Tool[] = [...sistema.herramientas(), ...herramientasMundo()].map((h) => ({
    name: h.name,
    description: h.description,
    input_schema: h.input_schema as Anthropic.Tool.InputSchema,
    strict: true,
  }));

  const ef: EfectosTurno = { turno: numero, estado: structuredClone(estadoAntes), loreNuevo: [], escenaCerrada: null, tiradas: [] };
  const mecanica: ResultadoMecanico[] = [];
  const cambios: Cambio[] = [];
  const textos: string[] = [];
  let opciones: Opcion[] = [];
  const uso: UsoTurno = { llamadas: 0, input: 0, cacheWrite: 0, cacheRead: 0, output: 0, costeUsd: 0 };
  const messages = [...ctx.messages];
  const llm = clienteLLM();

  for (let i = 0; i < MAX_ITERACIONES; i++) {
    let textoIteracion = "";
    let separar = textos.some((t) => t !== "");
    const filtro = filtroMarca((t) => {
      if (separar) {
        // Separa visualmente la narración de cada llamada.
        emitir({ tipo: "texto", texto: "\n\n" });
        separar = false;
      }
      emitir({ tipo: "texto", texto: t });
    });
    const msg = await llm.stream(
      { modelo: campana.modelo_narrador, system: ctx.system, messages, tools, maxTokens: 1500 },
      (delta) => {
        textoIteracion += delta;
        filtro.meter(delta);
      },
    );
    filtro.cerrar();
    const coste = costeUsd(campana.modelo_narrador, msg.usage);
    uso.llamadas++;
    uso.input += msg.usage.input_tokens;
    uso.cacheWrite += msg.usage.cache_creation_input_tokens ?? 0;
    uso.cacheRead += msg.usage.cache_read_input_tokens ?? 0;
    uso.output += msg.usage.output_tokens;
    uso.costeUsd += coste;
    await registrarUso({
      campanaId,
      turno: numero,
      proposito: "narracion",
      modelo: campana.modelo_narrador,
      input: msg.usage.input_tokens,
      cacheWrite: msg.usage.cache_creation_input_tokens ?? 0,
      cacheRead: msg.usage.cache_read_input_tokens ?? 0,
      output: msg.usage.output_tokens,
      costeUsd: coste,
    });
    const sep = separarOpciones(textoIteracion);
    textos.push(sep.narracion);
    if (sep.opciones.length > 0) opciones = sep.opciones;

    if (msg.stop_reason === "refusal") {
      emitir({ tipo: "aviso", mensaje: "El modelo se ha negado a continuar esta escena. Prueba a reformular la acción." });
      break;
    }
    const usos = msg.content.filter((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
    if (usos.length === 0) break;
    if (msg.stop_reason === "max_tokens") {
      emitir({ tipo: "aviso", mensaje: "La respuesta se cortó por longitud; se ignoran las herramientas incompletas." });
      break;
    }

    messages.push({ role: "assistant", content: msg.content as Anthropic.ContentBlockParam[] });
    const resultados: Anthropic.ToolResultBlockParam[] = [];
    for (const u of usos) {
      const r = ejecutarHerramienta(u, { sistema, ef, mecanica, cambios, rng, mundo: campana.mundo, emitir, anuncio });
      resultados.push({ type: "tool_result", tool_use_id: u.id, content: r.mensaje, ...(r.ok ? {} : { is_error: true }) });
    }
    messages.push({ role: "user", content: resultados });
  }

  // Consecuencias obligatorias: si el narrador no las aplicó, las aplica el código.
  mecanica.forEach((m, idx) => {
    const c = m.consecuenciaExigida;
    if (!c) return;
    const pagado = cambios
      .filter((x) => x.ok && x.herramienta === "aplicar_cambio" && x.trasMovimiento > idx)
      .map((x) => x.entrada as { recurso: string; cantidad: number })
      .filter((e) => c.opciones.includes(e.recurso as never) && e.cantidad < 0)
      .reduce((s, e) => s - e.cantidad, 0);
    const falta = c.cantidad - pagado;
    if (falta <= 0) return;
    const entrada = { recurso: c.porDefecto.recurso, cantidad: -falta, motivo: `consecuencia de ${m.nombreMovimiento}` };
    const r = sistema.aplicarHerramienta("aplicar_cambio", entrada, ef.estado.ficha);
    if (r?.ok) {
      ef.estado.ficha = r.ficha;
      cambios.push({ herramienta: "aplicar_cambio", entrada, ok: true, mensaje: `${r.mensaje} [aplicado automáticamente]`, automatico: true, trasMovimiento: mecanica.length });
      emitir({ tipo: "cambio", herramienta: "aplicar_cambio", ok: true, mensaje: `${r.mensaje} (consecuencia aplicada automáticamente)`, entrada, automatico: true });
    }
  });

  const narracion = textos.filter(Boolean).join("\n\n");
  if (opciones.length < 2 && narracion) {
    opciones = await opcionesDeRespaldo(campanaId, numero, narracion, uso, sistema).catch((e) => {
      console.error("Error al generar opciones:", e);
      return opciones;
    });
  }
  // Una habilidad que el sistema no conoce no se puede anunciar.
  const conocidas = new Set(sistema.movimientos.map((m) => m.id));
  opciones = opciones.map((o) => {
    if (!o.habilidad || !conocidas.has(o.habilidad)) return { ...o, habilidad: null, dificultad: null, pnj: null };
    return { ...o, pnj: buscarPnj(ef.estado.pnjs.filter((p) => p.conocido), o.pnj)?.nombre ?? null };
  });
  ef.estado.estado_mundo.opciones = opciones;
  emitir({ tipo: "opciones", opciones });
  await guardarTurno({
    campanaId,
    numero,
    accion,
    narracion,
    mecanica,
    cambios: cambios.map(({ trasMovimiento: _, ...c }) => c),
    estadoAntes,
    estadoDespues: ef.estado,
    costeUsd: uso.costeUsd,
    loreNuevo: ef.loreNuevo,
    escenaCerrada: ef.escenaCerrada,
    tiradas: [...mecanica.map((m) => ({ tipo: "accion", datos: m, semilla: rng.semilla })), ...ef.tiradas],
  });

  // Si la ventana va a avanzar en el próximo turno, se resume ya en segundo plano.
  if (inicioVentana(numero) !== inicioVentana(numero - 1)) {
    asegurarResumenes(campanaId, numero).catch((e) => console.error("Error al resumir:", e));
  }

  const [cc, cm] = await Promise.all([costeCampana(campanaId), costeMes()]);
  return { numero, narracion, opciones, uso, costeCampana: cc, costeMes: cm };
}

function ejecutarHerramienta(
  u: Anthropic.ToolUseBlock,
  c: {
    sistema: ReturnType<typeof obtenerSistema>;
    ef: EfectosTurno;
    mecanica: ResultadoMecanico[];
    cambios: Cambio[];
    rng: Rng;
    mundo: Parameters<typeof aplicarHerramientaMundo>[3];
    emitir: (e: EventoTurno) => void;
    anuncio: TiradaAnunciada | null;
  },
): { ok: boolean; mensaje: string } {
  if (u.name === c.sistema.herramientaTirada) {
    if (c.mecanica.length >= MAX_MOVIMIENTOS) {
      return { ok: false, mensaje: "Ya se han resuelto los movimientos de este turno. Narra el desenlace y espera la siguiente acción del jugador." };
    }
    try {
      const { ficha, resultado } = c.sistema.resolverHerramienta(
        c.anuncio && c.mecanica.length === 0 && c.sistema.respetarAnuncio ? c.sistema.respetarAnuncio(u.input, c.anuncio) : u.input,
        c.ef.estado.ficha,
        c.rng,
        { confianza: (nombre) => buscarPnj(c.ef.estado.pnjs, nombre) },
      );
      c.ef.estado.ficha = ficha;
      c.mecanica.push(resultado);
      c.emitir({ tipo: "tirada", resultado });
      return { ok: true, mensaje: `${resultado.textoParaNarrador}\nEstado tras la tirada:\n${c.sistema.fichaParaPrompt(ficha)}` };
    } catch (err) {
      return { ok: false, mensaje: err instanceof Error ? err.message : String(err) };
    }
  }

  let r: { ok: boolean; mensaje: string; datos?: Record<string, unknown> };
  const deSistema = c.sistema.aplicarHerramienta(u.name, u.input, c.ef.estado.ficha);
  if (deSistema) {
    if (deSistema.ok) c.ef.estado.ficha = deSistema.ficha;
    r = { ok: deSistema.ok, mensaje: deSistema.mensaje };
  } else if (esHerramientaMundo(u.name)) {
    r = aplicarHerramientaMundo(u.name, u.input, c.ef, c.mundo, c.rng);
  } else {
    r = { ok: false, mensaje: `Herramienta desconocida: ${u.name}` };
  }
  c.cambios.push({ herramienta: u.name, entrada: u.input, ok: r.ok, mensaje: r.mensaje, ...(r.datos ? { datos: r.datos } : {}), trasMovimiento: c.mecanica.length });
  c.emitir({ tipo: "cambio", herramienta: u.name, ok: r.ok, mensaje: r.mensaje, entrada: u.input, ...(r.datos ? { datos: r.datos } : {}) });
  return r;
}
