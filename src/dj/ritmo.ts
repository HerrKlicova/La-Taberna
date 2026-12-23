import type { Turno } from "../db/repos.js";
import type { Cambio } from "../engine/tipos.js";

// Ritmo de la escena. El narrador tiende a alargarla con preguntas y detalles
// como si el tiempo estuviera parado. Aquí se cuenta cuánto lleva sin moverse y,
// según eso, se le exige que el mundo actúe o que lo pendiente se resuelva.

/** Qué ha pasado con el asunto de la escena en este turno, según el narrador. */
export const AVANCES = ["igual", "avanza", "resuelto"] as const;
/** Qué consigue una opción: enterarse de algo, cambiar la situación o zanjarla. */
export const EFECTOS = ["averigua", "mueve", "decide"] as const;

export interface Ritmo {
  /** Lo que está en juego en la escena y aún no se ha resuelto. */
  asunto: string;
  /** Turnos que lleva abierta. */
  turnos: number;
  /** Turnos seguidos en los que no ha cambiado nada. */
  quietos: number;
}

const MIRAR = "pregunt|mir|observ|examin|escuch|inspeccion|estudi|contempl|vigil|comprob|fij(?:ar[tms]e|o\\b)|asom[aoá]|recordar\\b|pens[aoá]|piens";
const EMPIEZA = new RegExp(`^(?:(?:yo|me|te|le|les|lo|la|los|las|se)\\s+)*(?:${MIRAR})`, "i");
const SIGUE = /\sy\s+(?:(?:me|te|le|les|lo|la|los|las)\s+)?(?:pregunt|mir|observ|examin|escuch|inspeccion|fij[aoá])/i;

/** ¿Solo sirve para enterarse de algo? «Preguntar a Brenna…», «Acercarte y observar…». */
export function soloAverigua(accion: string): boolean {
  if (SIGUE.test(accion)) return true;
  // «Asomarte al hueco y gritar que suban» ya es hacer algo.
  return EMPIEZA.test(accion.trim()) && !/\sy\s+\p{Ll}+r(?:te|le|les|lo|la|los|las)?(?!\p{L})/u.test(accion);
}

const MUEVEN = new Set(["lugar", "combate", "peligro", "objeto", "mision", "condicion"]);
const algoCambio = (cambios: unknown[]): boolean => (cambios as Partial<Cambio>[]).some((c) => MUEVEN.has(c?.tipo ?? ""));

/** Las partidas empezadas antes de llevar esta cuenta la sacan de sus últimos turnos. */
export function ritmoDeHistorial(historial: Pick<Turno, "accion_jugador" | "cambios" | "escenario">[], lugar: string): Ritmo {
  const r: Ritmo = { asunto: "", turnos: 0, quietos: 0 };
  let quieta = true;
  for (const t of [...historial].reverse()) {
    if (t.escenario.lugar !== lugar) break;
    r.turnos++;
    quieta &&= soloAverigua(t.accion_jugador) && !algoCambio(t.cambios);
    if (quieta) r.quietos++;
  }
  return r;
}

/** La cuenta después de un turno. El código no se fía de un «avanza» si solo se ha preguntado y nada ha cambiado. */
export function siguienteRitmo(antes: Ritmo, t: { accion: string; asunto: string; avance: unknown; cambios: Cambio[]; escenaCerrada: boolean; enCombate: boolean }): Ritmo {
  const cierra = t.avance === "resuelto" || t.escenaCerrada || t.cambios.some((c) => c.tipo === "lugar");
  if (cierra) return { asunto: t.asunto === antes.asunto ? "" : t.asunto, turnos: 0, quietos: 0 };
  const asunto = t.asunto || antes.asunto;
  if (t.enCombate) return { asunto, turnos: antes.turnos, quietos: 0 };
  const quieto = !algoCambio(t.cambios) && (t.avance === "igual" || soloAverigua(t.accion));
  return { asunto, turnos: antes.turnos + 1, quietos: quieto ? antes.quietos + 1 : 0 };
}

/** Lo que se le pide al narrador según lo parada que esté la escena. */
export function empuje(r: Ritmo): string {
  const asunto = r.asunto ? `Asunto pendiente de la escena: ${r.asunto}\n` : "";
  if (r.quietos >= 4 || r.turnos >= 12)
    return `${asunto}TOCA DESENLACE. La escena se ha alargado demasiado. Cuenta la respuesta a lo que hace el jugador en una frase y, en este mismo turno, haz que lo pendiente estalle o se resuelva por obra de los demás: la amenaza actúa del todo, alguien confiesa, cede o se marcha, llega quien venía. Nada de pistas ni preguntas nuevas. Las tres opciones son maneras distintas de zanjarlo o, si ya ha quedado zanjado, de dar el siguiente paso de la historia.`;
  if (r.quietos >= 2 || r.turnos >= 8)
    return `${asunto}LA ESCENA ESTÁ PARADA. Además de responder a lo que hace el jugador, haz que ocurra ya algo que la cambie: la amenaza presente da el paso con el que amenazaba, alguien toma una decisión y la cumple, o aparece lo que se oía venir. Que sea un hecho, no otra señal de que va a pasar. Al menos dos opciones responden a ese cambio.`;
  return `${asunto}Que al acabar el turno la situación no sea la misma que al empezar.`;
}
