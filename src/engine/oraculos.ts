import type { Rng } from "./tipos.js";

// Tablas propias para dar ideas al narrador: una acción y un tema al azar que
// evitan que la historia vaya siempre a lo previsible.

export const ACCIONES = [
  "atacar", "proteger", "huir", "engañar", "revelar", "ocultar", "traicionar", "ayudar",
  "buscar", "perder", "romper", "reparar", "invocar", "vigilar", "negociar", "exigir",
  "esperar", "seguir", "abandonar", "reclamar", "destruir", "crear", "cambiar", "resistir",
  "capturar", "liberar", "avisar", "cazar", "esconder", "descubrir", "sacrificar", "prometer",
  "vengar", "rendirse", "reunir", "dividir", "corromper", "purificar", "despertar", "dormir",
  "robar", "devolver", "desafiar", "obedecer", "explorar", "encerrar", "transformar", "recordar",
  "olvidar", "regresar",
];

export const TEMAS = [
  "un secreto", "la familia", "una deuda", "el poder", "la fe", "el miedo", "un juramento", "la tierra",
  "la muerte", "un recuerdo", "la riqueza", "el hambre", "la libertad", "un rival", "la sangre", "el honor",
  "la magia", "la frontera", "un refugio", "una enfermedad", "la ley", "un mensaje", "la tormenta", "un objeto antiguo",
  "la venganza", "la esperanza", "un pacto", "la oscuridad", "el fuego", "el invierno", "un viaje", "la traición",
  "un niño", "los muertos", "una bestia", "el comercio", "la guerra", "un mapa", "la locura", "el destino",
  "un forastero", "las ruinas", "el río", "el bosque", "una profecía", "la culpa", "el orgullo", "un festín",
  "la cosecha", "el silencio",
];

export interface RespuestaAccionTema {
  accion: string;
  tema: string;
  texto: string;
}

export function oraculoAccionTema(rng: Rng): RespuestaAccionTema {
  const accion = ACCIONES[rng.dado(ACCIONES.length) - 1] ?? "buscar";
  const tema = TEMAS[rng.dado(TEMAS.length) - 1] ?? "un secreto";
  return { accion, tema, texto: `Inspiración: «${accion}» + «${tema}».` };
}

/** Elige un elemento al azar de una tabla temática del mundo. */
export function oraculoTabla(tabla: string[], rng: Rng): string | null {
  if (tabla.length === 0) return null;
  return tabla[rng.dado(tabla.length) - 1] ?? null;
}
