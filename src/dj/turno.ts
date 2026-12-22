import type Anthropic from "@anthropic-ai/sdk";
import { buscarPnj } from "../comun/confianza.js";
import { filtroNarracion, limpiarNarracion } from "../comun/limpieza.js";
import { env } from "../config/env.js";
import { costeUsd } from "../config/precios.js";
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
  type EstadoPartida,
} from "../db/repos.js";
import { obtenerSistema, sistemaVigente } from "../engine/registro.js";
import { rngSeguro } from "../engine/rng.js";
import { ErrorReglas, type Cambio, type ContextoSistema, type Resolucion, type Rng, type SistemaReglas } from "../engine/tipos.js";
import { aplicarMundo, leerOpciones, type EfectosTurno } from "./cambiosMundo.js";
import { clienteLLM, textoDe, type PeticionLLM } from "./claude.js";
import { construirContexto, inicioVentana } from "./contexto.js";
import { asegurarResumenes } from "./memoria.js";
import type { Opcion } from "./mundo.js";
import { conEsquema, esquemaNarrador, esquemaOpciones, leerSalida, lectorNarracion } from "./salida.js";

// Un turno, de principio a fin:
//   1. Qué intenta el personaje (botón, opción, o texto que interpreta Haiku).
//   2. El código lo resuelve con sus dados y el jugador ve cada tirada.
//   3. El narrador cuenta lo ocurrido y propone cambios, que el código revisa.
// El narrador no tiene herramientas ni pide tiradas: solo escribe la historia.

const MODELO_AYUDANTE = "claude-haiku-5-5";

export type EventoTurno =
  | { tipo: "texto"; texto: string }
  /** Tirada o suceso de las reglas. */
  | { tipo: "mecanica"; dato: unknown }
  | { tipo: "cambio"; cambio: Cambio }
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

export interface PeticionTurno {
  rng?: Rng;
  /** Índice de la opción sugerida que se ha pulsado. */
  opcion?: number | null;
  /** Acción ya estructurada que manda la web (combate, conjuros, descansos). */
  intencion?: unknown;
  /** Gastar la inspiración heroica si la tirada falla. */
  inspiracion?: boolean;
  reacciones?: string[];
}

export class ErrorTurno extends Error {}

const bloqueos = new Set<string>();

/** Nada más puede tocar la partida mientras se hace esto. */
export async function enExclusiva<T>(campanaId: string, hacer: () => Promise<T>): Promise<T> {
  if (bloqueos.has(campanaId)) throw new ErrorTurno("Hay un turno en curso en esta partida. Espera a que termine.");
  bloqueos.add(campanaId);
  try {
    return await hacer();
  } finally {
    bloqueos.delete(campanaId);
  }
}

export async function jugarTurno(campanaId: string, accion: string, emitir: (e: EventoTurno) => void, p: PeticionTurno = {}): Promise<ResultadoTurno> {
  try {
    return await enExclusiva(campanaId, () => turnoInterno(campanaId, accion.trim(), emitir, p));
  } catch (e) {
    // Lo que las reglas no permiten se explica al jugador y no gasta turno.
    if (e instanceof ErrorReglas) throw new ErrorTurno(e.message);
    throw e;
  }
}

/** Llama al modelo y apunta lo que ha costado. */
function contable(campanaId: string, turno: number, uso: UsoTurno) {
  return async (proposito: string, p: PeticionLLM, llamar: () => Promise<Anthropic.Message>): Promise<Anthropic.Message> => {
    const m = await llamar();
    const coste = costeUsd(p.modelo, m.usage);
    const cacheWrite = m.usage.cache_creation_input_tokens ?? 0;
    const cacheRead = m.usage.cache_read_input_tokens ?? 0;
    uso.llamadas++;
    uso.input += m.usage.input_tokens;
    uso.cacheWrite += cacheWrite;
    uso.cacheRead += cacheRead;
    uso.output += m.usage.output_tokens;
    uso.costeUsd += coste;
    await registrarUso({ campanaId, turno, proposito, modelo: p.modelo, input: m.usage.input_tokens, cacheWrite, cacheRead, output: m.usage.output_tokens, costeUsd: coste });
    return m;
  };
}
type Contable = ReturnType<typeof contable>;

async function turnoInterno(campanaId: string, accion: string, emitir: (e: EventoTurno) => void, p: PeticionTurno): Promise<ResultadoTurno> {
  if (!accion) throw new ErrorTurno("Escribe qué hace tu personaje.");
  if (accion.length > 2000) throw new ErrorTurno("La acción es demasiado larga (máx. 2000 caracteres).");
  const rng = p.rng ?? rngSeguro();

  if (env.LIMITE_MENSUAL_USD > 0 && (await costeMes()) >= env.LIMITE_MENSUAL_USD) {
    throw new ErrorTurno(`Se ha alcanzado el límite de gasto mensual (${env.LIMITE_MENSUAL_USD} $). Súbelo en LIMITE_MENSUAL_USD si quieres seguir.`);
  }
  const campana = await obtenerCampana(campanaId);
  if (!campana) throw new ErrorTurno("Campaña no encontrada.");
  if (!sistemaVigente(campana.sistema_id)) throw new ErrorTurno("Esta partida usa las reglas antiguas. Hazle una ficha nueva al personaje para continuar.");
  const numero = campana.turno_actual + 1;
  const sistema = obtenerSistema(campana.sistema_id);

  // Los turnos que salen de la ventana deben estar resumidos antes de narrar.
  await asegurarResumenes(campanaId, campana.turno_actual);
  const [personaje, estadoAntes, lore, resumenes, historial] = await Promise.all([
    obtenerPersonaje(campanaId),
    estadoActual(campanaId),
    listarLore(campanaId),
    listarResumenes(campanaId),
    listarTurnos(campanaId, inicioVentana(campana.turno_actual), campana.turno_actual),
  ]);
  const uso: UsoTurno = { llamadas: 0, input: 0, cacheWrite: 0, cacheRead: 0, output: 0, costeUsd: 0 };
  const llamar = contable(campanaId, numero, uso);
  const ef: EfectosTurno = { turno: numero, estado: structuredClone(estadoAntes), loreNuevo: [], escenaCerrada: null };
  const ficha = sistema.validarFicha(ef.estado.ficha);

  // ---------- 1. Qué intenta ----------
  const elegida = p.opcion === null || p.opcion === undefined ? undefined : estadoAntes.estado_mundo.opciones[p.opcion];
  const intencion =
    sistema.forzada(ficha) ??
    sistema.leerIntencion(p.intencion) ??
    (elegida && elegida.texto === accion ? sistema.intencionDeOpcion(elegida, accion, ficha) : null) ??
    (await interpretar(llamar, sistema, ficha, accion, historial.at(-1)?.narracion ?? campana.mundo.inicio.replaceAll("{pj}", personaje.nombre), estadoAntes));

  // ---------- 2. Reglas ----------
  const ctx: ContextoSistema = {
    nombre: personaje.nombre,
    letalidad: campana.sesion_cero.letalidad,
    inspiracion: p.inspiracion === true,
    reacciones: p.reacciones ?? [],
    confianza: (n) => {
      const x = buscarPnj(estadoAntes.pnjs, n);
      return x?.conocido ? x.confianza : null;
    },
  };
  const mecanica: unknown[] = [];
  const anotar = (m: unknown) => {
    mecanica.push(m);
    emitir({ tipo: "mecanica", dato: m });
  };
  const r: Resolucion<unknown, unknown> = sistema.resolver(ficha, intencion, ctx, rng, anotar);
  ef.estado.ficha = r.ficha;
  if (r.momento) cambiarMomento(ef.estado, sistema, () => (ef.estado.estado_mundo.momento = r.momento!));

  // ---------- 3. Historia ----------
  const contexto = construirContexto({
    campana,
    personaje,
    estado: ef.estado,
    sistema,
    lore,
    resumenes,
    historial,
    accion,
    hechos: r.hechos,
    complicar: r.hechos.some((h) => h.includes("NO LO CONSIGUE")),
    rng,
  });
  const salida = await narrar(llamar, sistema, campana.modelo_narrador, contexto, emitir);
  let narracion = limpiarNarracion(salida.narracion);
  if (!narracion) {
    // Antes que enseñar algo interno o nada, se cuenta lo ocurrido en llano.
    narracion = r.hechos.length ? r.hechos.map((h) => h.replace(/ ?\([^)]*\)/g, "").replace(/^NO LO CONSIGUES/, "No lo consigues").replace(/^LO CONSIGUES/, "Lo consigues").replace(/NO LO SUPERAS/, "No lo superas").replace(/LO SUPERAS/, "Lo superas")).join(" ") : "La escena sigue igual.";
    emitir({ tipo: "texto", texto: narracion });
  }

  const cambios: Cambio[] = [];
  const cambia = (c: Cambio) => {
    cambios.push(c);
    emitir({ tipo: "cambio", cambio: c });
  };
  const acabada = terminada(sistema, r.ficha);
  if (!acabada) {
    cambiarMomento(ef.estado, sistema, () => aplicarMundo(salida, ef, campana.mundo, personaje.nombre).forEach(cambia));
    const s = sistema.aplicarSalida(ef.estado.ficha, salida, ctx, rng, anotar);
    ef.estado.ficha = s.ficha;
    s.cambios.forEach(cambia);
  }

  let opciones = acabada ? [] : leerOpciones(salida.opciones, sistema, ef.estado);
  if (opciones.length < 2 && !terminada(sistema, ef.estado.ficha)) {
    opciones = await opcionesDeRespaldo(llamar, sistema, narracion, ef.estado).catch((e) => {
      console.error("Error al generar opciones:", e);
      return opciones;
    });
  }
  ef.estado.estado_mundo.opciones = opciones;
  emitir({ tipo: "opciones", opciones });

  await guardarTurno({
    campanaId,
    numero,
    accion,
    narracion,
    mecanica,
    cambios,
    hechos: r.hechos,
    estadoAntes,
    estadoDespues: ef.estado,
    costeUsd: uso.costeUsd,
    loreNuevo: ef.loreNuevo,
    escenaCerrada: ef.escenaCerrada,
    tiradas: mecanica.filter((m) => (m as { clase?: string }).clase === "tirada").map((m) => ({ tipo: (m as { tipo: string }).tipo, datos: m, semilla: rng.semilla })),
  });

  // Si la ventana va a avanzar en el próximo turno, se resume ya en segundo plano.
  if (inicioVentana(numero) !== inicioVentana(numero - 1)) {
    asegurarResumenes(campanaId, numero).catch((e) => console.error("Error al resumir:", e));
  }
  const [cc, cm] = await Promise.all([costeCampana(campanaId), costeMes()]);
  return { numero, narracion, opciones, uso, costeCampana: cc, costeMes: cm };
}

/** La historia del personaje ha acabado: no se le puede pedir otro turno. */
function terminada(sistema: SistemaReglas<any, any, any>, ficha: unknown): boolean {
  try {
    sistema.forzada(ficha);
    return false;
  } catch {
    return true;
  }
}

function cambiarMomento(e: EstadoPartida, sistema: SistemaReglas<any, any, any>, cambio: () => void): void {
  const antes = e.estado_mundo.momento;
  cambio();
  if (e.estado_mundo.momento !== antes) e.ficha = sistema.pasaElTiempo(e.ficha, antes, e.estado_mundo.momento);
}

const objeto = (properties: Record<string, unknown>) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });

/** Haiku traduce el texto libre a una acción de reglas. Cuesta unas centésimas de céntimo. */
async function interpretar(llamar: Contable, sistema: SistemaReglas<any, any, any>, ficha: unknown, accion: string, escena: string, estado: EstadoPartida): Promise<unknown> {
  const { esquema, guia } = sistema.interprete(ficha);
  const aqui = estado.estado_mundo.lugar_actual.toLocaleLowerCase("es");
  const gente = estado.pnjs.filter((p) => p.conocido && p.ubicacion.toLocaleLowerCase("es") === aqui).map((p) => p.nombre);
  const p: PeticionLLM = {
    modelo: MODELO_AYUDANTE,
    system: [{ type: "text", text: guia }],
    messages: [{ role: "user", content: `Escena:\n${limpiarNarracion(escena).slice(-1500)}\n\nPersonas presentes: ${gente.join(", ") || "nadie con nombre"}.\n\nEl jugador escribe: ${accion}` }],
    maxTokens: 500,
    formatoJson: objeto(esquema),
  };
  try {
    const m = await llamar("interpretar", p, () => clienteLLM().crear(p));
    return sistema.leerInterprete(conEsquema(JSON.parse(textoDe(m)), p.formatoJson), ficha);
  } catch (e) {
    console.error("Error al interpretar la acción:", e);
    return sistema.leerInterprete({ tipo: "narrar" }, ficha);
  }
}

// Si la API rechaza el esquema por complejo, se pide el mismo JSON sin garantías
// y se lee con tolerancia. Se recuerda para no perder tiempo en cada turno.
const sinFormato = new Set<string>();

async function narrar(llamar: Contable, sistema: SistemaReglas<any, any, any>, modelo: string, contexto: { system: Anthropic.TextBlockParam[]; messages: Anthropic.MessageParam[] }, emitir: (e: EventoTurno) => void): Promise<Record<string, unknown> & { narracion: string }> {
  const esquema = esquemaNarrador(sistema);
  const intento = async (m: string): Promise<{ msg: Anthropic.Message; crudo: string; mostrado: boolean }> => {
    let crudo = "";
    let mostrado = false;
    const filtro = filtroNarracion((t) => {
      mostrado = true;
      emitir({ tipo: "texto", texto: t });
    });
    const lector = lectorNarracion((t) => filtro.meter(t));
    const pedir = (formato: boolean) => {
      const p: PeticionLLM = { modelo: m, system: contexto.system, messages: contexto.messages, maxTokens: 4000, ...(formato ? { formatoJson: esquema } : {}) };
      return llamar("narracion", p, () =>
        clienteLLM().stream(p, (d) => {
          crudo += d;
          lector.meter(d);
        }),
      );
    };
    let msg: Anthropic.Message;
    try {
      msg = await pedir(!sinFormato.has(m));
    } catch (e) {
      if ((e as { status?: number }).status !== 400 || sinFormato.has(m) || crudo) throw e;
      console.error("La API no acepta el esquema del narrador; se sigue sin él:", (e as Error).message);
      sinFormato.add(m);
      msg = await pedir(false);
    }
    filtro.cerrar();
    return { msg, crudo, mostrado };
  };

  let r = await intento(modelo);
  if (r.msg.stop_reason === "refusal" && !r.mostrado && modelo !== MODELO_AYUDANTE) r = await intento(MODELO_AYUDANTE);
  if (r.msg.stop_reason === "refusal") emitir({ tipo: "aviso", mensaje: "El narrador se ha negado a seguir por ahí. Deshaz el turno y prueba con otra acción." });
  const salida = conEsquema(leerSalida(r.crudo), esquema);
  if (!r.mostrado && salida.narracion) {
    const texto = limpiarNarracion(salida.narracion);
    if (texto) emitir({ tipo: "texto", texto });
  }
  return salida;
}

const GUIA_OPCIONES =
  "Ayudas en una partida de rol en español. Te dan el final de una escena. Propón 3 acciones distintas que el personaje podría hacer justo ahora, como siguiente gesto de esa misma escena: responder a lo que acaban de decirle, tratar con alguien presente o mirar o tocar algo que está a la vista. Una sola acción por opción, aquí mismo, sin saltar a otro lugar ni a otra hora y sin mencionar nada que no haya salido. Cada texto va en infinitivo y de tú, con entre 6 y 15 palabras corrientes. Si el resultado es incierto, indica la habilidad y la dificultad (facil, media o dificil); si no, deja los dos vacíos. En persona, el nombre de aquella a la que se dirige, o vacío.";

/** Si el narrador no dejó al menos dos opciones, se piden aparte. */
async function opcionesDeRespaldo(llamar: Contable, sistema: SistemaReglas<any, any, any>, narracion: string, estado: EstadoPartida): Promise<Opcion[]> {
  const p: PeticionLLM = {
    modelo: MODELO_AYUDANTE,
    system: [{ type: "text", text: GUIA_OPCIONES }],
    messages: [{ role: "user", content: `Final de la escena:\n${narracion.slice(-1500)}` }],
    maxTokens: 500,
    formatoJson: objeto({ opciones: esquemaOpciones(sistema) }),
  };
  const m = await llamar("opciones", p, () => clienteLLM().crear(p));
  return leerOpciones(conEsquema(JSON.parse(textoDe(m)) as { opciones?: unknown }, p.formatoJson).opciones, sistema, estado);
}

