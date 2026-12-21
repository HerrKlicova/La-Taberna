import type { DefMovimiento, Recurso } from "../tipos.js";
import type { TipoPista } from "./ficha.js";

const TODOS = ["agilidad", "corazon", "hierro", "sombra", "ingenio"];

type Efecto = { recurso: Recurso; cantidad: number };

export interface DefMovimientoIronsworn extends DefMovimiento {
  /** Para movimientos de progreso o que marcan progreso: tipo de pista requerida. */
  pista?: TipoPista;
  fuerte: { efectos?: Efecto[]; marcas?: number; texto: string };
  debil: { efectos?: Efecto[]; marcas?: number; coste?: { opciones: Recurso[]; cantidad: number }; texto: string };
  fallo: { efectos?: Efecto[]; coste?: { opciones: Recurso[]; cantidad: number }; texto: string };
}

const COSTE_DEBIL = { opciones: ["salud", "espiritu", "suministros", "impulso"] as Recurso[], cantidad: 1 };
const COSTE_FALLO = { opciones: ["salud", "espiritu", "suministros", "impulso"] as Recurso[], cantidad: 2 };
const PAGAR_PRECIO =
  "Fallo: no lo consigue y la situación empeora. Paga el precio: elige una consecuencia que encaje con la ficción (daño, estrés, pérdida de suministros o de impulso) y una complicación.";

export const MOVIMIENTOS: DefMovimientoIronsworn[] = [
  {
    id: "enfrentar_peligro",
    nombre: "Enfrentar el peligro",
    tipo: "accion",
    atributos: TODOS,
    cuando: "Intenta algo arriesgado o reacciona ante una amenaza inminente. Agilidad: rapidez o precisión; Corazón: voluntad o encanto; Hierro: fuerza o resistencia; Sombra: engaño o sigilo; Ingenio: pericia o atención.",
    fuerte: { efectos: [{ recurso: "impulso", cantidad: 1 }], texto: "Éxito fuerte: lo consigue y gana impulso." },
    debil: { coste: COSTE_DEBIL, texto: "Éxito débil: lo consigue, pero a un coste." },
    fallo: { coste: COSTE_FALLO, texto: PAGAR_PRECIO },
  },
  {
    id: "obtener_ventaja",
    nombre: "Obtener ventaja",
    tipo: "accion",
    atributos: TODOS,
    cuando: "Se prepara, observa o maniobra para mejorar su posición antes de actuar.",
    fuerte: { efectos: [{ recurso: "impulso", cantidad: 2 }], texto: "Éxito fuerte: gana ventaja (+2 de impulso)." },
    debil: { efectos: [{ recurso: "impulso", cantidad: 1 }], texto: "Éxito débil: una ventaja pequeña (+1 de impulso)." },
    fallo: { coste: COSTE_FALLO, texto: PAGAR_PRECIO },
  },
  {
    id: "recabar_informacion",
    nombre: "Recabar información",
    tipo: "accion",
    atributos: ["ingenio"],
    cuando: "Investiga, busca pistas, interroga o estudia algo a fondo.",
    fuerte: { efectos: [{ recurso: "impulso", cantidad: 2 }], texto: "Éxito fuerte: descubre algo útil y claro (+2 de impulso)." },
    debil: { efectos: [{ recurso: "impulso", cantidad: 1 }], texto: "Éxito débil: la información complica la situación o tiene un precio (+1 de impulso)." },
    fallo: { coste: COSTE_FALLO, texto: PAGAR_PRECIO },
  },
  {
    id: "obligar",
    nombre: "Obligar",
    tipo: "accion",
    atributos: ["corazon", "hierro", "sombra"],
    cuando: "Intenta persuadir, negociar, intimidar o engañar a alguien para que haga algo. Corazón: encanto o razones; Hierro: amenaza; Sombra: mentira.",
    fuerte: { efectos: [{ recurso: "impulso", cantidad: 1 }], texto: "Éxito fuerte: acceden, y quizá ofrecen algo más (+1 de impulso)." },
    debil: { texto: "Éxito débil: acceden, pero piden algo a cambio o ponen una condición." },
    fallo: { coste: COSTE_FALLO, texto: "Fallo: se niegan o la situación empeora. Paga el precio." },
  },
  {
    id: "sanar",
    nombre: "Sanar",
    tipo: "accion",
    atributos: ["ingenio", "corazon"],
    cuando: "Trata heridas, propias o ajenas.",
    fuerte: { efectos: [{ recurso: "salud", cantidad: 2 }], texto: "Éxito fuerte: las heridas mejoran (+2 de salud)." },
    debil: {
      efectos: [{ recurso: "salud", cantidad: 2 }],
      coste: { opciones: ["suministros", "impulso"], cantidad: 1 },
      texto: "Éxito débil: mejora (+2 de salud), pero gasta suministros o tiempo.",
    },
    fallo: { coste: COSTE_FALLO, texto: PAGAR_PRECIO },
  },
  {
    id: "reabastecerse",
    nombre: "Reabastecerse",
    tipo: "accion",
    atributos: ["ingenio"],
    cuando: "Caza, recolecta o busca provisiones.",
    fuerte: { efectos: [{ recurso: "suministros", cantidad: 2 }], texto: "Éxito fuerte: encuentra lo que necesita (+2 de suministros)." },
    debil: { efectos: [{ recurso: "suministros", cantidad: 1 }], texto: "Éxito débil: algo encuentra (+1 de suministros), pero tarda o se expone." },
    fallo: { coste: COSTE_FALLO, texto: PAGAR_PRECIO },
  },
  {
    id: "emprender_viaje",
    nombre: "Emprender un viaje",
    tipo: "accion",
    atributos: ["ingenio"],
    pista: "viaje",
    cuando: "Avanza en un viaje peligroso por territorio salvaje (requiere una pista de tipo viaje).",
    fuerte: { marcas: 1, texto: "Éxito fuerte: avanza sin incidentes y marca progreso." },
    debil: { marcas: 1, coste: { opciones: ["suministros"], cantidad: 1 }, texto: "Éxito débil: avanza y marca progreso, pero gasta suministros." },
    fallo: { coste: COSTE_FALLO, texto: "Fallo: el viaje se tuerce. Paga el precio." },
  },
  {
    id: "llegar_a_destino",
    nombre: "Llegar a destino",
    tipo: "progreso",
    atributos: [],
    pista: "viaje",
    cuando: "Cree que ha completado el viaje (tirada de progreso sobre la pista de viaje).",
    fuerte: { texto: "Éxito fuerte: llega y su situación es buena." },
    debil: { texto: "Éxito débil: llega, pero con una complicación o lejos de donde quería." },
    fallo: { coste: COSTE_DEBIL, texto: "Fallo: llega a otro lugar, o el destino no es lo que esperaba." },
  },
  {
    id: "golpear",
    nombre: "Golpear",
    tipo: "accion",
    atributos: ["hierro", "agilidad"],
    pista: "combate",
    cuando: "Ataca en combate teniendo la iniciativa (Hierro: cuerpo a cuerpo; Agilidad: a distancia). Requiere una pista de combate.",
    fuerte: { marcas: 2, texto: "Éxito fuerte: golpe certero (2 marcas de progreso) y mantiene la iniciativa." },
    debil: { marcas: 1, texto: "Éxito débil: golpea (1 marca de progreso), pero el enemigo toma la iniciativa." },
    fallo: { coste: COSTE_FALLO, texto: "Fallo: el ataque falla y el enemigo contraataca. Paga el precio." },
  },
  {
    id: "forcejear",
    nombre: "Forcejear",
    tipo: "accion",
    atributos: ["hierro", "agilidad"],
    pista: "combate",
    cuando: "Responde a un ataque o lucha cuando el enemigo tiene la iniciativa. Requiere una pista de combate.",
    fuerte: { marcas: 1, texto: "Éxito fuerte: resiste, hiere (1 marca) y recupera la iniciativa." },
    debil: { marcas: 1, coste: COSTE_DEBIL, texto: "Éxito débil: hiere (1 marca), pero recibe un castigo." },
    fallo: { coste: COSTE_FALLO, texto: "Fallo: el enemigo domina el combate. Paga el precio." },
  },
  {
    id: "terminar_combate",
    nombre: "Terminar el combate",
    tipo: "progreso",
    atributos: [],
    pista: "combate",
    cuando: "Intenta acabar el combate de forma decisiva (tirada de progreso sobre la pista de combate).",
    fuerte: { texto: "Éxito fuerte: vence, como quería." },
    debil: { texto: "Éxito débil: vence, pero con un coste o un resultado incompleto (huye, hay daños, pierde algo)." },
    fallo: { coste: COSTE_FALLO, texto: "Fallo: pierde el combate o la situación se vuelve desesperada. Paga el precio." },
  },
  {
    id: "superar_dano",
    nombre: "Superar el daño",
    tipo: "accion",
    atributos: ["hierro"],
    cuando: "Tras sufrir una herida grave, para ver si aguanta.",
    fuerte: { efectos: [{ recurso: "salud", cantidad: 1 }], texto: "Éxito fuerte: se sobrepone (+1 de salud)." },
    debil: { texto: "Éxito débil: aguanta, sin más." },
    fallo: { efectos: [{ recurso: "impulso", cantidad: -1 }], texto: "Fallo: la herida le pesa (-1 de impulso). Si su salud es 0, corre peligro de muerte." },
  },
  {
    id: "superar_estres",
    nombre: "Superar el estrés",
    tipo: "accion",
    atributos: ["corazon"],
    cuando: "Tras un golpe emocional, miedo o desesperación.",
    fuerte: { efectos: [{ recurso: "espiritu", cantidad: 1 }], texto: "Éxito fuerte: recupera el ánimo (+1 de espíritu)." },
    debil: { texto: "Éxito débil: resiste, sin más." },
    fallo: { efectos: [{ recurso: "impulso", cantidad: -1 }], texto: "Fallo: la duda le muerde (-1 de impulso)." },
  },
  {
    id: "jurar_voto",
    nombre: "Jurar un voto de hierro",
    tipo: "accion",
    atributos: ["corazon"],
    cuando: "Jura cumplir una misión. Crea antes la pista de voto con crear_pista.",
    fuerte: { efectos: [{ recurso: "impulso", cantidad: 2 }], texto: "Éxito fuerte: tiene claro su camino (+2 de impulso)." },
    debil: { efectos: [{ recurso: "impulso", cantidad: 1 }], texto: "Éxito débil: está decidido, pero el camino no está claro (+1 de impulso)." },
    fallo: { texto: "Fallo: hay un obstáculo importante antes de empezar. Preséntalo." },
  },
  {
    id: "cumplir_voto",
    nombre: "Cumplir un voto",
    tipo: "progreso",
    atributos: [],
    pista: "voto",
    cuando: "Cree haber cumplido su voto (tirada de progreso sobre la pista de voto).",
    fuerte: { texto: "Éxito fuerte: el voto se cumple." },
    debil: { texto: "Éxito débil: el voto se cumple, pero queda algo pendiente o la verdad es más compleja." },
    fallo: { coste: { opciones: ["espiritu", "impulso"], cantidad: 2 }, texto: "Fallo: el voto no se cumple; descubre que falta algo importante." },
  },
];

export function buscarMovimiento(id: string): DefMovimientoIronsworn | undefined {
  return MOVIMIENTOS.find((m) => m.id === id);
}
