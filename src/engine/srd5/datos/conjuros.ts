import type { Car, IdCondicion, TipoDano } from "./base.js";
import type { IdClase } from "./clases.js";

// Selección de conjuros del SRD 5.2.1, de trucos a nivel 3. Los textos son
// resúmenes propios; `mec` es lo que resuelve el código. Los que no llevan `mec`
// son de utilidad: gastan su espacio y el director cuenta lo que consiguen.

export type Tiempo = "accion" | "adicional" | "reaccion" | "largo";

export type Mecanica =
  /** Tirada de ataque de conjuro. `rayos`: ataques separados. */
  | { t: "ataque"; dano: string; tipo: TipoDano; cuerpo?: boolean; rayos?: number; porNivel?: string; rayosPorNivel?: number; siguienteConVentaja?: boolean; condicion?: IdCondicion }
  /** El objetivo hace una salvación. */
  | { t: "salvacion"; car: Car; dano?: string; tipo?: TipoDano; mitad?: boolean; area?: boolean; porNivel?: string; condicion?: IdCondicion; repite?: boolean; pierdeTurno?: boolean; soloHumanoides?: boolean; marca?: "perdicion" | "estorbado" | "delatado" }
  /** Daño que no falla. */
  | { t: "dardos"; n: number; dado: string; tipo: TipoDano }
  | { t: "cura"; dados: string; porNivel: string }
  | { t: "temporales"; dados: string; porNivel: number }
  /** Efecto que dura, sobre el personaje o su objetivo. */
  | { t: "efecto"; efecto: IdEfecto; dura: "combate" | "larga" };

export const EFECTOS = {
  bendecido: "Suma 1d4 a tus ataques y salvaciones.",
  escudo_fe: "+2 a la clase de armadura.",
  armadura_mago: "Sin armadura, tu CA es 13 + Destreza.",
  piel_corteza: "Tu CA no baja de 17.",
  marca: "+1d6 de daño de fuerza al objetivo marcado cada vez que le das.",
  maleficio: "+1d6 de daño necrótico al objetivo cada vez que le das.",
  favor_divino: "+1d4 de daño radiante en tus ataques con arma.",
  heroismo: "No puedes asustarte y ganas puntos de golpe temporales cada turno.",
  borroso: "Te atacan con desventaja.",
  imagenes: "Tres copias tuyas confunden a quien te ataca.",
  invisible: "No se te ve: atacas con ventaja y te atacan con desventaja, hasta que atacas o lanzas un conjuro.",
  arma_magica: "+1 al ataque y al daño con tu arma.",
  arma_espiritual: "Un arma de luz ataca por ti cada turno.",
  espiritus: "Los enemigos cercanos sufren daño cada turno.",
  luna: "Un rayo de luna daña cada turno a un enemigo.",
  esfera: "Una esfera de fuego daña cada turno a un enemigo.",
  acelerado: "+2 a la CA, ventaja en salvaciones de Destreza y un ataque más por turno.",
  auxilio: "+5 puntos de golpe máximos.",
  sin_rastro: "+10 a tus pruebas de Sigilo.",
  mejora: "Ventaja en las pruebas de la característica elegida.",
  orientacion: "Suma 1d4 a tu próxima prueba de habilidad.",
  shillelagh: "Tu bastón o garrote pega con tu característica mágica y hace 1d8.",
  proteccion: "Muertos vivientes, infernales, feéricos y seres de otros planos te atacan con desventaja.",
  vuelo: "Vuelas.",
  castigo: "Tu próximo impacto hace daño extra.",
} as const;
export type IdEfecto = keyof typeof EFECTOS;

export interface Conjuro {
  id: string;
  nombre: string;
  nivel: 0 | 1 | 2 | 3;
  escuela: string;
  clases: IdClase[];
  tiempo: Tiempo;
  alcance: string;
  conc: boolean;
  ritual: boolean;
  texto: string;
  mec?: Mecanica;
}

const LETRA: Record<string, IdClase> = { B: "bardo", C: "clerigo", D: "druida", P: "paladin", E: "explorador", H: "hechicero", W: "brujo", M: "mago" };
const ESCUELA: Record<string, string> = { ab: "abjuración", ad: "adivinación", co: "conjuración", en: "encantamiento", ev: "evocación", il: "ilusionismo", ni: "nigromancia", tr: "transmutación" };

/** clases: una letra por clase. marcas: c = concentración, r = ritual. */
const c = (id: string, nombre: string, nivel: Conjuro["nivel"], escuela: string, clases: string, tiempo: Tiempo, alcance: string, marcas: string, texto: string, mec?: Mecanica): Conjuro => ({
  id,
  nombre,
  nivel,
  escuela: ESCUELA[escuela]!,
  clases: [...clases].map((l) => LETRA[l]!),
  tiempo,
  alcance,
  conc: marcas.includes("c"),
  ritual: marcas.includes("r"),
  texto,
  ...(mec ? { mec } : {}),
});

export const CONJUROS: Conjuro[] = [
  // ---------- Trucos ----------
  c("salpicadura_acido", "Salpicadura de ácido", 0, "ev", "HM", "accion", "18 m", "", "Una burbuja de ácido estalla sobre tus enemigos.", { t: "salvacion", car: "des", dano: "1d6", tipo: "acido", area: true }),
  c("toque_helado", "Toque helado", 0, "ni", "HWM", "accion", "toque", "", "Tu mano se cubre del frío de la tumba. La víctima no puede curarse hasta tu siguiente turno.", { t: "ataque", dano: "1d10", tipo: "necrotico", cuerpo: true }),
  c("luces_danzantes", "Luces danzantes", 0, "il", "BHM", "accion", "36 m", "c", "Hasta cuatro luces del tamaño de una antorcha que mueves a voluntad."),
  c("arte_druidico", "Arte druídico", 0, "tr", "D", "accion", "9 m", "", "Predices el tiempo, abres una flor, enciendes una vela o imitas un olor o sonido natural."),
  c("descarga_sobrenatural", "Descarga sobrenatural", 0, "ev", "W", "accion", "36 m", "", "Un rayo de energía crepitante. A nivel 5 son dos rayos.", { t: "ataque", dano: "1d10", tipo: "fuerza", rayos: 1 }),
  c("elementalismo", "Elementalismo", 0, "tr", "DHM", "accion", "9 m", "", "Mueves un poco de aire, tierra, fuego o agua, o le das una forma sencilla."),
  c("descarga_fuego", "Descarga de fuego", 0, "ev", "HM", "accion", "36 m", "", "Una mota de fuego que prende lo que arde.", { t: "ataque", dano: "1d10", tipo: "fuego" }),
  c("orientacion", "Orientación divina", 0, "ad", "CD", "accion", "toque", "c", "Suma 1d4 a una prueba de habilidad.", { t: "efecto", efecto: "orientacion", dura: "larga" }),
  c("luz", "Luz", 0, "ev", "BCHM", "accion", "toque", "", "Un objeto brilla como una antorcha durante una hora."),
  c("mano_mago", "Mano de mago", 0, "co", "BHWM", "accion", "9 m", "", "Una mano espectral manipula objetos ligeros a distancia."),
  c("reparar", "Reparar", 0, "tr", "BCDHM", "largo", "toque", "", "Arreglas una rotura o un desgarro en un objeto."),
  c("mensaje", "Mensaje", 0, "tr", "BDHM", "accion", "36 m", "", "Susurras a alguien que solo él oye, y puede responderte."),
  c("ilusion_menor", "Ilusión menor", 0, "il", "BHWM", "accion", "9 m", "", "Creas un sonido o la imagen quieta de un objeto."),
  c("rociada_venenosa", "Rociada venenosa", 0, "ni", "DHWM", "accion", "9 m", "", "Rocías a alguien con una bruma tóxica.", { t: "ataque", dano: "1d12", tipo: "veneno" }),
  c("prestidigitacion", "Prestidigitación", 0, "tr", "BHWM", "accion", "3 m", "", "Pequeños trucos: limpiar, ensuciar, encender una vela, dar sabor, hacer aparecer una baratija."),
  c("producir_llama", "Producir llama", 0, "co", "D", "accion", "18 m", "", "Una llama en tu palma que alumbra y que puedes lanzar.", { t: "ataque", dano: "1d8", tipo: "fuego" }),
  c("rayo_escarcha", "Rayo de escarcha", 0, "ev", "HM", "accion", "18 m", "", "Un haz de frío que además frena a la víctima.", { t: "ataque", dano: "1d8", tipo: "frio" }),
  c("llama_sagrada", "Llama sagrada", 0, "ev", "C", "accion", "18 m", "", "Un resplandor cae sobre el enemigo; no le sirve cubrirse.", { t: "salvacion", car: "des", dano: "1d8", tipo: "radiante" }),
  c("shillelagh", "Shillelagh", 0, "tr", "D", "adicional", "personal", "", "Tu bastón o garrote se imbuye de la fuerza de la naturaleza.", { t: "efecto", efecto: "shillelagh", dura: "combate" }),
  c("agarre_electrizante", "Agarre electrizante", 0, "ev", "HM", "accion", "toque", "", "Una descarga salta de tu mano y corta las reacciones del enemigo.", { t: "ataque", dano: "1d8", tipo: "electrico", cuerpo: true }),
  c("estallido_hechicero", "Estallido hechicero", 0, "ev", "H", "accion", "36 m", "", "Lanzas energía bruta del elemento que quieras.", { t: "ataque", dano: "1d8", tipo: "fuego" }),
  c("estabilizar", "Estabilizar", 0, "ni", "CD", "accion", "4,5 m", "", "Alguien a 0 puntos de golpe deja de estar en peligro de muerte."),
  c("jiron_estelar", "Jirón estelar", 0, "ev", "BD", "accion", "18 m", "", "Una mota de luz que además delata a la víctima.", { t: "ataque", dano: "1d8", tipo: "radiante" }),
  c("taumaturgia", "Taumaturgia", 0, "tr", "C", "accion", "9 m", "", "Un prodigio menor: voz atronadora, llamas que tiemblan, puertas que se abren de golpe."),
  c("burla_danina", "Burla dañina", 0, "en", "B", "accion", "18 m", "", "Un insulto cargado de magia: daña y estorba el siguiente ataque de la víctima.", { t: "salvacion", car: "sab", dano: "1d6", tipo: "psiquico", marca: "estorbado" }),

  // ---------- Nivel 1 ----------
  c("alarma", "Alarma", 1, "ab", "EM", "largo", "9 m", "r", "Un lugar te avisa si alguien entra durante 8 horas."),
  c("amistad_animales", "Amistad con los animales", 1, "en", "BDE", "accion", "9 m", "", "Una bestia te toma cariño durante un día si falla su salvación."),
  c("perdicion", "Perdición", 1, "en", "BCW", "accion", "9 m", "c", "Tus enemigos restan 1d4 a sus ataques y salvaciones.", { t: "salvacion", car: "car", area: true, marca: "perdicion" }),
  c("bendecir", "Bendecir", 1, "en", "CP", "accion", "9 m", "c", "Suma 1d4 a tus ataques y salvaciones.", { t: "efecto", efecto: "bendecido", dura: "combate" }),
  c("manos_ardientes", "Manos ardientes", 1, "ev", "HM", "accion", "cono de 4,5 m", "", "Una lámina de llamas brota de tus dedos.", { t: "salvacion", car: "des", dano: "3d6", tipo: "fuego", mitad: true, area: true, porNivel: "1d6" }),
  c("hechizar_persona", "Hechizar persona", 1, "en", "BDHWM", "accion", "9 m", "", "Una persona te ve como a un buen amigo durante una hora. Al acabar, lo sabe."),
  c("orbe_cromatico", "Orbe cromático", 1, "ev", "HM", "accion", "27 m", "", "Lanzas una esfera del elemento que elijas.", { t: "ataque", dano: "3d8", tipo: "electrico", porNivel: "1d8" }),
  c("rociada_color", "Rociada de color", 1, "il", "BHM", "accion", "cono de 4,5 m", "", "Un abanico de luces que ciega.", { t: "salvacion", car: "con", condicion: "cegado", area: true }),
  c("orden_imperiosa", "Orden imperiosa", 1, "en", "BCP", "accion", "18 m", "", "Una sola palabra que la víctima obedece en su siguiente turno.", { t: "salvacion", car: "sab", pierdeTurno: true }),
  c("entender_idiomas", "Entender idiomas", 1, "ad", "BHWM", "accion", "personal", "r", "Comprendes cualquier lengua hablada o escrita durante una hora."),
  c("crear_agua", "Crear o destruir agua", 1, "tr", "CD", "accion", "9 m", "", "Llenas o vacías un recipiente, o disipas niebla."),
  c("curar_heridas", "Curar heridas", 1, "ab", "BCDPE", "accion", "toque", "", "Cierras heridas con las manos.", { t: "cura", dados: "2d8", porNivel: "2d8" }),
  c("detectar_bien_mal", "Detectar el bien y el mal", 1, "ad", "CP", "accion", "personal", "c", "Sabes si hay cerca muertos vivientes, infernales, celestiales, feéricos o lugares consagrados."),
  c("detectar_magia", "Detectar magia", 1, "ad", "BCDPEHWM", "accion", "personal", "cr", "Sientes la magia a tu alrededor y su escuela durante 10 minutos."),
  c("disfrazarse", "Disfrazarse", 1, "il", "BHM", "accion", "personal", "", "Cambias tu aspecto y tu ropa durante una hora."),
  c("susurros_disonantes", "Susurros disonantes", 1, "en", "B", "accion", "18 m", "", "Una melodía que solo oye la víctima y que la hace huir.", { t: "salvacion", car: "sab", dano: "3d6", tipo: "psiquico", mitad: true, porNivel: "1d6" }),
  c("favor_divino", "Favor divino", 1, "tr", "P", "adicional", "personal", "", "Tus golpes con arma hacen 1d4 más de daño radiante.", { t: "efecto", efecto: "favor_divino", dura: "combate" }),
  c("castigo_divino", "Castigo divino", 1, "ev", "P", "adicional", "personal", "", "Al golpear, descargas luz sagrada: 2d8 más (3d8 contra muertos vivientes e infernales), y 1d8 por nivel.", { t: "efecto", efecto: "castigo", dura: "combate" }),
  c("golpe_apresador", "Golpe apresador", 1, "co", "E", "adicional", "personal", "c", "Tu próximo impacto hace brotar zarzas que sujetan a la víctima.", { t: "salvacion", car: "fue", condicion: "apresado", repite: true }),
  c("enredar", "Enredar", 1, "co", "DE", "accion", "27 m", "c", "Raíces y hierbas atrapan a quien esté en la zona.", { t: "salvacion", car: "fue", condicion: "apresado", area: true, repite: true }),
  c("retirada_expeditiva", "Retirada expeditiva", 1, "tr", "HWM", "adicional", "personal", "c", "Corres mucho más rápido durante 10 minutos."),
  c("fuego_feerico", "Fuego feérico", 1, "ev", "BD", "accion", "18 m", "c", "Una luz delata a tus enemigos: se les ataca con ventaja.", { t: "salvacion", car: "des", area: true, marca: "delatado" }),
  c("falsa_vida", "Falsa vida", 1, "ni", "HM", "accion", "personal", "", "Una imitación de vitalidad te da puntos de golpe temporales.", { t: "temporales", dados: "2d4+4", porNivel: 5 }),
  c("caida_pluma", "Caída de pluma", 1, "tr", "BHM", "reaccion", "18 m", "", "Caes despacio y sin hacerte daño."),
  c("encontrar_familiar", "Encontrar familiar", 1, "co", "M", "largo", "3 m", "r", "Un espíritu con forma de animal te sirve y ve por ti."),
  c("nube_niebla", "Nube de niebla", 1, "co", "DEHM", "accion", "36 m", "c", "Una niebla espesa tapa la zona."),
  c("buenas_bayas", "Buenas bayas", 1, "co", "DE", "accion", "personal", "", "Diez bayas que curan 1 punto de golpe cada una y alimentan un día.", { t: "cura", dados: "10", porNivel: "0" }),
  c("grasa", "Grasa", 1, "co", "HM", "accion", "18 m", "", "El suelo se vuelve resbaladizo.", { t: "salvacion", car: "des", condicion: "derribado", area: true }),
  c("saeta_guia", "Saeta guía", 1, "ev", "C", "accion", "36 m", "", "Un rayo de luz que deja a la víctima señalada: el siguiente ataque contra ella tiene ventaja.", { t: "ataque", dano: "4d6", tipo: "radiante", porNivel: "1d6", siguienteConVentaja: true }),
  c("palabra_curacion", "Palabra de curación", 1, "ab", "BCD", "adicional", "18 m", "", "Una palabra que cura.", { t: "cura", dados: "2d4", porNivel: "2d4" }),
  c("represion_infernal", "Represión infernal", 1, "ev", "W", "reaccion", "18 m", "", "Quien te hiere arde.", { t: "salvacion", car: "des", dano: "2d10", tipo: "fuego", mitad: true, porNivel: "1d10" }),
  c("heroismo", "Heroísmo", 1, "en", "BP", "accion", "toque", "c", "Valor que no deja sitio al miedo y puntos de golpe temporales cada turno.", { t: "efecto", efecto: "heroismo", dura: "combate" }),
  c("maleficio", "Maleficio", 1, "en", "W", "adicional", "27 m", "c", "Maldices a alguien: le haces 1d6 más de daño necrótico cada vez que le das.", { t: "efecto", efecto: "maleficio", dura: "combate" }),
  c("risa_terrible", "Risa terrible", 1, "en", "BWM", "accion", "9 m", "c", "La víctima se retuerce de risa en el suelo.", { t: "salvacion", car: "sab", condicion: "incapacitado", repite: true }),
  c("marca_cazador", "Marca del cazador", 1, "ad", "E", "adicional", "27 m", "c", "Señalas una presa: 1d6 más de daño cada vez que le das, y le sigues mejor el rastro.", { t: "efecto", efecto: "marca", dura: "combate" }),
  c("cuchillo_hielo", "Cuchillo de hielo", 1, "co", "DHM", "accion", "18 m", "", "Una esquirla que hiere y luego revienta en frío.", { t: "ataque", dano: "1d10+2d6", tipo: "frio", porNivel: "1d6" }),
  c("identificar", "Identificar", 1, "ad", "BM", "largo", "toque", "r", "Sabes qué hace un objeto mágico y cómo usarlo."),
  c("infligir_heridas", "Infligir heridas", 1, "ni", "C", "accion", "toque", "", "Un toque que pudre.", { t: "salvacion", car: "con", dano: "2d10", tipo: "necrotico", mitad: true, porNivel: "1d10" }),
  c("salto", "Salto", 1, "tr", "DEHM", "adicional", "toque", "", "Saltas hasta 9 metros durante un minuto."),
  c("zancada_larga", "Zancada larga", 1, "tr", "BDEM", "accion", "toque", "", "Andas más rápido durante una hora."),
  c("armadura_mago", "Armadura de mago", 1, "ab", "HM", "accion", "toque", "", "Una fuerza invisible te protege 8 horas si no llevas armadura.", { t: "efecto", efecto: "armadura_mago", dura: "larga" }),
  c("proyectil_magico", "Proyectil mágico", 1, "ev", "HM", "accion", "36 m", "", "Tres dardos de fuerza que nunca fallan.", { t: "dardos", n: 3, dado: "1d4+1", tipo: "fuerza" }),
  c("proteccion_bien_mal", "Protección contra el bien y el mal", 1, "ab", "CDPWM", "accion", "toque", "c", "Los seres de otros planos y los muertos vivientes te atacan con desventaja.", { t: "efecto", efecto: "proteccion", dura: "combate" }),
  c("purificar_comida", "Purificar comida y bebida", 1, "tr", "CDP", "accion", "3 m", "r", "Quitas venenos y podredumbre a los alimentos."),
  c("rayo_nauseabundo", "Rayo nauseabundo", 1, "ni", "HM", "accion", "18 m", "", "Un rayo verdoso que daña y envenena.", { t: "ataque", dano: "2d8", tipo: "veneno", porNivel: "1d8", condicion: "envenenado" }),
  c("santuario", "Santuario", 1, "ab", "C", "adicional", "9 m", "", "Quien quiera atacar a tu protegido debe superar una salvación de Sabiduría."),
  c("castigo_abrasador", "Castigo abrasador", 1, "ev", "P", "adicional", "personal", "", "Tu próximo impacto prende al enemigo: 1d6 de fuego más por nivel.", { t: "efecto", efecto: "castigo", dura: "combate" }),
  c("escudo", "Escudo", 1, "ab", "HM", "reaccion", "personal", "", "Una barrera salta ante el golpe: +5 a la CA hasta tu siguiente turno."),
  c("escudo_fe", "Escudo de la fe", 1, "ab", "CP", "adicional", "18 m", "c", "Un campo brillante te da +2 a la CA.", { t: "efecto", efecto: "escudo_fe", dura: "combate" }),
  c("imagen_silenciosa", "Imagen silenciosa", 1, "il", "BHM", "accion", "18 m", "c", "La imagen muda de algo no mayor que una casa pequeña."),
  c("dormir", "Dormir", 1, "en", "BHM", "accion", "18 m", "c", "Quienes fallan la salvación se quedan aturdidos de sueño y luego caen dormidos.", { t: "salvacion", car: "sab", condicion: "inconsciente", area: true, repite: true }),
  c("hablar_animales", "Hablar con los animales", 1, "ad", "BDEW", "accion", "personal", "r", "Hablas con las bestias durante 10 minutos."),
  c("ola_atronadora", "Ola atronadora", 1, "ev", "BDHM", "accion", "cubo de 4,5 m", "", "Una onda de trueno que golpea y empuja.", { t: "salvacion", car: "con", dano: "2d8", tipo: "trueno", mitad: true, area: true, porNivel: "1d8" }),
  c("sirviente_invisible", "Sirviente invisible", 1, "co", "BWM", "accion", "18 m", "r", "Una fuerza sin forma hace tareas sencillas durante una hora."),

  // ---------- Nivel 2 ----------
  c("flecha_acida", "Flecha ácida", 2, "ev", "M", "accion", "27 m", "", "Una saeta verde que sigue quemando.", { t: "ataque", dano: "4d4+2d4", tipo: "acido", porNivel: "1d4" }),
  c("auxilio", "Auxilio", 2, "ab", "BCDPE", "accion", "9 m", "", "Tus puntos de golpe y tu máximo suben 5 durante 8 horas.", { t: "efecto", efecto: "auxilio", dura: "larga" }),
  c("alterar_aspecto", "Alterar el propio aspecto", 2, "tr", "HM", "accion", "personal", "c", "Cambias de cara, respiras bajo el agua o te crecen garras."),
  c("augurio", "Augurio", 2, "ad", "CDM", "largo", "personal", "r", "Una señal te dice si lo que planeas traerá fortuna o desgracia."),
  c("piel_corteza", "Piel de corteza", 2, "tr", "DE", "adicional", "toque", "", "Tu piel se endurece: tu CA no baja de 17.", { t: "efecto", efecto: "piel_corteza", dura: "larga" }),
  c("ceguera_sordera", "Ceguera o sordera", 2, "tr", "BCHM", "accion", "36 m", "", "Dejas a alguien sin vista o sin oído durante un minuto.", { t: "salvacion", car: "con", condicion: "cegado", repite: true }),
  c("contorno_borroso", "Contorno borroso", 2, "il", "HM", "accion", "personal", "c", "Tu silueta tiembla y es difícil acertarte.", { t: "efecto", efecto: "borroso", dura: "combate" }),
  c("calmar_emociones", "Calmar emociones", 2, "en", "BC", "accion", "18 m", "c", "Apagas el miedo o la hostilidad de un grupo durante un minuto."),
  c("oscuridad", "Oscuridad", 2, "ev", "HWM", "accion", "18 m", "c", "Una negrura mágica que ni la visión en la oscuridad atraviesa."),
  c("vision_oscuridad", "Visión en la oscuridad", 2, "tr", "DEHM", "accion", "toque", "", "Ves en la oscuridad durante 8 horas."),
  c("detectar_pensamientos", "Detectar pensamientos", 2, "ad", "BHM", "accion", "personal", "c", "Lees lo que alguien tiene en la cabeza."),
  c("mejorar_caracteristica", "Mejorar característica", 2, "tr", "BCDEHM", "accion", "toque", "c", "Ventaja en las pruebas de una característica durante una hora.", { t: "efecto", efecto: "mejora", dura: "larga" }),
  c("esfera_llameante", "Esfera de llamas", 2, "co", "DHM", "accion", "18 m", "c", "Una bola de fuego rueda a tu orden cada turno.", { t: "efecto", efecto: "esfera", dura: "combate" }),
  c("calentar_metal", "Calentar metal", 2, "tr", "BD", "accion", "18 m", "c", "Pones al rojo un arma o una armadura de metal: 2d8 de fuego.", { t: "salvacion", car: "con", dano: "2d8", tipo: "fuego", porNivel: "1d8" }),
  c("inmovilizar_persona", "Inmovilizar persona", 2, "en", "BCDHWM", "accion", "18 m", "c", "Un humanoide queda paralizado.", { t: "salvacion", car: "sab", condicion: "paralizado", repite: true, soloHumanoides: true }),
  c("invisibilidad", "Invisibilidad", 2, "il", "BHWM", "accion", "toque", "c", "Nadie te ve durante una hora o hasta que ataques o lances un conjuro.", { t: "efecto", efecto: "invisible", dura: "larga" }),
  c("abrir", "Abrir", 2, "tr", "BHM", "accion", "18 m", "", "Una puerta, un cofre o unos grilletes se abren con un golpe que se oye lejos."),
  c("restablecimiento_menor", "Restablecimiento menor", 2, "ab", "BCDPE", "adicional", "toque", "", "Quitas una condición: cegado, ensordecido, envenenado o paralizado."),
  c("levitar", "Levitar", 2, "tr", "HM", "accion", "18 m", "c", "Algo o alguien flota hasta 6 metros."),
  c("localizar_objeto", "Localizar objeto", 2, "ad", "BCDPEM", "accion", "personal", "c", "Notas en qué dirección está un objeto que conoces."),
  c("arma_magica", "Arma mágica", 2, "tr", "PEHM", "adicional", "toque", "", "Tu arma suma 1 al ataque y al daño durante una hora.", { t: "efecto", efecto: "arma_magica", dura: "larga" }),
  c("puas_mentales", "Púa mental", 2, "ad", "HWM", "accion", "36 m", "c", "Clavas un pensamiento en la mente de alguien y sabes dónde está.", { t: "salvacion", car: "sab", dano: "3d8", tipo: "psiquico", mitad: true, porNivel: "1d8" }),
  c("imagen_multiple", "Imagen múltiple", 2, "il", "BHWM", "accion", "personal", "", "Tres copias tuyas reciben golpes en tu lugar.", { t: "efecto", efecto: "imagenes", dura: "combate" }),
  c("paso_brumoso", "Paso brumoso", 2, "co", "HWM", "adicional", "personal", "", "Te envuelve la bruma y apareces a 9 metros."),
  c("rayo_lunar", "Rayo de luna", 2, "ev", "D", "accion", "36 m", "c", "Un haz pálido que quema a quien esté debajo.", { t: "efecto", efecto: "luna", dura: "combate" }),
  c("pasar_sin_rastro", "Pasar sin rastro", 2, "ab", "DE", "accion", "personal", "c", "+10 a Sigilo y no dejas huellas durante una hora.", { t: "efecto", efecto: "sin_rastro", dura: "larga" }),
  c("plegaria_curacion", "Plegaria de curación", 2, "ab", "CP", "largo", "9 m", "", "Diez minutos de oración que curan y descansan.", { t: "cura", dados: "2d8", porNivel: "1d8" }),
  c("rayo_debilitador", "Rayo debilitador", 2, "ni", "WM", "accion", "18 m", "c", "Un haz negro que quita las fuerzas a la víctima.", { t: "salvacion", car: "con", marca: "estorbado" }),
  c("rayo_abrasador", "Rayo abrasador", 2, "ev", "HM", "accion", "36 m", "", "Tres rayos de fuego.", { t: "ataque", dano: "2d6", tipo: "fuego", rayos: 3, rayosPorNivel: 1 }),
  c("ver_invisibilidad", "Ver invisibilidad", 2, "ad", "BHM", "accion", "personal", "", "Ves lo invisible durante una hora."),
  c("estallar", "Estallar", 2, "ev", "BHM", "accion", "18 m", "", "Un estruendo que revienta cristal, piedra y huesos.", { t: "salvacion", car: "con", dano: "3d8", tipo: "trueno", mitad: true, area: true, porNivel: "1d8" }),
  c("silencio", "Silencio", 2, "il", "BCE", "accion", "36 m", "cr", "Ningún sonido entra ni sale de la zona durante 10 minutos."),
  c("trepar_aracnido", "Trepar cual arácnido", 2, "tr", "HWM", "accion", "toque", "c", "Caminas por paredes y techos durante una hora."),
  c("crecimiento_espinas", "Crecimiento de espinas", 2, "tr", "DE", "accion", "45 m", "c", "El suelo se llena de púas ocultas."),
  c("arma_espiritual", "Arma espiritual", 2, "ev", "C", "adicional", "18 m", "c", "Un arma de luz flota y golpea cada turno.", { t: "efecto", efecto: "arma_espiritual", dura: "combate" }),
  c("sugestion", "Sugestión", 2, "en", "BHWM", "accion", "9 m", "c", "Alguien sigue una propuesta razonable durante horas."),
  c("telarana", "Telaraña", 2, "co", "HM", "accion", "18 m", "c", "Hilos pegajosos atrapan a quien esté en la zona.", { t: "salvacion", car: "des", condicion: "apresado", area: true, repite: true }),
  c("zona_verdad", "Zona de la verdad", 2, "en", "BCP", "accion", "18 m", "", "Quien falla la salvación no puede mentir a sabiendas."),

  // ---------- Nivel 3 ----------
  c("animar_muertos", "Animar a los muertos", 3, "ni", "CM", "largo", "3 m", "", "Un cadáver o unos huesos se levantan a tus órdenes durante un día."),
  c("lanzar_maldicion", "Lanzar maldición", 3, "ni", "BCM", "accion", "toque", "c", "Una maldición hace que la víctima pierda turnos dudando.", { t: "salvacion", car: "sab", condicion: "asustado", repite: true }),
  c("llamar_relampago", "Llamar al relámpago", 3, "co", "D", "accion", "36 m", "c", "Una nube de tormenta deja caer un rayo.", { t: "salvacion", car: "des", dano: "3d10", tipo: "electrico", mitad: true, area: true, porNivel: "1d10" }),
  c("clarividencia", "Clarividencia", 3, "ad", "BCHM", "largo", "1,5 km", "c", "Ves u oyes un lugar lejano que conoces."),
  c("contrahechizo", "Contrahechizo", 3, "ab", "HWM", "reaccion", "18 m", "", "Interrumpes a alguien que está lanzando un conjuro."),
  c("disipar_magia", "Disipar magia", 3, "ab", "BCDPEHWM", "accion", "36 m", "", "Pones fin a un conjuro."),
  c("miedo", "Miedo", 3, "il", "BHWM", "accion", "cono de 9 m", "c", "Muestras a tus enemigos lo que más temen, y huyen.", { t: "salvacion", car: "sab", condicion: "asustado", area: true, repite: true }),
  c("bola_fuego", "Bola de fuego", 3, "ev", "HM", "accion", "45 m", "", "Un punto de luz que estalla en llamas.", { t: "salvacion", car: "des", dano: "8d6", tipo: "fuego", mitad: true, area: true, porNivel: "1d6" }),
  c("volar", "Volar", 3, "tr", "HWM", "accion", "toque", "c", "Vuelas durante 10 minutos.", { t: "efecto", efecto: "vuelo", dura: "larga" }),
  c("forma_gaseosa", "Forma gaseosa", 3, "tr", "HWM", "accion", "toque", "c", "Te vuelves niebla y pasas por cualquier rendija."),
  c("acelerar", "Acelerar", 3, "tr", "HM", "accion", "9 m", "c", "Te mueves el doble, +2 a la CA y un ataque más por turno.", { t: "efecto", efecto: "acelerado", dura: "combate" }),
  c("patron_hipnotico", "Patrón hipnótico", 3, "il", "BHWM", "accion", "36 m", "c", "Colores que dejan a tus enemigos con la mirada perdida.", { t: "salvacion", car: "sab", condicion: "incapacitado", area: true }),
  c("relampago", "Relámpago", 3, "ev", "HM", "accion", "línea de 30 m", "", "Un rayo que atraviesa a todos los que pilla en línea.", { t: "salvacion", car: "des", dano: "8d6", tipo: "electrico", mitad: true, area: true, porNivel: "1d6" }),
  c("imagen_mayor", "Imagen mayor", 3, "il", "BHWM", "accion", "36 m", "c", "Una ilusión con sonido, olor y temperatura."),
  c("palabra_curacion_masas", "Palabra de curación en masa", 3, "ab", "BC", "adicional", "18 m", "", "Una palabra que cura a todos los tuyos.", { t: "cura", dados: "2d4", porNivel: "1d4" }),
  c("levantar_maldicion", "Levantar maldición", 3, "ab", "CPWM", "accion", "toque", "", "Acabas con las maldiciones que pesan sobre alguien."),
  c("revivir", "Revivir", 3, "ni", "CDPE", "accion", "toque", "", "Devuelves la vida a quien ha muerto hace menos de un minuto. Consume un diamante."),
  c("recado", "Recado", 3, "ad", "BCM", "accion", "sin límite", "", "Envías un mensaje de 25 palabras a cualquier lugar y te responden."),
  c("tormenta_aguanieve", "Tormenta de aguanieve", 3, "co", "DHM", "accion", "45 m", "c", "Hielo y viento que tiran al suelo.", { t: "salvacion", car: "des", condicion: "derribado", area: true }),
  c("hablar_muertos", "Hablar con los muertos", 3, "ni", "BCM", "accion", "3 m", "", "Un cadáver responde a cinco preguntas."),
  c("espiritus_guardianes", "Espíritus guardianes", 3, "co", "C", "accion", "personal", "c", "Espíritus giran a tu alrededor y hieren a quien se acerca.", { t: "efecto", efecto: "espiritus", dura: "combate" }),
  c("nube_apestosa", "Nube apestosa", 3, "co", "BHM", "accion", "27 m", "c", "Un gas nauseabundo que no deja actuar.", { t: "salvacion", car: "con", condicion: "envenenado", area: true, repite: true, pierdeTurno: true }),
  c("don_lenguas", "Don de lenguas", 3, "ad", "BCHWM", "accion", "toque", "", "Entiendes y te entienden en cualquier lengua."),
  c("toque_vampirico", "Toque vampírico", 3, "ni", "HWM", "accion", "personal", "c", "Tu mano bebe la vida: te curas la mitad del daño.", { t: "ataque", dano: "3d6", tipo: "necrotico", cuerpo: true, porNivel: "1d6" }),
  c("respirar_agua", "Respirar bajo el agua", 3, "tr", "DEHM", "accion", "9 m", "r", "Respiras bajo el agua durante un día."),
];

const POR_ID = new Map(CONJUROS.map((x) => [x.id, x]));
export const conjuro = (id: string | null | undefined): Conjuro | undefined => (id ? POR_ID.get(id) : undefined);
export const conjurosDe = (clase: IdClase, nivelMax: number, soloTrucos = false): Conjuro[] =>
  CONJUROS.filter((x) => x.clases.includes(clase) && (soloTrucos ? x.nivel === 0 : x.nivel > 0 && x.nivel <= nivelMax));
