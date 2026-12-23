import { z } from "zod";
import { ESCENAS } from "../comun/escenas.js";

export { nivelConfianza } from "../comun/confianza.js";

export const esquemaMundo = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  nombre: z.string(),
  descripcion: z.string(),
  tono: z.string(),
  sistema_id: z.string(),
  estilo_visual: z.string(),
  /** Si nieva en las ilustraciones de exterior. */
  nieve: z.boolean().optional(),
  lugar_inicial: z.string(),
  momento_inicial: z.string().default("anochecer"),
  /** Opciones sugeridas antes del primer turno. */
  opciones_iniciales: z
    .array(z.object({ texto: z.string(), habilidad: z.string().nullable().default(null), dificultad: z.string().nullable().default(null), pnj: z.string().nullable().default(null) }))
    .default([]),
  inicio: z.string(),
  verdades: z.array(z.string()),
  lugares: z.array(z.object({ nombre: z.string(), descripcion: z.string(), /** Ilustración del lugar. */ escena: z.enum(ESCENAS).optional() })),
  facciones: z.array(
    z.object({ nombre: z.string(), objetivo: z.string(), reloj: z.object({ nombre: z.string(), total: z.number().int().min(4).max(12) }) }),
  ),
  pnjs: z.array(
    z.object({
      nombre: z.string(),
      descripcion: z.string(),
      actitud: z.string(),
      ubicacion: z.string(),
      conoce: z.array(z.string()),
      confianza: z.number().int().min(-100).max(100).default(0),
    }),
  ),
  lore: z.array(
    z.object({
      titulo: z.string(),
      contenido: z.string(),
      palabras_clave: z.array(z.string()),
      constante: z.boolean().default(false),
      secreto: z.boolean().default(false),
    }),
  ),
  oraculos: z.object({
    nombres: z.array(z.string()),
    lugares: z.array(z.string()),
    complicaciones: z.array(z.string()),
  }),
});
export type Mundo = z.infer<typeof esquemaMundo>;

export const esquemaSesionCero = z.object({
  tono: z.string().max(300).default(""),
  letalidad: z.enum(["baja", "media", "alta"]).default("media"),
  lineas: z.string().max(500).default(""),
  velos: z.string().max(500).default(""),
  temas: z.string().max(500).default(""),
});
export type SesionCero = z.infer<typeof esquemaSesionCero>;

export const esquemaReloj = z.object({ nombre: z.string(), segmentos: z.number().int().min(0), total: z.number().int().min(2).max(12) });

export const esquemaOpcion = z.object({
  texto: z.string(),
  /** Habilidad que probablemente se tirará (id del sistema), si la hay. */
  habilidad: z.string().nullable(),
  /** Dificultad prevista (id del sistema), si la hay. */
  dificultad: z.string().nullable(),
  /** PNJ al que va dirigida, si es una acción social. */
  pnj: z.string().nullable().default(null),
});
export type Opcion = z.infer<typeof esquemaOpcion>;

export const esquemaEstadoMundo = z.object({
  lugar_actual: z.string(),
  lugares_visitados: z.array(z.string()),
  relojes: z.array(esquemaReloj),
  /** Momento del día (amanecer, mañana, mediodía, tarde, anochecer, noche, madrugada). */
  momento: z.string().default("anochecer"),
  /** Tipo de lugar, para la ilustración. */
  escena: z.string().nullable().default(null),
  /** Lo que está en juego en la escena y cuánto lleva sin moverse; null en partidas que aún no lo contaban. */
  ritmo: z.object({ asunto: z.string(), turnos: z.number(), quietos: z.number() }).nullable().default(null),
  /** Opciones sugeridas al jugador tras el último turno. */
  opciones: z.array(z.union([z.string().transform((texto) => ({ texto, habilidad: null, dificultad: null, pnj: null })), esquemaOpcion])).default([]),
});
export type EstadoMundo = z.infer<typeof esquemaEstadoMundo>;

export function estadoInicial(m: Mundo): EstadoMundo {
  return {
    lugar_actual: m.lugar_inicial,
    lugares_visitados: [m.lugar_inicial],
    relojes: m.facciones.map((f) => ({ nombre: f.reloj.nombre, segmentos: 0, total: f.reloj.total })),
    momento: m.momento_inicial,
    escena: m.lugares.find((l) => l.nombre === m.lugar_inicial)?.escena ?? null,
    ritmo: null,
    opciones: m.opciones_iniciales,
  };
}
