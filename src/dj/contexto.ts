import type Anthropic from "@anthropic-ai/sdk";
import { narracionDe } from "../comun/limpieza.js";
import { oraculoAccionTema, oraculoTabla } from "../engine/oraculos.js";
import type { Rng, SistemaReglas } from "../engine/tipos.js";
import type { Campana, EntradaLore, EstadoPartida, Personaje, Resumen, Turno } from "../db/repos.js";
import { activarLore, formatearLore } from "./lorebook.js";
import { nivelConfianza } from "./mundo.js";
import { bloqueCampana, PROMPT_DJ } from "./prompt.js";
import { empuje, type Ritmo } from "./ritmo.js";

const CACHE = { type: "ephemeral" as const };

/**
 * Primer turno de la ventana de historial literal. La ventana avanza de 10 en
 * 10 para no invalidar la caché en cada turno: contiene entre 10 y 19 turnos.
 */
export function inicioVentana(turnosCompletados: number): number {
  return Math.max(1, Math.floor((turnosCompletados - 10) / 10) * 10 + 1);
}

export interface DatosContexto {
  campana: Campana;
  personaje: Personaje;
  /** Estado con el turno ya resuelto. */
  estado: EstadoPartida;
  sistema: SistemaReglas<any, any, any>;
  lore: EntradaLore[];
  resumenes: Resumen[];
  /** Turnos de la ventana (desde inicioVentana hasta el último completado). */
  historial: Turno[];
  accion: string;
  /** De quién habla el jugador cuando no dice su nombre. */
  aclaracion?: string;
  /** Lo que las reglas han resuelto este turno. */
  hechos: string[];
  /** Una prueba ha salido mal: se sugiere una complicación. */
  complicar?: boolean;
  /** Cuánto lleva la escena sin moverse, antes de este turno. */
  ritmo: Ritmo;
  rng: Rng;
}

/** Hechos de un turno guardado; los de los sistemas antiguos se deducen de su tirada. */
export function hechosDe(t: Pick<Turno, "hechos" | "mecanica">): string[] {
  if (t.hechos.length) return t.hechos;
  return (t.mecanica as { nombreMovimiento?: string; grado?: string }[])
    .filter((m) => m?.nombreMovimiento && m.grado)
    .map((m) => `${m.nombreMovimiento}: ${/fallo|pifia/.test(m.grado!) ? "NO LO CONSIGUES" : "LO CONSIGUES"}${/debil|parcial/.test(m.grado!) ? ", con un coste" : ""}.`);
}

/** Lo que intenta el jugador y lo que han resuelto las reglas, siempre aparte de la narración para que no lo imite. */
export function mensajeJugador(accion: string, hechos: string[]): string {
  return hechos.length ? `${accion}\n\nYa resuelto:\n${hechos.map((h) => `- ${h}`).join("\n")}` : accion;
}

function memoria(resumenes: Resumen[], inicio: number): string {
  const camp = resumenes.filter((r) => r.nivel === "campana").sort((a, b) => b.hasta_turno - a.hasta_turno)[0];
  const desde = camp ? camp.hasta_turno + 1 : 1;
  const bloques = resumenes.filter((r) => r.nivel === "bloque" && r.desde_turno >= desde && r.hasta_turno < inicio);
  const partes: string[] = [];
  if (camp) partes.push(`## Resumen de la campaña (turnos 1-${camp.hasta_turno})\n${camp.texto}`);
  for (const b of bloques) partes.push(`## Turnos ${b.desde_turno}-${b.hasta_turno}\n${b.texto}`);
  return partes.join("\n\n");
}

function textoEstado(d: DatosContexto, textoReciente: string): string {
  const e = d.estado;
  const lugar = e.estado_mundo.lugar_actual;
  const norm = (s: string) => s.toLocaleLowerCase("es");
  const presentes = e.pnjs.filter((p) => norm(p.ubicacion) === norm(lugar));
  const otros = e.pnjs.filter((p) => norm(p.ubicacion) !== norm(lugar));
  const lore = activarLore(d.lore, textoReciente);
  const semilla = oraculoAccionTema(d.rng);
  return [
    `# Estado actual (turno ${d.campana.turno_actual + 1}, escena ${e.escena_actual})`,
    `Lugar: ${lugar}. Momento del día: ${e.estado_mundo.momento}.`,
    "",
    `## ${d.personaje.nombre}`,
    d.sistema.fichaParaNarrador(e.ficha),
    "",
    "## Personas presentes",
    presentes.length
      ? presentes
          .map(
            (p) =>
              `- ${p.nombre} (${p.actitud}, ${p.estado}; ${p.conocido ? `confianza ${p.confianza ?? 0}, ${nivelConfianza(p.confianza ?? 0)}` : "aún no conoce al personaje"}): ${p.descripcion} Sabe: ${p.conoce.join(" | ") || "nada especial"}.${p.recuerdos?.length ? ` Recuerda del personaje: ${p.recuerdos.slice(-3).map((x) => x.motivo).join(" | ")}.` : ""}`,
          )
          .join("\n")
      : "(ninguno conocido)",
    "",
    "## Otras personas conocidas",
    otros.length
      ? otros.map((p) => `- ${p.nombre} (${p.estado}, en ${p.ubicacion}${p.conocido ? `; confianza ${p.confianza ?? 0}, ${nivelConfianza(p.confianza ?? 0)}` : ""}): ${p.descripcion.slice(0, 140)}`).join("\n")
      : "(ninguno)",
    "",
    "## Relojes",
    e.estado_mundo.relojes.map((r) => `- ${r.nombre}: ${r.segmentos}/${r.total}`).join("\n") || "(ninguno)",
    "",
    "## Saber relevante",
    lore.length ? lore.map(formatearLore).join("\n") : "(nada activado)",
    "",
    d.complicar ? `Idea para complicar las cosas, si encaja: ${oraculoTabla(d.campana.mundo.oraculos.complicaciones, d.rng) ?? "algo se pierde"}.` : "",
    `Semilla de inspiración (úsala solo si te ayuda a evitar lo previsible): ${semilla.texto}`,
    "",
  ].join("\n");
}

/** Lo último que lee el narrador: el encargo, siempre igual de claro. */
function encargo(d: DatosContexto): string {
  const enCombate = (d.estado.ficha as { combate?: unknown } | null)?.combate;
  return [
    `# Qué ocurre ahora`,
    mensajeJugador(`${d.personaje.nombre} intenta: ${d.accion}${d.aclaracion ? `\n${d.aclaracion}` : ""}`, d.hechos),
    "",
    enCombate ? "" : `# Ritmo\n${empuje(d.ritmo)}\n`,
    `Escribe el JSON de este turno. En "narracion", solo historia, hablándole a ${d.personaje.nombre} de tú ("abres", "te mira") y sin llamarle por su nombre salvo en un diálogo. ${enCombate ? "Entre 25 y 60" : "Entre 40 y 90"} palabras. Hazlo así aunque los turnos anteriores sean más largos o estén en tercera persona. No muevas al personaje de sitio ni de hora por tu cuenta. Las opciones se hacen aquí y ahora, con quien y lo que hay delante, y cada una lleva la escena a un lugar distinto: como mucho una es solo preguntar o mirar.`,
  ].join("\n");
}

export interface Contexto {
  system: Anthropic.TextBlockParam[];
  messages: Anthropic.MessageParam[];
}

export function construirContexto(d: DatosContexto): Contexto {
  const { campana, personaje, sistema } = d;
  const m = campana.mundo;
  const sc = campana.sesion_cero;
  const constante = d.lore.filter((l) => l.constante).map(formatearLore).join("\n");

  const bloque = bloqueCampana({
    reglas: sistema.textoReglas,
    mundo: [
      `${m.nombre}. ${m.descripcion}`,
      `Tono: ${m.tono}`,
      "Verdades del mundo:",
      ...m.verdades.map((v) => `- ${v}`),
      "Lugares:",
      ...m.lugares.map((l) => `- ${l.nombre}: ${l.descripcion}`),
      "Facciones:",
      ...m.facciones.map((f) => `- ${f.nombre}: ${f.objetivo} (reloj: ${f.reloj.nombre})`),
    ].join("\n"),
    sesionCero: [
      `Tono deseado: ${sc.tono || "el del mundo"}.`,
      `Letalidad: ${sc.letalidad}.`,
      `Líneas (nunca aparecen): ${sc.lineas || "ninguna indicada"}.`,
      `Velos (fuera de escena): ${sc.velos || "ninguno indicado"}.`,
      `Temas que le interesan: ${sc.temas || "sin preferencia"}.`,
    ].join("\n"),
    personaje: `${personaje.nombre}. ${personaje.descripcion}\nTrasfondo: ${personaje.trasfondo}`,
    loreConstante: constante,
  });

  const system: Anthropic.TextBlockParam[] = [
    { type: "text", text: PROMPT_DJ, cache_control: CACHE },
    { type: "text", text: bloque, cache_control: CACHE },
  ];

  const inicio = d.historial[0]?.numero ?? campana.turno_actual + 1;
  const mem = memoria(d.resumenes, inicio);
  const apertura = [
    mem ? `# Memoria de la campaña\n${mem}\n` : "",
    `# Comienzo de la partida\n${m.inicio.replaceAll("{pj}", personaje.nombre)}`,
    inicio > 1 ? `\n(Los turnos anteriores al ${inicio} están resumidos arriba.)` : "",
  ].join("\n");

  // Todo va en un solo mensaje, como un encargo con la historia transcrita. Si
  // fuera una conversación, el narrador podría contestarle a quien le habla.
  const bloques: Anthropic.TextBlockParam[] = [{ type: "text", text: apertura, cache_control: CACHE }];
  d.historial.forEach((t, i) => {
    const texto = `# Turno ${t.numero}\n${mensajeJugador(`${personaje.nombre} intenta: ${t.accion_jugador}`, hechosDe(t))}\n\nNarración:\n${narracionDe({ narracion: t.narracion, hechos: hechosDe(t) })}`;
    bloques.push({ type: "text", text: texto, ...(i === d.historial.length - 1 ? { cache_control: CACHE } : {}) });
  });

  const reciente = [...d.historial.slice(-3).map((t) => `${t.accion_jugador}\n${t.narracion}`), d.accion].join("\n");
  bloques.push({ type: "text", text: textoEstado(d, reciente) }, { type: "text", text: encargo(d) });

  return { system, messages: [{ role: "user", content: bloques }] };
}
