import type { Rng } from "./tipos.js";

// Oráculos genéricos. Las tablas son propias (en español); la mecánica
// (pregunta de sí/no con probabilidad sobre d100, acción + tema) sigue el
// método de Ironsworn (CC BY 4.0, Shawn Tomkin).

export const PROBABILIDADES = {
  casi_seguro: 90,
  probable: 75,
  igualado: 50,
  improbable: 25,
  remoto: 10,
} as const;
export type Probabilidad = keyof typeof PROBABILIDADES;

export interface RespuestaOraculoSiNo {
  pregunta: string;
  probabilidad: Probabilidad;
  tirada: number;
  respuesta: "sí" | "no";
  extrema: boolean;
  texto: string;
}

/** Pregunta de sí/no. Sale "sí" si el d100 es <= probabilidad. Dobles (11, 22…) = respuesta extrema. */
export function oraculoSiNo(pregunta: string, probabilidad: Probabilidad, rng: Rng): RespuestaOraculoSiNo {
  const tirada = rng.dado(100);
  const si = tirada <= PROBABILIDADES[probabilidad];
  const extrema = tirada % 11 === 0 && tirada < 100;
  const respuesta = si ? "sí" : "no";
  const texto = extrema
    ? `${si ? "Sí" : "No"}, y de forma extrema o con un giro inesperado.`
    : `${si ? "Sí" : "No"}.`;
  return { pregunta, probabilidad, tirada, respuesta, extrema, texto };
}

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
