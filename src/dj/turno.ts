import type Anthropic from "@anthropic-ai/sdk";
import { buscarPnj, sale } from "../comun/confianza.js";
import { defectoNarracion, hechosEnLlano, limpiarNarracion, narracionDe, sinDialogos, type Defecto } from "../comun/limpieza.js";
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
import { construirContexto, inicioVentana, type Contexto } from "./contexto.js";
import { asegurarResumenes } from "./memoria.js";
import type { Opcion } from "./mundo.js";
import { ritmoDeHistorial, siguienteRitmo, type Ritmo } from "./ritmo.js";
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
  const interpretar = async () => {
    const r = await interpretarTexto(llamar, sistema, ficha, accion, [campana.mundo.inicio.replaceAll("{pj}", personaje.nombre), ...historial.map((t) => `Jugador: ${t.accion_jugador}\n${narracionDe(t)}`)], estadoAntes);
    aclaracion = r.aclaracion;
    return r.intencion;
  };
  let aclaracion = "";
  const intencion =
    sistema.forzada(ficha) ??
    sistema.leerIntencion(p.intencion) ??
    (elegida && elegida.texto === accion ? sistema.intencionDeOpcion(elegida, accion, ficha) : null) ??
    (await interpretar());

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
  const ritmoAntes = estadoAntes.estado_mundo.ritmo ?? ritmoDeHistorial(historial, estadoAntes.estado_mundo.lugar_actual);
  const contexto = construirContexto({
    campana,
    personaje,
    estado: ef.estado,
    sistema,
    lore,
    resumenes,
    historial,
    accion,
    aclaracion,
    hechos: r.hechos,
    complicar: r.hechos.some((h) => h.includes("NO LO CONSIGUE")),
    ritmo: ritmoAntes,
    rng,
  });
  const salida = await narrar(llamar, sistema, campana.modelo_narrador, contexto, personaje.nombre, emitir);
  let narracion = limpiarNarracion(salida.narracion);
  if (!narracion) {
    // Antes que enseñar algo interno o nada, se cuenta lo ocurrido en llano.
    narracion = hechosEnLlano(r.hechos);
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

  const enCombate = !!(ef.estado.ficha as { combate?: unknown } | null)?.combate;
  const ritmo = siguienteRitmo(ritmoAntes, {
    accion,
    asunto: typeof salida.asunto === "string" ? limpiarNarracion(salida.asunto).slice(0, 240) : "",
    avance: salida.avance,
    cambios,
    escenaCerrada: ef.escenaCerrada !== null,
    enCombate,
  });
  ef.estado.estado_mundo.ritmo = ritmo;

  // Lo que se ha visto de verdad: lo narrado fuera de los diálogos en este sitio, y lo que lleva encima.
  const aqui = ef.estado.estado_mundo.lugar_actual;
  const visto = [...historial.filter((t) => t.escenario.lugar === aqui).map((t) => sinDialogos(narracionDe(t))), sistema.fichaParaNarrador(ef.estado.ficha)].join("\n");
  const escena = { narracion, visto };
  let opciones = acabada ? [] : leerOpciones(salida.opciones, sistema, ef.estado, escena, enCombate);
  if (opciones.length < 2 && !terminada(sistema, ef.estado.ficha)) {
    // Las buenas del narrador se quedan y se completan con las de respaldo.
    const propias = Array.isArray(salida.opciones) ? salida.opciones : [];
    const todas = await opcionesDeRespaldo(llamar, sistema, escena, ef.estado, enCombate ? null : ritmo).then(
      (otras) => [...propias, ...otras],
      (e) => {
        console.error("Error al generar opciones:", e);
        return propias;
      },
    );
    opciones = leerOpciones(todas, sistema, ef.estado, escena, enCombate).slice(0, 3);
    // Mejor dos preguntas que quedarse sin opciones.
    if (opciones.length < 2) opciones = leerOpciones(todas, sistema, ef.estado, escena, true).slice(0, 3);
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

const GUIA_REFERENCIA = `alude: si el jugador menciona a alguien presente o conocido sin decir su nombre ("él", "la mujer", "el otro hombre", "ese tipo"), el nombre exacto, de la lista de personas, de a quien se refiere según lo último que ha pasado. alude_con: las palabras que ha usado. Si no menciona a nadie así, o no se puede saber, "" en los dos.`;

/** Haiku traduce el texto libre a una acción de reglas y aclara de quién habla. Cuesta unas centésimas de céntimo. */
async function interpretarTexto(llamar: Contable, sistema: SistemaReglas<any, any, any>, ficha: unknown, accion: string, escenas: string[], estado: EstadoPartida): Promise<{ intencion: unknown; aclaracion: string }> {
  const { esquema, guia } = sistema.interprete(ficha);
  const aqui = estado.estado_mundo.lugar_actual.toLocaleLowerCase("es");
  const conocidos = estado.pnjs.filter((p) => p.conocido);
  const ficheros = (cerca: boolean) =>
    conocidos
      .filter((p) => (p.ubicacion.toLocaleLowerCase("es") === aqui) === cerca)
      .map((p) => `- ${p.nombre}: ${p.descripcion.slice(0, 120)}${cerca ? "" : ` (en ${p.ubicacion})`}`)
      .join("\n") || "- nadie con nombre";
  const p: PeticionLLM = {
    modelo: MODELO_AYUDANTE,
    system: [{ type: "text", text: `${guia}\n${GUIA_REFERENCIA}` }],
    messages: [
      {
        role: "user",
        content: `Lo último que ha pasado:\n${escenas.slice(-4).join("\n\n").slice(-3500)}\n\nPersonas presentes:\n${ficheros(true)}\n\nOtras personas conocidas:\n${ficheros(false)}\n\nEl jugador escribe: ${accion}`,
      },
    ],
    maxTokens: 500,
    formatoJson: objeto({ ...esquema, alude: { type: "string" }, alude_con: { type: "string" } }),
  };
  try {
    const d = conEsquema(JSON.parse(textoDe(await llamar("interpretar", p, () => clienteLLM().crear(p)))) as Record<string, unknown>, p.formatoJson);
    const quien = buscarPnj(conocidos, typeof d.alude === "string" ? d.alude : "");
    const como = typeof d.alude_con === "string" ? d.alude_con.trim().slice(0, 60) : "";
    return { intencion: sistema.leerInterprete(d, ficha), aclaracion: quien && como && !sale(quien, como) ? `Con «${como}» se refiere a ${quien.nombre}.` : "" };
  } catch (e) {
    console.error("Error al interpretar la acción:", e);
    return { intencion: sistema.leerInterprete({ tipo: "narrar" }, ficha), aclaracion: "" };
  }
}

// Si la API rechaza el esquema por complejo, se pide el mismo JSON sin garantías
// y se lee con tolerancia. Se recuerda para no perder tiempo en cada turno.
const sinFormato = new Set<string>();

const CORRECCION: Record<Defecto, string> = {
  asistente: "Tu primer intento no valía: comentaba el encargo en vez de contar la historia. No le hables a nadie ni menciones lo que has recibido. Escribe directamente lo que ocurre en la escena.",
  interna: "Tu primer intento no valía: mencionaba tiradas, números o reglas en la narración. Cuenta solo lo que se ve y se oye en la escena.",
  persona: 'Tu primer intento no valía: hablaba del personaje desde fuera. Háblale de "tú" en toda la narración, sin decir su nombre y sin usar la primera persona fuera de los diálogos.',
};

type Salida = Record<string, unknown> & { narracion: string };

/**
 * Pide la narración y no enseña nada hasta comprobar que es historia. Si no lo
 * es, se repite una vez; si sigue sin serlo, devuelve la narración vacía.
 */
async function narrar(llamar: Contable, sistema: SistemaReglas<any, any, any>, modelo: string, contexto: Contexto, personaje: string, emitir: (e: EventoTurno) => void): Promise<Salida> {
  const esquema = esquemaNarrador(sistema);
  const ensenar = (t: string) => emitir({ tipo: "texto", texto: limpiarNarracion(t) });

  const intento = async (m: string, correccion: string | null, ultimo: boolean) => {
    let crudo = "";
    let mostrado = false;
    const lector = lectorNarracion(() => {});
    const vale = (t: string) => {
      const d = defectoNarracion(t, personaje);
      return d === null || (ultimo && d !== "asistente");
    };
    const messages = correccion ? contexto.messages.map((x) => ({ ...x, content: [...(x.content as Anthropic.TextBlockParam[]), { type: "text" as const, text: correccion }] })) : contexto.messages;
    const pedir = (formato: boolean) => {
      const p: PeticionLLM = { modelo: m, system: contexto.system, messages, maxTokens: 4000, ...(formato ? { formatoJson: esquema } : {}) };
      return llamar("narracion", p, () =>
        clienteLLM().stream(p, (d) => {
          crudo += d;
          lector.meter(d);
          // En cuanto se cierra la narración se enseña, sin esperar al resto de campos.
          if (!mostrado && lector.completa() && vale(lector.texto())) {
            mostrado = true;
            ensenar(lector.texto());
          }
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
    const salida = conEsquema(leerSalida(crudo), esquema) as Salida;
    if (!mostrado && salida.narracion && vale(salida.narracion)) {
      mostrado = true;
      ensenar(salida.narracion);
    }
    return { salida, mostrado, rechazo: msg.stop_reason === "refusal", defecto: defectoNarracion(salida.narracion, personaje) };
  };

  let r = await intento(modelo, null, false);
  if (!r.mostrado) {
    if (r.defecto) console.warn(`Narración descartada (${r.defecto}); se repite.`);
    const otro = r.rechazo ? MODELO_AYUDANTE : modelo;
    r = await intento(otro, r.rechazo || !r.defecto ? null : CORRECCION[r.defecto], true);
  }
  if (r.rechazo) emitir({ tipo: "aviso", mensaje: "El narrador se ha negado a seguir por ahí. Deshaz el turno y prueba con otra acción." });
  // Sin una historia que valga, tampoco se aplican los cambios que la acompañaban.
  return r.mostrado ? r.salida : { narracion: "" };
}

const GUIA_OPCIONES =
  "Ayudas en una partida de rol en español. Te dan el final de una escena. Propón 3 acciones distintas que el personaje podría hacer justo ahora, en esa misma escena, y que la hagan avanzar: que al hacerlas algo cambie (alguien cede, se enfada o actúa, un peligro se frena o estalla, se consigue o se pierde algo). Como mucho una puede ser solo preguntar o mirar. efecto: «averigua» si solo sirve para enterarse de algo, «mueve» si cambia la situación, «decide» si la zanja. Una sola acción por opción, aquí mismo, sin saltar a otro lugar ni a otra hora y sin mencionar nada que no haya salido. Si alguien habla de una cosa o una persona que está en otra parte, no se puede tocar ni mirar: como mucho, se pregunta por ella. donde: «aqui» si se hace en este sitio, «se_marcha» si la opción es irse, «otro_sitio» si toca algo que no está delante (evítalas). Cada texto va en infinitivo y de tú, con entre 6 y 15 palabras corrientes. Si el resultado es incierto, indica la habilidad y la dificultad (facil, media o dificil); si no, deja los dos vacíos. En persona, el nombre de aquella a la que se dirige, o vacío.";

/** Si el narrador no dejó al menos dos opciones, se piden aparte. */
async function opcionesDeRespaldo(llamar: Contable, sistema: SistemaReglas<any, any, any>, escena: { narracion: string; visto: string }, estado: EstadoPartida, ritmo: Ritmo | null): Promise<unknown[]> {
  const lugar = estado.estado_mundo.lugar_actual;
  const gente = estado.pnjs.filter((x) => x.conocido && x.ubicacion.toLocaleLowerCase("es") === lugar.toLocaleLowerCase("es")).map((x) => x.nombre);
  const p: PeticionLLM = {
    modelo: MODELO_AYUDANTE,
    system: [{ type: "text", text: GUIA_OPCIONES }],
    messages: [{ role: "user", content: `Lugar: ${lugar}. Personas presentes: ${gente.join(", ") || "nadie con nombre"}.${ritmo?.asunto ? `\nLo que está en juego: ${ritmo.asunto}` : ""}${ritmo && (ritmo.quietos >= 2 || ritmo.turnos >= 8) ? "\nLa escena se está alargando: que las opciones sirvan para zanjarla." : ""}\n\nFinal de la escena:\n${escena.narracion.slice(-1500)}` }],
    maxTokens: 500,
    formatoJson: objeto({ opciones: esquemaOpciones(sistema) }),
  };
  const m = await llamar("opciones", p, () => clienteLLM().crear(p));
  const { opciones } = conEsquema(JSON.parse(textoDe(m)) as { opciones?: unknown }, p.formatoJson);
  return Array.isArray(opciones) ? opciones : [];
}

