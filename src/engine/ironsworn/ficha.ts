import { z } from "zod";

export const ATRIBUTOS = ["agilidad", "corazon", "hierro", "sombra", "ingenio"] as const;
export type Atributo = (typeof ATRIBUTOS)[number];

export const NOMBRE_ATRIBUTO: Record<Atributo, string> = {
  agilidad: "Agilidad",
  corazon: "Corazón",
  hierro: "Hierro",
  sombra: "Sombra",
  ingenio: "Ingenio",
};

export const RANGOS = ["problematico", "peligroso", "formidable", "extremo", "epico"] as const;
export type Rango = (typeof RANGOS)[number];

/** Casillas (ticks, de 40) que se marcan por cada "marca de progreso" según el rango. */
export const TICKS_POR_MARCA: Record<Rango, number> = {
  problematico: 12,
  peligroso: 8,
  formidable: 4,
  extremo: 2,
  epico: 1,
};

export const NOMBRE_RANGO: Record<Rango, string> = {
  problematico: "problemático",
  peligroso: "peligroso",
  formidable: "formidable",
  extremo: "extremo",
  epico: "épico",
};

export const TIPOS_PISTA = ["voto", "combate", "viaje"] as const;
export type TipoPista = (typeof TIPOS_PISTA)[number];

export const esquemaPista = z.object({
  id: z.string(),
  tipo: z.enum(TIPOS_PISTA),
  titulo: z.string(),
  rango: z.enum(RANGOS),
  ticks: z.number().int().min(0).max(40),
  terminada: z.boolean(),
});
export type Pista = z.infer<typeof esquemaPista>;

export const esquemaFicha = z.object({
  atributos: z.object({
    agilidad: z.number().int().min(1).max(4),
    corazon: z.number().int().min(1).max(4),
    hierro: z.number().int().min(1).max(4),
    sombra: z.number().int().min(1).max(4),
    ingenio: z.number().int().min(1).max(4),
  }),
  salud: z.number().int().min(0).max(5),
  espiritu: z.number().int().min(0).max(5),
  suministros: z.number().int().min(0).max(5),
  impulso: z.number().int().min(-6).max(10),
  impulsoMax: z.number().int().min(0).max(10),
  impulsoReinicio: z.number().int().min(0).max(2),
  experiencia: z.number().int().min(0),
  pistas: z.array(esquemaPista),
  inventario: z.array(z.string()),
  condiciones: z.array(z.string()),
});
export type FichaIronsworn = z.infer<typeof esquemaFicha>;

export const esquemaCreacion = z.object({
  atributos: esquemaFicha.shape.atributos,
  votoInicial: z.string().min(3).max(200),
  inventario: z.array(z.string().max(80)).max(10).default([]),
});

/** Comprueba el reparto estándar 3/2/2/1/1. */
export function repartoValido(a: FichaIronsworn["atributos"]): boolean {
  const valores = Object.values(a).sort((x, y) => y - x);
  return JSON.stringify(valores) === JSON.stringify([3, 2, 2, 1, 1]);
}

export const LIMITES: Record<"salud" | "espiritu" | "suministros", [number, number]> = {
  salud: [0, 5],
  espiritu: [0, 5],
  suministros: [0, 5],
};

export function puntuacionProgreso(p: Pista): number {
  return Math.min(10, Math.floor(p.ticks / 4));
}
