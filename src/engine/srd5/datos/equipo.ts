import type { TipoDano } from "./base.js";

export type Propiedad = "sutil" | "ligera" | "pesada" | "a_dos_manos" | "versatil" | "arrojadiza" | "distancia" | "alcance" | "recarga";
export type Maestria = "derribar" | "rozar" | "empujar" | "debilitar" | "hendir" | "mellar" | "ralentizar" | "molestar";

export const MAESTRIAS: Record<Maestria, { nombre: string; texto: string }> = {
  derribar: { nombre: "Derribar", texto: "Si impactas, el objetivo hace una salvación de Constitución o cae derribado." },
  rozar: { nombre: "Rozar", texto: "Si fallas, haces igualmente un daño igual a tu modificador." },
  empujar: { nombre: "Empujar", texto: "Si impactas, apartas al objetivo hasta 3 metros." },
  debilitar: { nombre: "Debilitar", texto: "Si impactas, el objetivo tiene desventaja en su siguiente ataque." },
  hendir: { nombre: "Hendir", texto: "Si impactas, puedes golpear también a otro enemigo cercano, sin sumar tu modificador al daño." },
  mellar: { nombre: "Mella", texto: "El ataque con la otra arma ligera no te gasta la acción adicional." },
  ralentizar: { nombre: "Ralentizar", texto: "Si impactas, el objetivo se mueve más despacio." },
  molestar: { nombre: "Molestar", texto: "Si impactas, tienes ventaja en tu siguiente ataque contra ese objetivo." },
};

export interface Arma {
  id: string;
  nombre: string;
  /** Otras formas de llamarla, para reconocerla en el inventario. */
  alias?: string[];
  marcial: boolean;
  dano: string;
  /** Daño a dos manos si es versátil. */
  dano2?: string;
  tipo: TipoDano;
  props: Propiedad[];
  maestria: Maestria;
  precio: number;
}

const a = (id: string, nombre: string, marcial: boolean, dano: string, tipo: TipoDano, props: Propiedad[], maestria: Maestria, precio: number, extra: Partial<Arma> = {}): Arma => ({
  id,
  nombre,
  marcial,
  dano,
  tipo,
  props,
  maestria,
  precio,
  ...extra,
});

export const ARMAS: Arma[] = [
  a("baston", "Bastón", false, "1d6", "contundente", ["versatil"], "derribar", 0.2, { dano2: "1d8" }),
  a("daga", "Daga", false, "1d4", "perforante", ["sutil", "ligera", "arrojadiza"], "mellar", 2, { alias: ["cuchillo", "puñal"] }),
  a("garrote", "Garrote", false, "1d4", "contundente", ["ligera"], "ralentizar", 0.1, { alias: ["porra", "palo"] }),
  a("gran_garrote", "Gran garrote", false, "1d8", "contundente", ["a_dos_manos"], "empujar", 0.2),
  a("hacha_mano", "Hacha de mano", false, "1d6", "cortante", ["ligera", "arrojadiza"], "molestar", 5, { alias: ["hachuela"] }),
  a("jabalina", "Jabalina", false, "1d6", "perforante", ["arrojadiza"], "ralentizar", 0.5),
  a("lanza", "Lanza", false, "1d6", "perforante", ["arrojadiza", "versatil"], "debilitar", 1, { dano2: "1d8" }),
  a("martillo_ligero", "Martillo ligero", false, "1d4", "contundente", ["ligera", "arrojadiza"], "mellar", 2),
  a("maza", "Maza", false, "1d6", "contundente", [], "debilitar", 5),
  a("hoz", "Hoz", false, "1d4", "cortante", ["ligera"], "mellar", 1),
  a("arco_corto", "Arco corto", false, "1d6", "perforante", ["distancia", "a_dos_manos"], "molestar", 25),
  a("ballesta_ligera", "Ballesta ligera", false, "1d8", "perforante", ["distancia", "a_dos_manos", "recarga"], "ralentizar", 25),
  a("honda", "Honda", false, "1d4", "contundente", ["distancia"], "ralentizar", 0.1),
  a("dardo", "Dardo", false, "1d4", "perforante", ["distancia", "sutil", "arrojadiza"], "molestar", 0.05),
  a("alabarda", "Alabarda", true, "1d10", "cortante", ["pesada", "alcance", "a_dos_manos"], "hendir", 20),
  a("cimitarra", "Cimitarra", true, "1d6", "cortante", ["sutil", "ligera"], "mellar", 25),
  a("espada_corta", "Espada corta", true, "1d6", "perforante", ["sutil", "ligera"], "molestar", 10),
  a("espada_larga", "Espada larga", true, "1d8", "cortante", ["versatil"], "debilitar", 15, { dano2: "1d10", alias: ["espada"] }),
  a("espadon", "Espadón", true, "2d6", "cortante", ["pesada", "a_dos_manos"], "rozar", 50, { alias: ["mandoble"] }),
  a("estoque", "Estoque", true, "1d8", "perforante", ["sutil"], "molestar", 25),
  a("gran_hacha", "Gran hacha", true, "1d12", "cortante", ["pesada", "a_dos_manos"], "hendir", 30),
  a("guja", "Guja", true, "1d10", "cortante", ["pesada", "alcance", "a_dos_manos"], "rozar", 20),
  a("hacha_batalla", "Hacha de batalla", true, "1d8", "cortante", ["versatil"], "derribar", 10, { dano2: "1d10", alias: ["hacha"] }),
  a("latigo", "Látigo", true, "1d4", "cortante", ["sutil", "alcance"], "ralentizar", 2),
  a("lucero", "Lucero del alba", true, "1d8", "perforante", [], "debilitar", 15),
  a("martillo_guerra", "Martillo de guerra", true, "1d8", "contundente", ["versatil"], "empujar", 15, { dano2: "1d10", alias: ["martillo"] }),
  a("mayal", "Mayal", true, "1d8", "contundente", [], "debilitar", 10),
  a("maza_armas", "Gran maza", true, "2d6", "contundente", ["pesada", "a_dos_manos"], "derribar", 10),
  a("pica", "Pica", true, "1d10", "perforante", ["pesada", "alcance", "a_dos_manos"], "empujar", 5),
  a("tridente", "Tridente", true, "1d8", "perforante", ["arrojadiza", "versatil"], "derribar", 5, { dano2: "1d10" }),
  a("arco_largo", "Arco largo", true, "1d8", "perforante", ["distancia", "pesada", "a_dos_manos"], "ralentizar", 50, { alias: ["arco"] }),
  a("ballesta_mano", "Ballesta de mano", true, "1d6", "perforante", ["distancia", "ligera", "recarga"], "molestar", 75),
  a("ballesta_pesada", "Ballesta pesada", true, "1d10", "perforante", ["distancia", "pesada", "a_dos_manos", "recarga"], "empujar", 50, { alias: ["ballesta"] }),
];

export type CategoriaArmadura = "ligera" | "media" | "pesada" | "escudo";
export interface Armadura {
  id: string;
  nombre: string;
  alias?: string[];
  categoria: CategoriaArmadura;
  ca: number;
  /** Fuerza mínima para no ir más despacio. */
  fuerza?: number;
  sigiloDesventaja?: boolean;
  precio: number;
}
export const ARMADURAS: Armadura[] = [
  { id: "acolchada", nombre: "Armadura acolchada", alias: ["acolchada", "gambesón"], categoria: "ligera", ca: 11, sigiloDesventaja: true, precio: 5 },
  { id: "cuero", nombre: "Armadura de cuero", alias: ["cuero", "jubón de cuero"], categoria: "ligera", ca: 11, precio: 10 },
  { id: "cuero_tachonado", nombre: "Armadura de cuero tachonado", alias: ["cuero tachonado"], categoria: "ligera", ca: 12, precio: 45 },
  { id: "pieles", nombre: "Armadura de pieles", alias: ["pieles"], categoria: "media", ca: 12, precio: 10 },
  { id: "camisa_malla", nombre: "Camisa de malla", categoria: "media", ca: 13, precio: 50 },
  { id: "escamas", nombre: "Cota de escamas", alias: ["escamas"], categoria: "media", ca: 14, sigiloDesventaja: true, precio: 50 },
  { id: "coraza", nombre: "Coraza", categoria: "media", ca: 14, precio: 400 },
  { id: "media_armadura", nombre: "Media armadura", categoria: "media", ca: 15, sigiloDesventaja: true, precio: 750 },
  { id: "anillas", nombre: "Cota de anillas", categoria: "pesada", ca: 14, sigiloDesventaja: true, precio: 30 },
  { id: "cota_malla", nombre: "Cota de malla", categoria: "pesada", ca: 16, fuerza: 13, sigiloDesventaja: true, precio: 75 },
  { id: "bandas", nombre: "Armadura de bandas", categoria: "pesada", ca: 17, fuerza: 15, sigiloDesventaja: true, precio: 200 },
  { id: "placas", nombre: "Armadura de placas", alias: ["placas"], categoria: "pesada", ca: 18, fuerza: 15, sigiloDesventaja: true, precio: 1500 },
  { id: "escudo", nombre: "Escudo", categoria: "escudo", ca: 2, precio: 10 },
];

/** Consumibles que resuelve el código. */
export const CONSUMIBLES = [
  { id: "pocion_curacion", nombre: "Poción de curación", cura: "2d4+2", precio: 50, detalle: "Recupera 2d4+2 puntos de golpe" },
  { id: "pocion_curacion_mayor", nombre: "Poción de curación mayor", cura: "4d4+4", precio: 150, detalle: "Recupera 4d4+4 puntos de golpe" },
] as const;

const porId = <T extends { id: string }>(l: readonly T[]) => new Map<string, T>(l.map((x) => [x.id, x]));
const ARMA = porId(ARMAS);
const ARMADURA = porId(ARMADURAS);
export const arma = (id: string | null | undefined): Arma | undefined => (id ? ARMA.get(id) : undefined);
export const armadura = (id: string | null | undefined): Armadura | undefined => (id ? ARMADURA.get(id) : undefined);

const plano = (s: string) =>
  s
    .toLocaleLowerCase("es")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

/** Reconoce un arma, armadura o poción por su nombre («Espada larga de mi madre»). */
export function reconocer(nombre: string): { id: string; tipo: "arma" | "armadura" | "consumible" } | null {
  const n = ` ${plano(nombre)} `;
  const casa = (t: string) => n.includes(` ${plano(t)} `) || n.includes(` ${plano(t)}s `);
  const todas = [
    ...ARMAS.map((x) => ({ id: x.id, tipo: "arma" as const, claves: [x.nombre, ...(x.alias ?? [])] })),
    ...ARMADURAS.map((x) => ({ id: x.id, tipo: "armadura" as const, claves: [x.nombre, ...(x.alias ?? [])] })),
    ...CONSUMIBLES.map((x) => ({ id: x.id, tipo: "consumible" as const, claves: [x.nombre] })),
  ].flatMap((x) => x.claves.map((c) => ({ id: x.id, tipo: x.tipo, c })));
  // Gana la clave más larga: «arco corto» antes que «arco».
  const m = todas.filter((x) => casa(x.c)).sort((p, q) => q.c.length - p.c.length)[0];
  return m ? { id: m.id, tipo: m.tipo } : null;
}
