import type Anthropic from "@anthropic-ai/sdk";
import type { SistemaReglas, TiradaAnunciada } from "../engine/tipos.js";
import { oraculoAccionTema } from "../engine/oraculos.js";
import type { Rng } from "../engine/tipos.js";
import type { Campana, EntradaLore, EstadoPartida, Personaje, Resumen, Turno } from "../db/repos.js";
import { activarLore, formatearLore } from "./lorebook.js";
import { nivelConfianza } from "./mundo.js";
import { bloqueCampana, PROMPT_DJ } from "./prompt.js";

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
  estado: EstadoPartida;
  sistema: SistemaReglas<any>;
  lore: EntradaLore[];
  resumenes: Resumen[];
  /** Turnos de la ventana (desde inicioVentana hasta el último completado). */
  historial: Turno[];
  accion: string;
  rng: Rng;
  /** Tirada que se anunció en la opción elegida, si la hubo. */
  anuncio?: TiradaAnunciada | null;
}

export function textoMecanica(t: Turno): string {
  const partes: string[] = [];
  for (const m of t.mecanica as { textoParaNarrador?: string }[]) {
    if (m?.textoParaNarrador) partes.push(`[Tirada] ${m.textoParaNarrador.split(" CONSECUENCIA")[0]}`);
  }
  const cambios = (t.cambios as { ok?: boolean; mensaje?: string }[]).filter((c) => c?.ok && c.mensaje).map((c) => c.mensaje);
  if (cambios.length) partes.push(`[Cambios] ${cambios.join(" ")}`);
  return partes.join("\n");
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
    d.sistema.fichaParaPrompt(e.ficha),
    "",
    "## PNJ presentes",
    presentes.length
      ? presentes
          .map(
            (p) =>
              `- ${p.nombre} (${p.actitud}, ${p.estado}; ${p.conocido ? `confianza ${p.confianza ?? 0}, ${nivelConfianza(p.confianza ?? 0)}` : "aún no conoce al PJ"}): ${p.descripcion} Sabe: ${p.conoce.join(" | ") || "nada especial"}.${p.recuerdos?.length ? ` Recuerda del PJ: ${p.recuerdos.slice(-3).map((x) => x.motivo).join(" | ")}.` : ""}`,
          )
          .join("\n")
      : "(ninguno conocido)",
    "",
    "## Otros PNJ conocidos",
    otros.length
      ? otros.map((p) => `- ${p.nombre} (${p.estado}, en ${p.ubicacion}${p.conocido ? `; confianza ${p.confianza ?? 0}, ${nivelConfianza(p.confianza ?? 0)}` : ""})`).join("\n")
      : "(ninguno)",
    "",
    "## Relojes",
    e.estado_mundo.relojes.map((r) => `- ${r.nombre}: ${r.segmentos}/${r.total}`).join("\n") || "(ninguno)",
    "",
    "## Lore relevante",
    lore.length ? lore.map(formatearLore).join("\n") : "(nada activado)",
    "",
    d.anuncio
      ? `El jugador ha elegido una opción que le anunciaba una tirada: ${d.anuncio.habilidad}${d.anuncio.dificultad ? `, dificultad ${d.anuncio.dificultad}` : ""}${d.anuncio.pnj ? `, con ${d.anuncio.pnj}` : ""}. Pide exactamente esa tirada antes de narrar el desenlace.\n`
      : "",
    `Semilla de inspiración (úsala solo si te ayuda a evitar lo previsible): ${semilla.texto}`,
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
    reglas: sistema.textoReglasParaPrompt(),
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

  const messages: Anthropic.MessageParam[] = [
    { role: "user", content: [{ type: "text", text: apertura, cache_control: CACHE }] },
    { role: "assistant", content: "Entendido. Continúo la partida." },
  ];

  d.historial.forEach((t, i) => {
    const mec = textoMecanica(t);
    const texto = `${mec ? `${mec}\n\n` : ""}${t.narracion || "(sin narración)"}`;
    messages.push({ role: "user", content: t.accion_jugador });
    const ultimo = i === d.historial.length - 1;
    messages.push({ role: "assistant", content: [{ type: "text", text: texto, ...(ultimo ? { cache_control: CACHE } : {}) }] });
  });

  const reciente = [...d.historial.slice(-3).map((t) => `${t.accion_jugador}\n${t.narracion}`), d.accion].join("\n");
  messages.push({ role: "user", content: d.accion });
  messages.push({ role: "system", content: textoEstado(d, reciente) });

  return { system, messages };
}
