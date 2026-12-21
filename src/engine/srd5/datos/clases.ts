import type { Car, Hab } from "./base.js";
import type { CategoriaArmadura } from "./equipo.js";

// Las doce clases del SRD 5.2.1 con su subclase, de nivel 1 a 5.
// `usos` convierte un rasgo en un recurso que se gasta y se recupera.

export type IdClase = "barbaro" | "bardo" | "brujo" | "clerigo" | "druida" | "explorador" | "guerrero" | "hechicero" | "mago" | "monje" | "paladin" | "picaro";

export interface Rasgo {
  id: string;
  nivel: number;
  nombre: string;
  texto: string;
  /** Usos por nivel de clase (índice = nivel). */
  usos?: readonly number[];
  /** Con qué descanso se recupera. `corto1`: uno con el corto, todos con el largo. */
  recupera?: "corto" | "largo" | "corto1";
  /** Se puede pulsar en combate, como acción adicional o como añadido al ataque. */
  combate?: "adicional" | "accion" | "libre" | "reaccion";
}

export interface Clase {
  id: IdClase;
  nombre: string;
  descripcion: string;
  dado: number;
  salvaciones: [Car, Car];
  /** De la característica más importante a la menos: así se reparte la matriz estándar. */
  prioridad: [Car, Car, Car, Car, Car, Car];
  nHabilidades: number;
  habilidades: Hab[];
  recomendadas: Hab[];
  armaduras: CategoriaArmadura[];
  /** "simples", "todas", o simples más marciales con cierta propiedad. */
  armas: "simples" | "todas" | "ligeras" | "sutiles_ligeras";
  /** Cuántos tipos de arma domina (maestría). */
  maestrias: number;
  equipo: { nombre: string; objetos: [id: string, cantidad: number][]; otros: string[]; oro: number }[];
  conjuros?: {
    car: Car;
    tipo: "completo" | "medio" | "pacto";
    trucos: readonly number[];
    preparados: readonly number[];
    trucosRecomendados: string[];
    recomendados: string[];
  };
  rasgos: Rasgo[];
  subclase: { nombre: string; descripcion: string; rasgos: Rasgo[]; conjuros?: Record<number, string[]> };
}

const TODAS: Hab[] = ["acrobacias", "arcanos", "atletismo", "engano", "historia", "interpretacion", "intimidacion", "investigacion", "juego_de_manos", "medicina", "naturaleza", "percepcion", "perspicacia", "persuasion", "religion", "sigilo", "supervivencia", "trato_animales"];
const MEJORA: Rasgo = { id: "mejora", nivel: 4, nombre: "Mejora de característica", texto: "Subes 2 puntos una característica, o 1 punto dos de ellas (máximo 20)." };
const EXTRA: Rasgo = { id: "ataque_extra", nivel: 5, nombre: "Ataque adicional", texto: "Cuando atacas, das dos golpes en vez de uno." };
const MAESTRIA = (n: string): Rasgo => ({ id: "maestria", nivel: 1, nombre: "Maestría con armas", texto: `Aprovechas la propiedad de maestría de ${n} armas.` });
const ESTILO = (nivel: number): Rasgo => ({ id: "estilo", nivel, nombre: "Estilo de combate", texto: "Te especializas en una forma de pelear." });
const LANZA = (texto: string, nivel = 1): Rasgo => ({ id: "lanzamiento", nivel, nombre: "Lanzamiento de conjuros", texto });

const EXPLORAR = "Equipo de explorador (saco, raciones, antorchas, cuerda, yesca)";
const MAZMORRA = "Equipo de mazmorra (palanca, antorchas, cuerda, raciones)";
const SACERDOTE = "Equipo de sacerdote (manta, velas, incienso, vestiduras)";
const ERUDITO = "Equipo de erudito (libro, tinta, pluma, pergamino, lámpara)";

export const CLASES: Clase[] = [
  {
    id: "barbaro",
    nombre: "Bárbaro",
    descripcion: "Pelea con furia y aguanta lo que tumbaría a cualquiera.",
    dado: 12,
    salvaciones: ["fue", "con"],
    prioridad: ["fue", "con", "des", "sab", "car", "int"],
    nHabilidades: 2,
    habilidades: ["atletismo", "intimidacion", "naturaleza", "percepcion", "supervivencia", "trato_animales"],
    recomendadas: ["atletismo", "percepcion"],
    armaduras: ["ligera", "media", "escudo"],
    armas: "todas",
    maestrias: 2,
    equipo: [{ nombre: "Gran hacha y hachas de mano", objetos: [["gran_hacha", 1], ["hacha_mano", 4]], otros: [EXPLORAR], oro: 15 }],
    rasgos: [
      { id: "furia", nivel: 1, nombre: "Furia", texto: "Acción adicional, sin armadura pesada: resistes el daño contundente, cortante y perforante, haces 2 más de daño con Fuerza y tienes ventaja en las tiradas de Fuerza. No puedes lanzar conjuros.", usos: [0, 2, 2, 3, 3, 3], recupera: "corto1", combate: "adicional" },
      { id: "defensa_barbaro", nivel: 1, nombre: "Defensa sin armadura", texto: "Sin armadura, tu CA es 10 + Destreza + Constitución." },
      MAESTRIA("dos"),
      { id: "sentir_peligro", nivel: 2, nombre: "Sentir el peligro", texto: "Ventaja en las salvaciones de Destreza." },
      { id: "temerario", nivel: 2, nombre: "Ataque temerario", texto: "Atacas con ventaja con Fuerza este turno, pero también te atacan con ventaja.", combate: "libre" },
      { id: "conocimiento_primigenio", nivel: 3, nombre: "Conocimiento primigenio", texto: "Una habilidad más. En furia usas Fuerza en Acrobacias, Intimidación, Percepción, Sigilo y Supervivencia." },
      MEJORA,
      EXTRA,
      { id: "mov_rapido", nivel: 5, nombre: "Movimiento rápido", texto: "3 metros más de velocidad sin armadura pesada." },
    ],
    subclase: {
      nombre: "Senda del Berserker",
      descripcion: "La furia por la furia.",
      rasgos: [{ id: "frenesi", nivel: 3, nombre: "Frenesí", texto: "En furia y con ataque temerario, tu primer golpe del turno hace 2d6 más de daño." }],
    },
  },
  {
    id: "bardo",
    nombre: "Bardo",
    descripcion: "Magia hecha de palabras y música. Sabe un poco de todo.",
    dado: 8,
    salvaciones: ["des", "car"],
    prioridad: ["car", "des", "con", "int", "sab", "fue"],
    nHabilidades: 3,
    habilidades: TODAS,
    recomendadas: ["interpretacion", "persuasion", "engano"],
    armaduras: ["ligera"],
    armas: "simples",
    maestrias: 0,
    equipo: [{ nombre: "Cuero, dagas e instrumento", objetos: [["cuero", 1], ["daga", 2]], otros: ["Laúd", "Equipo de artista (disfraces, manta, velas)"], oro: 19 }],
    conjuros: {
      car: "car",
      tipo: "completo",
      trucos: [0, 2, 2, 2, 3, 3],
      preparados: [0, 4, 5, 6, 7, 9],
      trucosRecomendados: ["burla_danina", "luces_danzantes", "ilusion_menor"],
      recomendados: ["hechizar_persona", "susurros_disonantes", "palabra_curacion", "rociada_color", "ola_atronadora", "inmovilizar_persona", "invisibilidad", "sugestion", "patron_hipnotico", "miedo"],
    },
    rasgos: [
      { id: "inspiracion_bardica", nivel: 1, nombre: "Inspiración bárdica", texto: "Con unas palabras o una melodía das a otra persona un d6 que podrá sumar a una tirada fallida.", usos: [0, 3, 3, 3, 4, 4], recupera: "largo" },
      LANZA("Lanzas conjuros de bardo con Carisma."),
      { id: "pericia", nivel: 2, nombre: "Pericia", texto: "Doblas tu bonificador por competencia en dos habilidades." },
      { id: "aprendiz", nivel: 2, nombre: "Aprendiz de mucho", texto: "Sumas la mitad de tu competencia en las habilidades que no dominas." },
      MEJORA,
      { id: "fuente_inspiracion", nivel: 5, nombre: "Fuente de inspiración", texto: "Tu inspiración bárdica pasa a d8 y se recupera también con un descanso corto." },
    ],
    subclase: {
      nombre: "Colegio del Conocimiento",
      descripcion: "Coleccionista de secretos.",
      rasgos: [
        { id: "competencias_extra", nivel: 3, nombre: "Competencias adicionales", texto: "Tres habilidades más." },
        { id: "palabras_cortantes", nivel: 3, nombre: "Palabras cortantes", texto: "Gastas una inspiración para restar su dado al ataque de un enemigo que iba a darte.", combate: "reaccion" },
      ],
    },
  },
  {
    id: "brujo",
    nombre: "Brujo",
    descripcion: "Un pacto con algo que no es de este mundo.",
    dado: 8,
    salvaciones: ["sab", "car"],
    prioridad: ["car", "con", "des", "sab", "int", "fue"],
    nHabilidades: 2,
    habilidades: ["arcanos", "engano", "historia", "intimidacion", "investigacion", "naturaleza", "religion"],
    recomendadas: ["arcanos", "engano"],
    armaduras: ["ligera"],
    armas: "simples",
    maestrias: 0,
    equipo: [{ nombre: "Cuero, hoz y dagas", objetos: [["cuero", 1], ["hoz", 1], ["daga", 2]], otros: ["Orbe (canalizador arcano)", "Libro de saber oculto", ERUDITO], oro: 15 }],
    conjuros: {
      car: "car",
      tipo: "pacto",
      trucos: [0, 2, 2, 2, 3, 3],
      preparados: [0, 2, 3, 4, 5, 6],
      trucosRecomendados: ["descarga_sobrenatural", "prestidigitacion", "ilusion_menor"],
      recomendados: ["maleficio", "hechizar_persona", "represion_infernal", "invisibilidad", "paso_brumoso", "inmovilizar_persona", "miedo", "volar"],
    },
    rasgos: [
      { id: "invocaciones", nivel: 1, nombre: "Invocaciones sobrenaturales", texto: "Fragmentos de saber prohibido que te dan poderes permanentes. Una a nivel 1, tres a nivel 2 y cinco a nivel 5." },
      LANZA("Magia de pacto: pocos espacios, siempre del nivel más alto, que recuperas con un descanso corto. Usas Carisma."),
      { id: "astucia_magica", nivel: 2, nombre: "Astucia mágica", texto: "Un rito de un minuto te devuelve la mitad de tus espacios de pacto.", usos: [0, 0, 1, 1, 1, 1], recupera: "largo" },
      MEJORA,
    ],
    subclase: {
      nombre: "Patrón Infernal",
      descripcion: "Tu señor habita en los planos inferiores.",
      rasgos: [{ id: "bendicion_oscura", nivel: 3, nombre: "Bendición del Oscuro", texto: "Al derrotar a un enemigo ganas puntos de golpe temporales iguales a tu Carisma más tu nivel." }],
      conjuros: { 3: ["manos_ardientes", "orden_imperiosa", "rayo_abrasador", "sugestion"], 5: ["bola_fuego", "nube_apestosa"] },
    },
  },
  {
    id: "clerigo",
    nombre: "Clérigo",
    descripcion: "La fe le da poder para curar, proteger y castigar.",
    dado: 8,
    salvaciones: ["sab", "car"],
    prioridad: ["sab", "con", "fue", "car", "des", "int"],
    nHabilidades: 2,
    habilidades: ["historia", "medicina", "perspicacia", "persuasion", "religion"],
    recomendadas: ["medicina", "persuasion"],
    armaduras: ["ligera", "media", "escudo"],
    armas: "simples",
    maestrias: 0,
    equipo: [{ nombre: "Camisa de malla, escudo y maza", objetos: [["camisa_malla", 1], ["escudo", 1], ["maza", 1]], otros: ["Símbolo sagrado", SACERDOTE], oro: 7 }],
    conjuros: {
      car: "sab",
      tipo: "completo",
      trucos: [0, 3, 3, 3, 4, 4],
      preparados: [0, 4, 5, 6, 7, 9],
      trucosRecomendados: ["llama_sagrada", "orientacion", "taumaturgia", "luz"],
      recomendados: ["bendecir", "curar_heridas", "saeta_guia", "escudo_fe", "palabra_curacion", "arma_espiritual", "auxilio", "inmovilizar_persona", "espiritus_guardianes", "disipar_magia"],
    },
    rasgos: [
      LANZA("Lanzas conjuros de clérigo con Sabiduría."),
      { id: "orden_divina", nivel: 1, nombre: "Orden divina", texto: "Protector: armas marciales y armadura pesada. Taumaturgo: un truco más y suma tu Sabiduría a Conocimiento arcano y Religión." },
      { id: "canalizar", nivel: 2, nombre: "Canalizar divinidad", texto: "Chispa divina: curas o dañas 1d8 + Sabiduría. Expulsar muertos vivientes: huyen de ti si fallan su salvación.", usos: [0, 0, 2, 2, 2, 2], recupera: "corto1", combate: "accion" },
      MEJORA,
      { id: "abrasar_muertos", nivel: 5, nombre: "Abrasar muertos vivientes", texto: "Al expulsarlos, además sufren tantos d8 de daño radiante como tu Sabiduría." },
    ],
    subclase: {
      nombre: "Dominio de la Vida",
      descripcion: "La luz que mantiene en pie a los demás.",
      rasgos: [
        { id: "discipulo_vida", nivel: 3, nombre: "Discípulo de la vida", texto: "Tus conjuros de curación curan 2 + el nivel del espacio de más." },
        { id: "preservar_vida", nivel: 3, nombre: "Preservar la vida", texto: "Con canalizar divinidad repartes 5 puntos de golpe por nivel entre los malheridos, sin pasar de la mitad de su máximo." },
      ],
      conjuros: { 3: ["auxilio", "bendecir", "curar_heridas", "restablecimiento_menor"], 5: ["palabra_curacion_masas", "revivir"] },
    },
  },
  {
    id: "druida",
    nombre: "Druida",
    descripcion: "Habla por lo salvaje y puede tomar su forma.",
    dado: 8,
    salvaciones: ["int", "sab"],
    prioridad: ["sab", "con", "des", "int", "car", "fue"],
    nHabilidades: 2,
    habilidades: ["arcanos", "medicina", "naturaleza", "percepcion", "perspicacia", "religion", "supervivencia", "trato_animales"],
    recomendadas: ["naturaleza", "percepcion"],
    armaduras: ["ligera", "escudo"],
    armas: "simples",
    maestrias: 0,
    equipo: [{ nombre: "Cuero, escudo, bastón y hoz", objetos: [["cuero", 1], ["escudo", 1], ["baston", 1], ["hoz", 1]], otros: ["Útiles de herborista", EXPLORAR], oro: 9 }],
    conjuros: {
      car: "sab",
      tipo: "completo",
      trucos: [0, 2, 2, 2, 3, 3],
      preparados: [0, 4, 5, 6, 7, 9],
      trucosRecomendados: ["producir_llama", "arte_druidico", "orientacion"],
      recomendados: ["amistad_animales", "curar_heridas", "fuego_feerico", "ola_atronadora", "enredar", "rayo_lunar", "piel_corteza", "pasar_sin_rastro", "llamar_relampago", "disipar_magia"],
    },
    rasgos: [
      LANZA("Lanzas conjuros de druida con Sabiduría."),
      { id: "druidico", nivel: 1, nombre: "Druídico", texto: "Conoces la lengua secreta de los druidas y siempre tienes preparado Hablar con los animales." },
      { id: "orden_primigenia", nivel: 1, nombre: "Orden primigenia", texto: "Mago: un truco más y suma tu Sabiduría a Conocimiento arcano y Naturaleza. Guardián: armas marciales y armadura media." },
      { id: "forma_salvaje", nivel: 2, nombre: "Forma salvaje", texto: "Te conviertes en una bestia que conoces: usas su CA y sus ataques y ganas puntos de golpe temporales iguales a tu nivel. No puedes lanzar conjuros mientras dure.", usos: [0, 0, 2, 2, 2, 2], recupera: "corto1", combate: "adicional" },
      { id: "companero_salvaje", nivel: 2, nombre: "Compañero salvaje", texto: "Puedes gastar un uso de forma salvaje para llamar a un espíritu animal que te ayude." },
      MEJORA,
      { id: "resurgir_salvaje", nivel: 5, nombre: "Resurgir salvaje", texto: "Sin usos de forma salvaje, puedes ganar uno gastando un espacio de conjuro." },
    ],
    subclase: {
      nombre: "Círculo de la Tierra",
      descripcion: "Guardián de un paisaje y de su memoria.",
      rasgos: [{ id: "ayuda_tierra", nivel: 3, nombre: "Ayuda de la tierra", texto: "Gastas una forma salvaje: 2d6 de daño necrótico a los enemigos cercanos y 2d6 de curación para ti.", combate: "accion" }],
      conjuros: { 3: ["contorno_borroso", "manos_ardientes", "descarga_fuego"], 5: ["bola_fuego"] },
    },
  },
  {
    id: "explorador",
    nombre: "Explorador",
    descripcion: "Rastreador y cazador en los límites del mundo conocido.",
    dado: 10,
    salvaciones: ["fue", "des"],
    prioridad: ["des", "sab", "con", "fue", "int", "car"],
    nHabilidades: 3,
    habilidades: ["atletismo", "investigacion", "naturaleza", "percepcion", "perspicacia", "sigilo", "supervivencia", "trato_animales"],
    recomendadas: ["percepcion", "sigilo", "supervivencia"],
    armaduras: ["ligera", "media", "escudo"],
    armas: "todas",
    maestrias: 2,
    equipo: [{ nombre: "Cuero tachonado, dos espadas y arco largo", objetos: [["cuero_tachonado", 1], ["arco_largo", 1], ["espada_corta", 1], ["cimitarra", 1]], otros: ["20 flechas y carcaj", "Ramita de muérdago (canalizador)", EXPLORAR], oro: 7 }],
    conjuros: {
      car: "sab",
      tipo: "medio",
      trucos: [0, 0, 0, 0, 0, 0],
      preparados: [0, 2, 3, 4, 5, 6],
      trucosRecomendados: [],
      recomendados: ["curar_heridas", "golpe_apresador", "enredar", "zancada_larga", "pasar_sin_rastro", "arma_magica"],
    },
    rasgos: [
      LANZA("Lanzas conjuros de explorador con Sabiduría."),
      { id: "enemigo_predilecto", nivel: 1, nombre: "Enemigo predilecto", texto: "Siempre tienes preparada Marca del cazador y puedes lanzarla sin gastar espacio unas cuantas veces.", usos: [0, 2, 2, 2, 2, 3], recupera: "largo" },
      MAESTRIA("dos"),
      { id: "explorador_habil", nivel: 2, nombre: "Explorador hábil", texto: "Doblas tu competencia en una habilidad y aprendes dos idiomas." },
      ESTILO(2),
      MEJORA,
      EXTRA,
    ],
    subclase: {
      nombre: "Cazador",
      descripcion: "Especialista en acabar con lo que otros temen.",
      rasgos: [
        { id: "saber_cazador", nivel: 3, nombre: "Saber del cazador", texto: "Conoces las resistencias y debilidades de tu presa marcada." },
        { id: "matacolosos", nivel: 3, nombre: "Presa del cazador: Matacolosos", texto: "Una vez por turno haces 1d8 más de daño a un enemigo ya herido." },
      ],
    },
  },
  {
    id: "guerrero",
    nombre: "Guerrero",
    descripcion: "Domina cualquier arma y cualquier armadura.",
    dado: 10,
    salvaciones: ["fue", "con"],
    prioridad: ["fue", "con", "des", "sab", "car", "int"],
    nHabilidades: 2,
    habilidades: ["acrobacias", "atletismo", "historia", "intimidacion", "percepcion", "perspicacia", "persuasion", "supervivencia", "trato_animales"],
    recomendadas: ["atletismo", "percepcion"],
    armaduras: ["ligera", "media", "pesada", "escudo"],
    armas: "todas",
    maestrias: 3,
    equipo: [
      { nombre: "Cota de malla, espadón y mayal", objetos: [["cota_malla", 1], ["espadon", 1], ["mayal", 1], ["jabalina", 8]], otros: [MAZMORRA], oro: 4 },
      { nombre: "Cuero tachonado, espadas y arco largo", objetos: [["cuero_tachonado", 1], ["arco_largo", 1], ["cimitarra", 1], ["espada_corta", 1]], otros: ["20 flechas y carcaj", MAZMORRA], oro: 11 },
    ],
    rasgos: [
      ESTILO(1),
      { id: "tomar_aliento", nivel: 1, nombre: "Tomar aliento", texto: "Acción adicional: recuperas 1d10 + tu nivel de puntos de golpe.", usos: [0, 2, 2, 2, 3, 3], recupera: "corto1", combate: "adicional" },
      MAESTRIA("tres"),
      { id: "oleada", nivel: 2, nombre: "Oleada de acción", texto: "Una vez entre descansos, haces una acción más en tu turno.", usos: [0, 0, 1, 1, 1, 1], recupera: "corto", combate: "libre" },
      { id: "mente_tactica", nivel: 2, nombre: "Mente táctica", texto: "Si fallas una prueba, gastas un uso de Tomar aliento y sumas 1d10; si aun así fallas, no se gasta." },
      MEJORA,
      EXTRA,
    ],
    subclase: {
      nombre: "Campeón",
      descripcion: "Perfección física, sin adornos.",
      rasgos: [
        { id: "critico_mejorado", nivel: 3, nombre: "Crítico mejorado", texto: "Tus ataques son críticos con 19 o 20." },
        { id: "atleta", nivel: 3, nombre: "Atleta excepcional", texto: "Ventaja en iniciativa y en Atletismo." },
      ],
    },
  },
  {
    id: "hechicero",
    nombre: "Hechicero",
    descripcion: "La magia le corre por las venas, lo quiera o no.",
    dado: 6,
    salvaciones: ["con", "car"],
    prioridad: ["car", "con", "des", "sab", "int", "fue"],
    nHabilidades: 2,
    habilidades: ["arcanos", "engano", "intimidacion", "perspicacia", "persuasion", "religion"],
    recomendadas: ["arcanos", "persuasion"],
    armaduras: [],
    armas: "simples",
    maestrias: 0,
    equipo: [{ nombre: "Lanza, dagas y cristal", objetos: [["lanza", 1], ["daga", 2]], otros: ["Cristal (canalizador arcano)", MAZMORRA], oro: 28 }],
    conjuros: {
      car: "car",
      tipo: "completo",
      trucos: [0, 4, 4, 4, 5, 5],
      preparados: [0, 2, 4, 6, 7, 9],
      trucosRecomendados: ["estallido_hechicero", "agarre_electrizante", "luz", "prestidigitacion", "rayo_escarcha"],
      recomendados: ["armadura_mago", "manos_ardientes", "proyectil_magico", "escudo", "rayo_abrasador", "paso_brumoso", "imagen_multiple", "bola_fuego", "acelerar"],
    },
    rasgos: [
      LANZA("Lanzas conjuros de hechicero con Carisma."),
      { id: "hechiceria_innata", nivel: 1, nombre: "Hechicería innata", texto: "Acción adicional: durante el combate tus conjuros atacan con ventaja y su CD sube 1.", usos: [0, 2, 2, 2, 2, 2], recupera: "largo", combate: "adicional" },
      { id: "puntos_hechiceria", nivel: 2, nombre: "Fuente de magia", texto: "Puntos de hechicería para alterar tus conjuros.", usos: [0, 0, 2, 3, 4, 5], recupera: "largo" },
      { id: "potenciar", nivel: 2, nombre: "Metamagia: conjuro potenciado", texto: "Gastas 1 punto y repites los dados de daño más bajos de tu conjuro.", combate: "libre" },
      { id: "intensificar", nivel: 2, nombre: "Metamagia: conjuro intensificado", texto: "Gastas 2 puntos y tu objetivo tiene desventaja en la salvación.", combate: "libre" },
      MEJORA,
      { id: "restablecer_hechiceria", nivel: 5, nombre: "Restablecimiento de hechicería", texto: "Una vez al día, un descanso corto te devuelve 2 puntos de hechicería.", usos: [0, 0, 0, 0, 0, 1], recupera: "largo" },
    ],
    subclase: {
      nombre: "Hechicería Dracónica",
      descripcion: "Sangre de dragón.",
      rasgos: [{ id: "resistencia_draconica", nivel: 3, nombre: "Resistencia dracónica", texto: "3 puntos de golpe más, y 1 por cada nivel. Sin armadura, tu CA es 10 + Destreza + Carisma." }],
      conjuros: { 3: ["alterar_aspecto", "orbe_cromatico", "orden_imperiosa"], 5: ["miedo", "volar"] },
    },
  },
  {
    id: "mago",
    nombre: "Mago",
    descripcion: "Años de estudio, un grimorio y un conjuro para cada problema.",
    dado: 6,
    salvaciones: ["int", "sab"],
    prioridad: ["int", "con", "des", "sab", "car", "fue"],
    nHabilidades: 2,
    habilidades: ["arcanos", "historia", "investigacion", "medicina", "naturaleza", "perspicacia", "religion"],
    recomendadas: ["investigacion", "arcanos"],
    armaduras: [],
    armas: "simples",
    maestrias: 0,
    equipo: [{ nombre: "Bastón, dagas y grimorio", objetos: [["baston", 1], ["daga", 2]], otros: ["Grimorio", "Túnica", ERUDITO], oro: 5 }],
    conjuros: {
      car: "int",
      tipo: "completo",
      trucos: [0, 3, 3, 3, 4, 4],
      preparados: [0, 4, 5, 6, 7, 9],
      trucosRecomendados: ["descarga_fuego", "luz", "mano_mago", "rayo_escarcha"],
      recomendados: ["armadura_mago", "proyectil_magico", "dormir", "escudo", "detectar_magia", "rayo_abrasador", "paso_brumoso", "telarana", "bola_fuego", "contrahechizo"],
    },
    rasgos: [
      LANZA("Lanzas conjuros de mago con Inteligencia."),
      { id: "ritualista", nivel: 1, nombre: "Adepto en rituales", texto: "Lanzas como ritual los conjuros marcados así, sin gastar espacio." },
      { id: "recuperacion_arcana", nivel: 1, nombre: "Recuperación arcana", texto: "Una vez al día, un descanso corto te devuelve espacios por un total de la mitad de tu nivel.", usos: [0, 1, 1, 1, 1, 1], recupera: "largo" },
      { id: "academico", nivel: 2, nombre: "Académico", texto: "Doblas tu competencia en una habilidad de estudio." },
      MEJORA,
      { id: "memorizar", nivel: 5, nombre: "Memorizar conjuro", texto: "Tras un descanso corto puedes cambiar un conjuro preparado." },
    ],
    subclase: {
      nombre: "Evocador",
      descripcion: "Fuego, rayo y trueno al servicio de una idea.",
      rasgos: [{ id: "truco_potente", nivel: 3, nombre: "Truco potente", texto: "Tus trucos de daño hacen la mitad aunque fallen." }],
    },
  },
  {
    id: "monje",
    nombre: "Monje",
    descripcion: "Convierte su cuerpo en arma y su calma en escudo.",
    dado: 8,
    salvaciones: ["fue", "des"],
    prioridad: ["des", "sab", "con", "fue", "int", "car"],
    nHabilidades: 2,
    habilidades: ["acrobacias", "atletismo", "historia", "perspicacia", "religion", "sigilo"],
    recomendadas: ["acrobacias", "sigilo"],
    armaduras: [],
    armas: "ligeras",
    maestrias: 0,
    equipo: [{ nombre: "Lanza y dagas", objetos: [["lanza", 1], ["daga", 5]], otros: ["Útiles de artesano", EXPLORAR], oro: 11 }],
    rasgos: [
      { id: "artes_marciales", nivel: 1, nombre: "Artes marciales", texto: "Atacas con Destreza y das un golpe sin armas más como acción adicional. Tus golpes hacen 1d6 (1d8 a nivel 5)." },
      { id: "defensa_monje", nivel: 1, nombre: "Defensa sin armadura", texto: "Sin armadura ni escudo, tu CA es 10 + Destreza + Sabiduría." },
      { id: "concentracion", nivel: 2, nombre: "Concentración del monje", texto: "Puntos de concentración para tus técnicas. Se recuperan con cualquier descanso.", usos: [0, 0, 2, 3, 4, 5], recupera: "corto" },
      { id: "rafaga", nivel: 2, nombre: "Ráfaga de golpes", texto: "1 punto: dos golpes sin armas como acción adicional.", combate: "adicional" },
      { id: "defensa_paciente", nivel: 2, nombre: "Defensa paciente", texto: "1 punto: esquivas como acción adicional.", combate: "adicional" },
      { id: "movimiento_monje", nivel: 2, nombre: "Movimiento sin armadura", texto: "3 metros más de velocidad." },
      { id: "metabolismo", nivel: 2, nombre: "Metabolismo asombroso", texto: "Una vez al día, al empezar un combate recuperas todos tus puntos de concentración y algo de vida.", usos: [0, 0, 1, 1, 1, 1], recupera: "largo" },
      { id: "desviar", nivel: 3, nombre: "Desviar ataques", texto: "Reacción: reduces el daño de un golpe en 1d10 + Destreza + nivel.", combate: "reaccion" },
      MEJORA,
      { id: "caida_lenta", nivel: 4, nombre: "Caída lenta", texto: "Reduces el daño por caída en cinco veces tu nivel." },
      EXTRA,
      { id: "golpe_aturdidor", nivel: 5, nombre: "Golpe aturdidor", texto: "1 punto: el enemigo al que das debe superar una salvación de Constitución o queda aturdido.", combate: "libre" },
    ],
    subclase: {
      nombre: "Guerrero de la Mano Abierta",
      descripcion: "Maestro del combate sin armas.",
      rasgos: [{ id: "mano_abierta", nivel: 3, nombre: "Técnica de la mano abierta", texto: "Los golpes de tu ráfaga pueden derribar al enemigo si falla una salvación de Destreza." }],
    },
  },
  {
    id: "paladin",
    nombre: "Paladín",
    descripcion: "Un juramento, una espada y la luz que la acompaña.",
    dado: 10,
    salvaciones: ["sab", "car"],
    prioridad: ["fue", "car", "con", "sab", "des", "int"],
    nHabilidades: 2,
    habilidades: ["atletismo", "intimidacion", "medicina", "perspicacia", "persuasion", "religion"],
    recomendadas: ["atletismo", "persuasion"],
    armaduras: ["ligera", "media", "pesada", "escudo"],
    armas: "todas",
    maestrias: 2,
    equipo: [{ nombre: "Cota de malla, escudo y espada larga", objetos: [["cota_malla", 1], ["escudo", 1], ["espada_larga", 1], ["jabalina", 6]], otros: ["Símbolo sagrado", SACERDOTE], oro: 9 }],
    conjuros: {
      car: "car",
      tipo: "medio",
      trucos: [0, 0, 0, 0, 0, 0],
      preparados: [0, 2, 3, 4, 5, 6],
      trucosRecomendados: [],
      recomendados: ["heroismo", "castigo_abrasador", "escudo_fe", "bendecir", "auxilio", "arma_magica"],
    },
    rasgos: [
      { id: "imponer_manos", nivel: 1, nombre: "Imponer las manos", texto: "Una reserva de curación de 5 puntos por nivel. Acción adicional.", usos: [0, 5, 10, 15, 20, 25], recupera: "largo", combate: "adicional" },
      LANZA("Lanzas conjuros de paladín con Carisma."),
      MAESTRIA("dos"),
      ESTILO(2),
      { id: "castigo_paladin", nivel: 2, nombre: "Castigo del paladín", texto: "Siempre tienes preparado Castigo divino, y una vez al día lo lanzas sin gastar espacio.", usos: [0, 0, 1, 1, 1, 1], recupera: "largo" },
      { id: "canalizar_paladin", nivel: 3, nombre: "Canalizar divinidad", texto: "Sentido divino: percibes celestiales, infernales y muertos vivientes. Arma sagrada: sumas tu Carisma al ataque durante el combate.", usos: [0, 0, 0, 2, 2, 2], recupera: "corto1", combate: "libre" },
      MEJORA,
      EXTRA,
      { id: "corcel_fiel", nivel: 5, nombre: "Corcel fiel", texto: "Un corcel de otro mundo acude a tu llamada una vez al día." },
    ],
    subclase: {
      nombre: "Juramento de Entrega",
      descripcion: "Honestidad, valor, compasión, honor y deber.",
      rasgos: [],
      conjuros: { 3: ["proteccion_bien_mal", "escudo_fe"], 5: ["auxilio", "zona_verdad"] },
    },
  },
  {
    id: "picaro",
    nombre: "Pícaro",
    descripcion: "Maña, sigilo y un golpe en el momento justo.",
    dado: 8,
    salvaciones: ["des", "int"],
    prioridad: ["des", "con", "int", "car", "sab", "fue"],
    nHabilidades: 4,
    habilidades: ["acrobacias", "atletismo", "engano", "intimidacion", "investigacion", "juego_de_manos", "percepcion", "perspicacia", "persuasion", "sigilo"],
    recomendadas: ["sigilo", "juego_de_manos", "percepcion", "engano"],
    armaduras: ["ligera"],
    armas: "sutiles_ligeras",
    maestrias: 2,
    equipo: [{ nombre: "Cuero, espada corta, dagas y arco corto", objetos: [["cuero", 1], ["espada_corta", 1], ["arco_corto", 1], ["daga", 2]], otros: ["Herramientas de ladrón", "20 flechas y carcaj", "Equipo de ladrón (cuerda, palanca, velas, bolas de acero)"], oro: 8 }],
    rasgos: [
      { id: "pericia", nivel: 1, nombre: "Pericia", texto: "Doblas tu bonificador por competencia en dos habilidades." },
      { id: "ataque_furtivo", nivel: 1, nombre: "Ataque furtivo", texto: "Una vez por turno, si atacas con ventaja con un arma sutil o a distancia, haces daño extra: 1d6, 2d6 a nivel 3 y 3d6 a nivel 5." },
      { id: "jerga", nivel: 1, nombre: "Jerga de ladrones", texto: "Mensajes ocultos en conversaciones y marcas que solo entienden los tuyos." },
      MAESTRIA("dos"),
      { id: "accion_astuta", nivel: 2, nombre: "Acción astuta", texto: "Te escondes, corres o te destrabas como acción adicional. Si te escondes bien, atacas con ventaja.", combate: "adicional" },
      { id: "punteria", nivel: 3, nombre: "Puntería firme", texto: "Acción adicional: te quedas quieto y tu próximo ataque tiene ventaja.", combate: "adicional" },
      MEJORA,
      { id: "golpe_astuto", nivel: 5, nombre: "Golpe astuto", texto: "Cambias 1d6 de ataque furtivo por derribar a tu enemigo.", combate: "libre" },
      { id: "esquiva_asombrosa", nivel: 5, nombre: "Esquiva asombrosa", texto: "Reacción: reduces a la mitad el daño de un golpe.", combate: "reaccion" },
    ],
    subclase: {
      nombre: "Ladrón",
      descripcion: "Dedos rápidos y pies ligeros.",
      rasgos: [
        { id: "manos_rapidas", nivel: 3, nombre: "Manos rápidas", texto: "Abres cerraduras, robas o usas objetos como acción adicional." },
        { id: "trabajo_alturas", nivel: 3, nombre: "Trabajo en las alturas", texto: "Trepas tan rápido como andas y saltas con Destreza." },
      ],
    },
  },
];

const CLASE = new Map(CLASES.map((c) => [c.id, c]));
export const clase = (id: string): Clase => {
  const c = CLASE.get(id as IdClase);
  if (!c) throw new Error(`Clase desconocida: ${id}`);
  return c;
};

/** Elecciones de rasgos. La primera de cada lista es la recomendada. */
export const ESTILOS = [
  { id: "defensa", nombre: "Defensa", texto: "+1 a la CA si llevas armadura." },
  { id: "arqueria", nombre: "Tiro con arco", texto: "+2 a los ataques con armas a distancia." },
  { id: "dos_manos", nombre: "Combate con armas a dos manos", texto: "Los 1 y 2 en los dados de daño cuentan como 3." },
  { id: "dos_armas", nombre: "Combate con dos armas", texto: "Sumas tu modificador al daño de la segunda arma." },
] as const;

export const ORDENES: Partial<Record<IdClase, { id: string; nombre: string; texto: string }[]>> = {
  clerigo: [
    { id: "protector", nombre: "Protector", texto: "Armas marciales y armadura pesada." },
    { id: "taumaturgo", nombre: "Taumaturgo", texto: "Un truco más y tu Sabiduría a Conocimiento arcano y Religión." },
  ],
  druida: [
    { id: "mago", nombre: "Mago", texto: "Un truco más y tu Sabiduría a Conocimiento arcano y Naturaleza." },
    { id: "guardian", nombre: "Guardián", texto: "Armas marciales y armadura media." },
  ],
};

export const INVOCACIONES = [
  { id: "armadura_sombras", nivel: 1, nombre: "Armadura de sombras", texto: "Lanzas Armadura de mago sobre ti sin gastar espacio." },
  { id: "mente_sobrenatural", nivel: 1, nombre: "Mente sobrenatural", texto: "Ventaja para mantener la concentración." },
  { id: "descarga_agonizante", nivel: 2, nombre: "Descarga agonizante", texto: "Sumas tu Carisma al daño de Descarga sobrenatural." },
  { id: "vigor_infernal", nivel: 2, nombre: "Vigor infernal", texto: "Lanzas Falsa vida sobre ti sin gastar espacio, y siempre con el máximo." },
  { id: "vision_diablo", nivel: 2, nombre: "Visión del diablo", texto: "Ves en la oscuridad, incluso en la mágica." },
  { id: "mascara", nivel: 2, nombre: "Máscara de las mil caras", texto: "Lanzas Disfrazarse sin gastar espacio." },
  { id: "visiones", nivel: 2, nombre: "Visiones brumosas", texto: "Lanzas Imagen silenciosa sin gastar espacio." },
] as const;
export const N_INVOCACIONES = [0, 1, 3, 3, 3, 5] as const;
