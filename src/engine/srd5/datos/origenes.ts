import type { Car, Hab, TipoDano } from "./base.js";

// Especies, trasfondos y dotes de origen del SRD 5.2.1.

export interface Linaje {
  id: string;
  nombre: string;
  texto: string;
  truco?: string;
  /** Conjuros que se aprenden a nivel 1, 3 y 5; uno de cada al día sin gastar espacio. */
  conjuros?: Partial<Record<1 | 3 | 5, string>>;
  resistencia?: TipoDano;
}

export interface Especie {
  id: string;
  nombre: string;
  descripcion: string;
  velocidad: number;
  /** Metros de visión en la oscuridad. */
  oscuridad: number;
  rasgos: { id: string; nombre: string; texto: string; nivel?: number }[];
  linajes?: { pregunta: string; opciones: Linaje[] };
  resistencias?: TipoDano[];
}

const dragon = (id: string, nombre: string, tipo: TipoDano, de: string): Linaje => ({ id, nombre, resistencia: tipo, texto: `Aliento y resistencia ${de}.` });

export const ESPECIES: Especie[] = [
  {
    id: "humano",
    nombre: "Humano",
    descripcion: "Se adapta a todo y nunca se queda quieto.",
    velocidad: 9,
    oscuridad: 0,
    rasgos: [
      { id: "ingenioso", nombre: "Ingenioso", texto: "Ganas inspiración heroica tras cada descanso largo." },
      { id: "habil", nombre: "Hábil", texto: "Una habilidad más." },
      { id: "versatil", nombre: "Versátil", texto: "Una dote de origen más." },
    ],
  },
  {
    id: "elfo",
    nombre: "Elfo",
    descripcion: "Vive siglos y tiene un pie en el mundo de las hadas.",
    velocidad: 9,
    oscuridad: 18,
    rasgos: [
      { id: "ascendencia_feerica", nombre: "Ascendencia feérica", texto: "Ventaja para evitar que te hechicen." },
      { id: "sentidos_agudos", nombre: "Sentidos agudos", texto: "Competencia en Percepción, Perspicacia o Supervivencia." },
      { id: "trance", nombre: "Trance", texto: "No duermes: te bastan 4 horas de meditación y la magia no te duerme." },
    ],
    linajes: {
      pregunta: "Linaje élfico",
      opciones: [
        { id: "alto_elfo", nombre: "Alto elfo", texto: "Conoces Prestidigitación.", truco: "prestidigitacion", conjuros: { 3: "detectar_magia", 5: "paso_brumoso" } },
        { id: "elfo_bosques", nombre: "Elfo de los bosques", texto: "Más veloz (10,5 m). Conoces Arte druídico.", truco: "arte_druidico", conjuros: { 3: "zancada_larga", 5: "pasar_sin_rastro" } },
        { id: "drow", nombre: "Drow", texto: "Ves en la oscuridad a 36 m. Conoces Luces danzantes.", truco: "luces_danzantes", conjuros: { 3: "fuego_feerico", 5: "oscuridad" } },
      ],
    },
  },
  {
    id: "enano",
    nombre: "Enano",
    descripcion: "Duro como la piedra de la que habla con cariño.",
    velocidad: 9,
    oscuridad: 36,
    resistencias: ["veneno"],
    rasgos: [
      { id: "resistencia_enana", nombre: "Resistencia enana", texto: "Resistes el veneno y tienes ventaja para no envenenarte." },
      { id: "dureza_enana", nombre: "Dureza enana", texto: "1 punto de golpe más por nivel." },
      { id: "afinidad_piedra", nombre: "Afinidad con la piedra", texto: "Notas vibraciones a través de la piedra unas cuantas veces al día." },
    ],
  },
  {
    id: "mediano",
    nombre: "Mediano",
    descripcion: "Pequeño, tranquilo y con una suerte que no se explica.",
    velocidad: 9,
    oscuridad: 0,
    rasgos: [
      { id: "suerte", nombre: "Suerte", texto: "Si sacas un 1 en el d20, lo repites." },
      { id: "valiente", nombre: "Valiente", texto: "Ventaja para no asustarte." },
      { id: "sigilo_natural", nombre: "Sigilo natural", texto: "Puedes esconderte detrás de alguien más grande que tú." },
    ],
  },
  {
    id: "draconido",
    nombre: "Dracónido",
    descripcion: "Escamas, orgullo y el aliento de sus antepasados.",
    velocidad: 9,
    oscuridad: 18,
    rasgos: [
      { id: "aliento", nombre: "Ataque de aliento", texto: "En lugar de un ataque exhalas energía: 1d10 (2d10 a nivel 5), la mitad si superan una salvación de Destreza." },
      { id: "resistencia_dano", nombre: "Resistencia al daño", texto: "Resistes el daño de tu linaje." },
      { id: "vuelo_draconico", nombre: "Vuelo dracónico", texto: "A nivel 5, alas espectrales durante 10 minutos una vez al día.", nivel: 5 },
    ],
    linajes: {
      pregunta: "Antepasado dragón",
      opciones: [
        dragon("rojo", "Rojo", "fuego", "al fuego"),
        dragon("blanco", "Blanco", "frio", "al frío"),
        dragon("azul", "Azul", "electrico", "al rayo"),
        dragon("negro", "Negro", "acido", "al ácido"),
        dragon("verde", "Verde", "veneno", "al veneno"),
        dragon("oro", "Oro", "fuego", "al fuego"),
        dragon("plata", "Plata", "frio", "al frío"),
        dragon("bronce", "Bronce", "electrico", "al rayo"),
        dragon("cobre", "Cobre", "acido", "al ácido"),
        dragon("laton", "Latón", "fuego", "al fuego"),
      ],
    },
  },
  {
    id: "gnomo",
    nombre: "Gnomo",
    descripcion: "Curiosidad sin freno en un cuerpo pequeño.",
    velocidad: 9,
    oscuridad: 18,
    rasgos: [{ id: "astucia_gnoma", nombre: "Astucia gnoma", texto: "Ventaja en las salvaciones de Inteligencia, Sabiduría y Carisma." }],
    linajes: {
      pregunta: "Linaje gnomo",
      opciones: [
        { id: "gnomo_bosque", nombre: "Gnomo de los bosques", texto: "Conoces Ilusión menor y hablas con los animales.", truco: "ilusion_menor", conjuros: { 1: "hablar_animales" } },
        { id: "gnomo_rocas", nombre: "Gnomo de las rocas", texto: "Conoces Reparar y Prestidigitación, y construyes pequeños artilugios.", truco: "reparar" },
      ],
    },
  },
  {
    id: "goliat",
    nombre: "Goliat",
    descripcion: "Lleva sangre de gigantes y no le pesa nada.",
    velocidad: 10.5,
    oscuridad: 0,
    rasgos: [
      { id: "constitucion_poderosa", nombre: "Constitución poderosa", texto: "Ventaja para soltarte si te agarran. Cargas como alguien más grande." },
      { id: "forma_grande", nombre: "Forma grande", texto: "A nivel 5 creces durante 10 minutos: ventaja en pruebas de Fuerza.", nivel: 5 },
    ],
    linajes: {
      pregunta: "Antepasado gigante",
      opciones: [
        { id: "piedra", nombre: "De piedra", texto: "Reacción: reduces el daño de un golpe en 1d12 + Constitución." },
        { id: "fuego", nombre: "De fuego", texto: "Al golpear, 1d10 más de daño de fuego." },
        { id: "escarcha", nombre: "De escarcha", texto: "Al golpear, 1d6 más de daño de frío y frenas al enemigo." },
        { id: "colinas", nombre: "De las colinas", texto: "Al golpear, derribas al enemigo." },
        { id: "nubes", nombre: "De las nubes", texto: "Acción adicional: te teletransportas 9 metros." },
        { id: "tormenta", nombre: "De la tormenta", texto: "Reacción: quien te hiere sufre 1d8 de trueno." },
      ],
    },
  },
  {
    id: "orco",
    nombre: "Orco",
    descripcion: "Aguanta de pie cuando los demás ya han caído.",
    velocidad: 9,
    oscuridad: 36,
    rasgos: [
      { id: "subidon", nombre: "Subidón de adrenalina", texto: "Corres como acción adicional y ganas puntos de golpe temporales." },
      { id: "aguante", nombre: "Aguante implacable", texto: "Una vez al día, en vez de caer a 0 te quedas con 1 punto de golpe." },
    ],
  },
  {
    id: "tiefling",
    nombre: "Tiefling",
    descripcion: "Un antepasado del que nadie quiere hablar.",
    velocidad: 9,
    oscuridad: 18,
    rasgos: [{ id: "presencia", nombre: "Presencia sobrenatural", texto: "Conoces Taumaturgia." }],
    linajes: {
      pregunta: "Legado",
      opciones: [
        { id: "infernal", nombre: "Infernal", texto: "Resistes el fuego. Conoces Descarga de fuego.", truco: "descarga_fuego", resistencia: "fuego", conjuros: { 3: "represion_infernal", 5: "oscuridad" } },
        { id: "abisal", nombre: "Abisal", texto: "Resistes el veneno. Conoces Rociada venenosa.", truco: "rociada_venenosa", resistencia: "veneno", conjuros: { 3: "rayo_nauseabundo", 5: "inmovilizar_persona" } },
        { id: "ctonico", nombre: "Ctónico", texto: "Resistes el daño necrótico. Conoces Toque helado.", truco: "toque_helado", resistencia: "necrotico", conjuros: { 3: "falsa_vida", 5: "rayo_debilitador" } },
      ],
    },
  },
];

export const DOTES = [
  { id: "alerta", nombre: "Alerta", texto: "Sumas tu competencia a la iniciativa." },
  { id: "atacante_salvaje", nombre: "Atacante salvaje", texto: "Una vez por turno tiras dos veces el daño de tu arma y usas el mejor." },
  { id: "habilidoso", nombre: "Habilidoso", texto: "Tres habilidades más." },
  { id: "iniciado_clerigo", nombre: "Iniciado en la magia (clérigo)", texto: "Dos trucos de clérigo y un conjuro de nivel 1, una vez al día." },
  { id: "iniciado_mago", nombre: "Iniciado en la magia (mago)", texto: "Dos trucos de mago y un conjuro de nivel 1, una vez al día." },
  { id: "iniciado_druida", nombre: "Iniciado en la magia (druida)", texto: "Dos trucos de druida y un conjuro de nivel 1, una vez al día." },
] as const;
export type IdDote = (typeof DOTES)[number]["id"];

/** Lo que aprende cada versión de Iniciado en la magia si el jugador no elige otra cosa. */
export const INICIADO: Partial<Record<IdDote, { trucos: string[]; conjuro: string }>> = {
  iniciado_clerigo: { trucos: ["orientacion", "llama_sagrada", "luz", "taumaturgia"], conjuro: "curar_heridas" },
  iniciado_mago: { trucos: ["luz", "mano_mago", "descarga_fuego", "ilusion_menor"], conjuro: "proyectil_magico" },
  iniciado_druida: { trucos: ["producir_llama", "orientacion", "arte_druidico", "shillelagh"], conjuro: "curar_heridas" },
};

export interface Trasfondo {
  id: string;
  nombre: string;
  descripcion: string;
  /** Características que puede mejorar (+2 y +1, o +1 a las tres). */
  caracteristicas: [Car, Car, Car];
  dote: IdDote;
  habilidades: [Hab, Hab];
  herramienta: string;
  objetos: [id: string, cantidad: number][];
  otros: string[];
  oro: number;
}
export const TRASFONDOS: Trasfondo[] = [
  {
    id: "acolito",
    nombre: "Acólito",
    descripcion: "Creciste al servicio de un templo.",
    caracteristicas: ["int", "sab", "car"],
    dote: "iniciado_clerigo",
    habilidades: ["perspicacia", "religion"],
    herramienta: "Útiles de calígrafo",
    objetos: [],
    otros: ["Útiles de calígrafo", "Libro de plegarias", "Símbolo sagrado", "Túnica"],
    oro: 8,
  },
  {
    id: "criminal",
    nombre: "Criminal",
    descripcion: "Te ganaste la vida al otro lado de la ley.",
    caracteristicas: ["des", "con", "int"],
    dote: "alerta",
    habilidades: ["juego_de_manos", "sigilo"],
    herramienta: "Herramientas de ladrón",
    objetos: [["daga", 2]],
    otros: ["Herramientas de ladrón", "Palanca", "Ropa de viaje"],
    oro: 16,
  },
  {
    id: "erudito",
    nombre: "Erudito",
    descripcion: "Pasaste años entre manuscritos y preguntas.",
    caracteristicas: ["con", "int", "sab"],
    dote: "iniciado_mago",
    habilidades: ["arcanos", "historia"],
    herramienta: "Útiles de calígrafo",
    objetos: [["baston", 1]],
    otros: ["Útiles de calígrafo", "Libro de historia", "Pergamino", "Túnica"],
    oro: 8,
  },
  {
    id: "soldado",
    nombre: "Soldado",
    descripcion: "Aprendiste a pelear antes que a afeitarte.",
    caracteristicas: ["fue", "des", "con"],
    dote: "atacante_salvaje",
    habilidades: ["atletismo", "intimidacion"],
    herramienta: "Juego de dados",
    objetos: [["lanza", 1], ["arco_corto", 1]],
    otros: ["20 flechas y carcaj", "Juego de dados", "Útiles de sanador", "Ropa de viaje"],
    oro: 14,
  },
];

const buscar =
  <T extends { id: string }>(lista: T[], que: string) =>
  (id: string): T => {
    const x = lista.find((y) => y.id === id);
    if (!x) throw new Error(`${que} no reconocido: ${id}`);
    return x;
  };
export const especie = buscar(ESPECIES, "Especie");
export const trasfondo = buscar(TRASFONDOS, "Trasfondo");
