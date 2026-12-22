// Quinta edición, SRD 5.2.1 (CC BY 4.0). Características, habilidades, dificultades,
// condiciones y tablas generales. Los textos son resúmenes propios en español.

export const CARACTERISTICAS = [
  { id: "fue", nombre: "Fuerza", corto: "FUE", para: "levantar, romper, golpear con armas pesadas" },
  { id: "des", nombre: "Destreza", corto: "DES", para: "reflejos, puntería, sigilo" },
  { id: "con", nombre: "Constitución", corto: "CON", para: "aguante, salud, puntos de golpe" },
  { id: "int", nombre: "Inteligencia", corto: "INT", para: "memoria, estudio, lógica" },
  { id: "sab", nombre: "Sabiduría", corto: "SAB", para: "percepción, intuición, voluntad" },
  { id: "car", nombre: "Carisma", corto: "CAR", para: "convencer, mandar, engañar" },
] as const;
export type Car = (typeof CARACTERISTICAS)[number]["id"];
export const IDS_CAR = CARACTERISTICAS.map((c) => c.id) as [Car, ...Car[]];
export const NOMBRE_CAR = Object.fromEntries(CARACTERISTICAS.map((c) => [c.id, c.nombre])) as Record<Car, string>;

export const HABILIDADES = [
  { id: "acrobacias", nombre: "Acrobacias", car: "des", para: "mantener el equilibrio, caer bien, escurrirse" },
  { id: "arcanos", nombre: "Conocimiento arcano", car: "int", para: "recordar saber sobre magia, runas y planos" },
  { id: "atletismo", nombre: "Atletismo", car: "fue", para: "trepar, saltar, nadar, forcejear, derribar" },
  { id: "engano", nombre: "Engaño", car: "car", para: "mentir de forma creíble, disfrazarse" },
  { id: "historia", nombre: "Historia", car: "int", para: "recordar hechos, personas y reinos del pasado" },
  { id: "interpretacion", nombre: "Interpretación", car: "car", para: "actuar, tocar, contar historias, bailar" },
  { id: "intimidacion", nombre: "Intimidación", car: "car", para: "amenazar o imponer respeto" },
  { id: "investigacion", nombre: "Investigación", car: "int", para: "atar cabos, registrar a fondo, deducir" },
  { id: "juego_de_manos", nombre: "Juego de manos", car: "des", para: "robar bolsillos, esconder objetos, abrir cerraduras" },
  { id: "medicina", nombre: "Medicina", car: "sab", para: "diagnosticar, estabilizar, saber de qué murió alguien" },
  { id: "naturaleza", nombre: "Naturaleza", car: "int", para: "recordar saber sobre terreno, plantas, animales y clima" },
  { id: "percepcion", nombre: "Percepción", car: "sab", para: "ver, oír u oler algo que se escapa" },
  { id: "perspicacia", nombre: "Perspicacia", car: "sab", para: "leer intenciones y estados de ánimo" },
  { id: "persuasion", nombre: "Persuasión", car: "car", para: "convencer con sinceridad y buen trato" },
  { id: "religion", nombre: "Religión", car: "int", para: "recordar saber sobre dioses, ritos y símbolos" },
  { id: "sigilo", nombre: "Sigilo", car: "des", para: "esconderse y moverse sin ruido" },
  { id: "supervivencia", nombre: "Supervivencia", car: "sab", para: "seguir rastros, orientarse, evitar peligros naturales" },
  { id: "trato_animales", nombre: "Trato con animales", car: "sab", para: "calmar o entrenar a un animal" },
] as const satisfies readonly { id: string; nombre: string; car: Car; para: string }[];
export type Hab = (typeof HABILIDADES)[number]["id"];
export const IDS_HAB = HABILIDADES.map((h) => h.id) as [Hab, ...Hab[]];
export const NOMBRE_HAB = Object.fromEntries(HABILIDADES.map((h) => [h.id, h.nombre])) as Record<Hab, string>;
export const CAR_DE_HAB = Object.fromEntries(HABILIDADES.map((h) => [h.id, h.car])) as Record<Hab, Car>;
export const esHab = (x: unknown): x is Hab => typeof x === "string" && x in NOMBRE_HAB;
export const esCar = (x: unknown): x is Car => typeof x === "string" && x in NOMBRE_CAR;

/** Clases de dificultad típicas del reglamento. */
export const DIFICULTADES = {
  muy_facil: { nombre: "Muy fácil", cd: 5 },
  facil: { nombre: "Fácil", cd: 10 },
  media: { nombre: "Media", cd: 15 },
  dificil: { nombre: "Difícil", cd: 20 },
  muy_dificil: { nombre: "Muy difícil", cd: 25 },
  casi_imposible: { nombre: "Casi imposible", cd: 30 },
} as const;
export type Dificultad = keyof typeof DIFICULTADES;
export const IDS_DIF = Object.keys(DIFICULTADES) as [Dificultad, ...Dificultad[]];
export const esDif = (x: unknown): x is Dificultad => typeof x === "string" && x in DIFICULTADES;

export const TIPOS_DANO = ["acido", "contundente", "cortante", "electrico", "fuego", "fuerza", "frio", "necrotico", "perforante", "psiquico", "radiante", "trueno", "veneno"] as const;
export type TipoDano = (typeof TIPOS_DANO)[number];
export const NOMBRE_DANO: Record<TipoDano, string> = {
  acido: "ácido",
  contundente: "contundente",
  cortante: "cortante",
  electrico: "eléctrico",
  fuego: "de fuego",
  fuerza: "de fuerza",
  frio: "de frío",
  necrotico: "necrótico",
  perforante: "perforante",
  psiquico: "psíquico",
  radiante: "radiante",
  trueno: "de trueno",
  veneno: "de veneno",
};

/** Lo que cambia cada condición en las tiradas. */
export interface Condicion {
  nombre: string;
  texto: string;
  /** No puede actuar. */
  incapacita?: boolean;
  /** Se le ataca con ventaja / ataca con desventaja. */
  leAtacanConVentaja?: boolean;
  atacaConDesventaja?: boolean;
  /** Desventaja en pruebas de característica. */
  pruebasConDesventaja?: boolean;
  /** Falla automáticamente las salvaciones de Fuerza y Destreza. */
  fallaFueDes?: boolean;
  desventajaDes?: boolean;
  /** Los impactos cuerpo a cuerpo son críticos. */
  criticos?: boolean;
  /** Le atacan con desventaja y ataca con ventaja. */
  oculto?: boolean;
}

export const CONDICIONES = {
  agarrado: { nombre: "Agarrado", texto: "No puedes moverte y atacas con desventaja a quien no te agarra." },
  apresado: { nombre: "Apresado", texto: "No puedes moverte; atacas con desventaja y te atacan con ventaja.", leAtacanConVentaja: true, atacaConDesventaja: true, desventajaDes: true },
  asustado: { nombre: "Asustado", texto: "Desventaja en ataques y pruebas mientras veas lo que temes.", atacaConDesventaja: true, pruebasConDesventaja: true },
  aturdido: { nombre: "Aturdido", texto: "No puedes actuar y te atacan con ventaja.", incapacita: true, leAtacanConVentaja: true, fallaFueDes: true },
  cegado: { nombre: "Cegado", texto: "No ves: atacas con desventaja y te atacan con ventaja.", leAtacanConVentaja: true, atacaConDesventaja: true },
  derribado: { nombre: "Derribado", texto: "En el suelo: atacas con desventaja y de cerca te atacan con ventaja.", leAtacanConVentaja: true, atacaConDesventaja: true },
  ensordecido: { nombre: "Ensordecido", texto: "No oyes nada." },
  envenenado: { nombre: "Envenenado", texto: "Desventaja en ataques y pruebas.", atacaConDesventaja: true, pruebasConDesventaja: true },
  hechizado: { nombre: "Hechizado", texto: "No puedes atacar a quien te hechizó, que te trata con ventaja." },
  incapacitado: { nombre: "Incapacitado", texto: "No puedes hacer acciones ni reacciones.", incapacita: true },
  inconsciente: { nombre: "Inconsciente", texto: "Fuera de combate, sin enterarte de nada.", incapacita: true, leAtacanConVentaja: true, fallaFueDes: true, criticos: true },
  invisible: { nombre: "Invisible", texto: "No se te ve: atacas con ventaja y te atacan con desventaja.", oculto: true },
  paralizado: { nombre: "Paralizado", texto: "No puedes moverte ni hablar; de cerca, los golpes son críticos.", incapacita: true, leAtacanConVentaja: true, fallaFueDes: true, criticos: true },
  petrificado: { nombre: "Petrificado", texto: "Convertido en piedra.", incapacita: true, leAtacanConVentaja: true, fallaFueDes: true },
} as const satisfies Record<string, Condicion>;
export type IdCondicion = keyof typeof CONDICIONES;
export const IDS_CONDICION = Object.keys(CONDICIONES) as [IdCondicion, ...IdCondicion[]];
export const esCondicion = (x: unknown): x is IdCondicion => typeof x === "string" && x in CONDICIONES;
export const condicion = (id: string): Condicion | undefined => (CONDICIONES as Record<string, Condicion>)[id];

/** Nivel máximo que cubre esta versión y experiencia total para alcanzar cada nivel. */
export const NIVEL_MAX = 5;
export const PX_NIVEL = [0, 0, 300, 900, 2700, 6500];
export const nivelPorPx = (px: number): number => {
  let n = 1;
  for (let i = 2; i <= NIVEL_MAX; i++) if (px >= PX_NIVEL[i]!) n = i;
  return n;
};
export const bonoCompetencia = (nivel: number): number => 2 + Math.floor((nivel - 1) / 4);
export const mod = (puntuacion: number): number => Math.floor((puntuacion - 10) / 2);

/** Matriz estándar de puntuaciones. */
export const MATRIZ = [15, 14, 13, 12, 10, 8] as const;

/** Espacios de conjuro por nivel de personaje: [nivel 1, nivel 2, nivel 3]. */
export const ESPACIOS = {
  completo: [[0, 0, 0], [2, 0, 0], [3, 0, 0], [4, 2, 0], [4, 3, 0], [4, 3, 2]],
  medio: [[0, 0, 0], [2, 0, 0], [2, 0, 0], [3, 0, 0], [3, 0, 0], [4, 2, 0]],
  /** Magia de pacto: pocos espacios, todos del nivel más alto. */
  pacto: [[0, 0, 0], [1, 0, 0], [2, 0, 0], [0, 2, 0], [0, 2, 0], [0, 0, 2]],
} as const;
