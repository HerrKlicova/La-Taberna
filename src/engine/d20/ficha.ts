import { z } from "zod";

// Sistema d20 propio: d20 + modificador de habilidad contra una dificultad (CD).
// Las habilidades mejoran con el uso.

export interface DefHabilidad {
  id: string;
  nombre: string;
  grupo: string;
}

export const HABILIDADES: DefHabilidad[] = [
  { id: "percepcion", nombre: "Percepción", grupo: "Explorador" },
  { id: "supervivencia", nombre: "Supervivencia", grupo: "Explorador" },
  { id: "atletismo", nombre: "Atletismo", grupo: "Explorador" },
  { id: "acrobacias", nombre: "Acrobacias", grupo: "Explorador" },
  { id: "cuerpo_a_cuerpo", nombre: "Cuerpo a cuerpo", grupo: "Combatiente" },
  { id: "distancia", nombre: "Combate a distancia", grupo: "Combatiente" },
  { id: "aguante", nombre: "Aguante", grupo: "Combatiente" },
  { id: "sigilo", nombre: "Sigilo", grupo: "Pícaro" },
  { id: "juego_de_manos", nombre: "Juego de manos", grupo: "Pícaro" },
  { id: "cerraduras", nombre: "Cerraduras y trampas", grupo: "Pícaro" },
  { id: "investigacion", nombre: "Investigación", grupo: "Erudito" },
  { id: "saber", nombre: "Saber", grupo: "Erudito" },
  { id: "medicina", nombre: "Medicina", grupo: "Erudito" },
  { id: "hechiceria", nombre: "Hechicería", grupo: "Arcano" },
  { id: "runas", nombre: "Runas y rituales", grupo: "Arcano" },
  { id: "persuasion", nombre: "Persuasión", grupo: "Social" },
  { id: "engano", nombre: "Engaño", grupo: "Social" },
  { id: "intimidacion", nombre: "Intimidación", grupo: "Social" },
  { id: "perspicacia", nombre: "Perspicacia", grupo: "Social" },
];
export const IDS_HABILIDAD = HABILIDADES.map((h) => h.id) as [string, ...string[]];
export const NOMBRE_HABILIDAD: Record<string, string> = Object.fromEntries(HABILIDADES.map((h) => [h.id, h.nombre]));

export const DIFICULTADES = {
  muy_facil: { nombre: "Muy fácil", cd: 6 },
  facil: { nombre: "Fácil", cd: 9 },
  normal: { nombre: "Normal", cd: 12 },
  dificil: { nombre: "Difícil", cd: 15 },
  muy_dificil: { nombre: "Muy difícil", cd: 18 },
  casi_imposible: { nombre: "Casi imposible", cd: 21 },
} as const;
export type Dificultad = keyof typeof DIFICULTADES;
export const IDS_DIFICULTAD = Object.keys(DIFICULTADES) as [Dificultad, ...Dificultad[]];

export const MOD_MIN = -3;
export const MOD_MAX = 8;

/** Usos necesarios para subir un punto el modificador. */
export function umbralMejora(mod: number): number {
  return Math.max(2, 4 + 2 * mod);
}

/** Experiencia necesaria para pasar del nivel n al n+1. */
export function xpParaSubir(nivel: number): number {
  return 30 * nivel;
}

export const TIPOS_OBJETO = ["arma", "armadura", "consumible", "objeto"] as const;

export const esquemaObjeto = z.object({
  nombre: z.string().min(1).max(80),
  tipo: z.enum(TIPOS_OBJETO),
  detalle: z.string().max(120),
  equipado: z.boolean(),
});
export type Objeto = z.infer<typeof esquemaObjeto>;

export const esquemaMision = z.object({
  id: z.string(),
  titulo: z.string().max(120),
  descripcion: z.string().max(800),
  objetivo: z.string().max(300),
  estado: z.enum(["activa", "completada", "fallida"]),
  notas: z.array(z.string().max(300)),
  xp: z.number().int().min(0),
});
export type Mision = z.infer<typeof esquemaMision>;

export const esquemaHabilidad = z.object({
  mod: z.number().int().min(MOD_MIN).max(MOD_MAX),
  usos: z.number().int().min(0),
});

export const esquemaFicha = z.object({
  arquetipo: z.string(),
  nivel: z.number().int().min(1),
  xp: z.number().int().min(0),
  vida: z.number().int().min(0),
  vidaMax: z.number().int().min(1),
  monedas: z.number().int().min(0),
  habilidades: z.record(z.string(), esquemaHabilidad),
  inventario: z.array(esquemaObjeto),
  misiones: z.array(esquemaMision),
  condiciones: z.array(z.string()),
});
export type FichaD20 = z.infer<typeof esquemaFicha>;

export interface Arquetipo {
  id: string;
  nombre: string;
  descripcion: string;
  mods: Record<string, number>;
  inventario: Omit<Objeto, "equipado">[];
  monedas: number;
}

const arma = (nombre: string, detalle: string) => ({ nombre, tipo: "arma" as const, detalle });
const armadura = (nombre: string, detalle: string) => ({ nombre, tipo: "armadura" as const, detalle });
const consumible = (nombre: string, detalle: string) => ({ nombre, tipo: "consumible" as const, detalle });
const objeto = (nombre: string, detalle = "") => ({ nombre, tipo: "objeto" as const, detalle });

export const ARQUETIPOS: Arquetipo[] = [
  {
    id: "guerrero",
    nombre: "Guerrero",
    descripcion: "Acero, aguante y pocas palabras.",
    mods: { cuerpo_a_cuerpo: 3, aguante: 2, atletismo: 2, intimidacion: 1, percepcion: 1, hechiceria: -2, runas: -1, juego_de_manos: -1 },
    inventario: [arma("Espada larga", "Cuerpo a cuerpo"), armadura("Cota de malla", "Protege el torso"), consumible("Venda limpia", "Cura 3 de vida")],
    monedas: 12,
  },
  {
    id: "picaro",
    nombre: "Pícaro",
    descripcion: "Sombras, cerraduras y bolsas ajenas.",
    mods: { sigilo: 3, juego_de_manos: 2, cerraduras: 2, engano: 1, acrobacias: 1, aguante: -1, hechiceria: -2, runas: -1 },
    inventario: [arma("Par de dagas", "Cuerpo a cuerpo"), armadura("Jubón de cuero", "Ligero y silencioso"), objeto("Ganzúas", "Abren cerraduras sencillas")],
    monedas: 18,
  },
  {
    id: "mago",
    nombre: "Mago",
    descripcion: "Conocimiento prohibido a cambio de un precio.",
    mods: { hechiceria: 3, saber: 2, runas: 2, investigacion: 1, perspicacia: 1, cuerpo_a_cuerpo: -2, atletismo: -1, aguante: -1 },
    inventario: [arma("Bastón de fresno", "Foco arcano"), armadura("Túnica de aprendiz", "Sin protección real"), objeto("Grimorio gastado", "Tres conjuros anotados")],
    monedas: 10,
  },
  {
    id: "explorador",
    nombre: "Explorador",
    descripcion: "Rastros, arcos y caminos que nadie más pisa.",
    mods: { supervivencia: 3, distancia: 2, percepcion: 2, sigilo: 1, medicina: 1, persuasion: -1, runas: -1, hechiceria: -1 },
    inventario: [arma("Arco corto", "A distancia"), arma("Cuchillo de caza", "Cuerpo a cuerpo"), objeto("Cuerda de seda", "15 metros")],
    monedas: 8,
  },
  {
    id: "trovador",
    nombre: "Trovador",
    descripcion: "Una lengua de plata y una sonrisa que abre puertas.",
    mods: { persuasion: 3, perspicacia: 2, engano: 2, saber: 1, juego_de_manos: 1, cuerpo_a_cuerpo: -1, aguante: -1, supervivencia: -1 },
    inventario: [arma("Estoque", "Cuerpo a cuerpo"), objeto("Laúd", "Afinado a medias"), objeto("Ropa elegante", "Para impresionar")],
    monedas: 25,
  },
  {
    id: "sanador",
    nombre: "Sanador",
    descripcion: "Manos firmes, hierbas y fe en algo más grande.",
    mods: { medicina: 3, runas: 2, perspicacia: 2, persuasion: 1, aguante: 1, sigilo: -1, distancia: -1, engano: -2 },
    inventario: [arma("Maza ligera", "Cuerpo a cuerpo"), consumible("Bolsa de hierbas", "Cura 5 de vida"), objeto("Símbolo sagrado", "")],
    monedas: 12,
  },
];

export const esquemaCreacion = z.object({
  arquetipo: z.string(),
  inventario: z.array(z.string().max(80)).max(10).default([]),
});
