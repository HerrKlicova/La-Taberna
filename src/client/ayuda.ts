import type { TipoAccion, TipoAdicional } from "../engine/srd5/combate";
import { condicion } from "../engine/srd5/datos/base";
import { conjuro, EFECTOS } from "../engine/srd5/datos/conjuros";
import { monstruo } from "../engine/srd5/datos/monstruos";
import type { Enemigo } from "../engine/srd5/ficha";
import type { Boton } from "../engine/srd5/menu";
import { lista, minuscula, nombreDano, sig } from "./formato";
import { nombreCar, porCiento, type Pronostico } from "./pronostico";

// Las explicaciones del juego para quien no conoce las reglas: qué hace cada
// cosa, cuándo conviene y con qué números. Sin React, para poder probarlas.

export interface Explicacion {
  titulo: string;
  /** Qué hace. */
  que: string;
  /** Cuándo conviene. */
  cuando?: string;
  /** Algo más que conviene saber. */
  nota?: string;
  /** Las cuentas de esta tirada, en frases. */
  cuentas?: string;
}

const ACCIONES: Record<Exclude<TipoAccion, "ataque" | "conjuro" | "nada" | "prueba">, [que: string, cuando: string]> = {
  aliento: ["Echas por la boca la energía de tus antepasados dragones. Los enemigos cercanos intentan apartarse; al que no lo logra le hace todo el daño, y al que sí, la mitad.", "Cuando hay varios enemigos a la vez."],
  chispa_danar: ["Lanzas energía sagrada contra un enemigo. Él intenta resistirse; si no puede, sufre todo el daño.", "Para hacer daño sin gastar conjuros. Se recupera al descansar."],
  chispa_curar: ["Usas tu energía sagrada para cerrarte las heridas.", "Cuando te queda poca vida y no quieres gastar un conjuro."],
  expulsar: ["Muestras tu símbolo sagrado y los muertos vivientes que no se resisten huyen de ti.", "Contra varios esqueletos, zombis o espectros."],
  preservar_vida: ["Recuperas vida de golpe, hasta quedarte con la mitad del total.", "Cuando estás muy malherido."],
  ayuda_tierra: ["Brotan espinas y flores a tu alrededor: dañan a los enemigos y a ti te curan.", "Cuando estás herido y tienes a varios encima."],
  esquivar: ["Este turno no atacas: te dedicas a que no te den. Quien te ataque tira dos dados y se queda con el peor.", "Si te queda poca vida y quieres aguantar un turno más, o mientras un conjuro tuyo sigue haciendo daño."],
  esconderse: ["Intentas desaparecer de su vista con una tirada de Sigilo. Si sale, tu próximo ataque tira dos dados y se queda con el mejor.", "Si se te da bien el Sigilo y no tienes prisa."],
  huir: ["Intentas escapar. Si la tirada sale, el combate se acaba. Si no, sigues ahí y los enemigos atacan.", "Cuando la pelea va mal. Huir no es perder: la historia continúa."],
  pocion: ["Te bebes una poción y recuperas vida al momento.", "Cuando te queda poca vida."],
};

const ADICIONALES: Record<Exclude<TipoAdicional, "conjuro">, [que: string, cuando: string]> = {
  segunda_arma: ["Das otro golpe con el arma de la otra mano.", "Siempre que ataques y no tengas nada mejor que añadir: es gratis."],
  golpe_marcial: ["Das un golpe más con el puño, el codo o la rodilla.", "Siempre que puedas: es gratis."],
  rafaga: ["Das dos golpes más. Gasta 1 punto de concentración.", "Para rematar a un enemigo."],
  defensa_paciente: ["Además de lo que hagas, esquivas: quien te ataque tira dos dados y se queda con el peor. Gasta 1 punto de concentración.", "Cuando quieres atacar sin exponerte."],
  furia: ["Entras en furia el resto del combate. Los golpes de armas te hacen la mitad de daño y tú pegas más fuerte. A cambio, no puedes lanzar conjuros.", "En el primer turno de una pelea seria."],
  esconderse: ["Intentas desaparecer de su vista sin gastar tu acción. Si sale, tu próximo ataque tira dos dados y se queda con el mejor.", "Casi siempre: además activa tu ataque furtivo."],
  punteria: ["Apuntas con calma. Tu próximo ataque tira dos dados y se queda con el mejor.", "Antes de atacar: además activa tu ataque furtivo."],
  hechiceria: ["Desatas tu magia el resto del combate: tus conjuros aciertan más y cuesta más resistirse a ellos.", "En el primer turno de una pelea difícil."],
  tomar_aliento: ["Te repones un momento y recuperas vida.", "En cuanto te falte bastante vida: no te quita la acción."],
  imponer_manos: ["Tocas tus heridas y se cierran. Sacas la vida de una reserva que se llena al dormir.", "Cuando te falte bastante vida."],
  pocion: ["Te bebes una poción y recuperas vida al momento.", "Cuando te queda poca vida. Puedes beber y atacar en el mismo turno."],
  forma_salvaje: ["Te conviertes en animal. Atacas con sus garras o colmillos y tienes su armadura, pero no puedes lanzar conjuros.", "Para pelear cuerpo a cuerpo."],
  subidon: ["Ganas unos puntos de vida de regalo que se gastan antes que los tuyos.", "Antes de que te ataquen."],
};

export const EXTRAS: Record<string, [que: string, cuando: string]> = {
  temerario: ["Atacas sin cubrirte. Tiras dos dados y te quedas con el mejor, pero los enemigos hacen lo mismo contra ti.", "Si tienes mucha vida, o si crees que vas a rematar."],
  oleada: ["Haces tu acción de ataque dos veces en el mismo turno.", "Guárdala para el enemigo más duro. Vuelve al descansar."],
  arma_sagrada: ["Tu arma brilla y aciertas más durante todo el combate.", "Contra enemigos con mucha armadura."],
  golpe_aturdidor: ["Si aciertas, el enemigo puede quedar aturdido: no actúa y es más fácil darle. Gasta 1 punto de concentración.", "Contra un enemigo peligroso."],
  golpe_astuto: ["Si haces ataque furtivo, quitas un poco menos de vida, pero puedes tirarlo al suelo.", "Cuando quieres que el siguiente golpe sea más fácil."],
  potenciar: ["Si los dados de daño salen bajos, los vuelves a tirar. Gasta 1 punto de hechicería.", "Con conjuros que hacen mucho daño."],
  intensificar: ["Al enemigo le cuesta más resistirse: tira dos dados y se queda con el peor. Gasta 2 puntos de hechicería.", "Con un conjuro importante que no quieres desperdiciar."],
  gigante: ["Si aciertas, tu golpe lleva la fuerza de tus antepasados gigantes.", "Cuando quieres asegurar un buen golpe."],
  perdonar: ["Si tu golpe lo deja sin vida, cae inconsciente en vez de morir.", "Si quieres hacerle preguntas después, o si no quieres matar."],
};

export const REACCIONES: Record<string, [que: string, cuando: string]> = {
  escudo: ["Si un golpe va a darte, levantas una barrera mágica que suma 5 a tu armadura. Solo salta si sirve para pararlo. Gasta un espacio de conjuro.", "Déjalo activado si tienes poca vida. Quítalo si quieres guardar tus espacios para atacar."],
  represion_infernal: ["Si alguien te hiere, lo envuelves en llamas. Gasta un espacio de conjuro, salvo que tengas un uso gratis.", "Déjala activada si te sobran espacios."],
  palabras_cortantes: ["Distraes con una burla a quien te ataca y puede que falle. Gasta una inspiración.", "Déjalas activadas si tienes poca vida."],
  gigante_piedra: ["Tu piel se endurece y uno de los golpes te hace menos daño.", "Déjala activada."],
  gigante_tormenta: ["Si alguien te hiere, un trueno le devuelve parte del daño.", "Déjalo activado."],
};

const deTabla = (titulo: string, t: [string, string] | undefined, detalle: string): Explicacion => (t ? { titulo, que: t[0], cuando: t[1] } : { titulo, que: detalle });

/** «3 a 8», o «5» si siempre es lo mismo. */
export const entre = (d: { min: number; max: number }): string => (d.min === d.max ? String(d.min) : `de ${d.min} a ${d.max}`);

/** De dónde sale el número, contado paso a paso. */
export function cuentasDe(p: Pronostico | null, blanco: string): string | undefined {
  if (!p) return undefined;
  const dano = p.dano ? ` le quitas ${entre(p.dano)} de vida` : "";
  const veces = p.golpes > 1 ? ` Lo haces ${p.golpes} veces.` : "";
  switch (p.tipo) {
    case "ataque": {
      const dos = p.ventaja === 1 ? ` Tiras dos dados y te quedas con el mejor (${lista(p.motivos)}).` : p.ventaja === -1 ? ` Tiras dos dados y te quedas con el peor (${lista(p.motivos)}).` : "";
      return `Tiras un dado de 20 caras y sumas ${sig(p.suma)}. La armadura de ${blanco} es ${p.contra}, así que necesitas sacar ${p.numero === 20 ? "un 20" : `${p.numero} o más`}.${dos} Sale ${porCiento(p.prob)} de cada 100 veces. Si aciertas,${dano || " funciona"}.${veces}`;
    }
    case "resiste":
      return `Aquí no tiras tú: ${blanco} intenta resistirse con ${nombreCar(p.car!)} y tiene que llegar a ${p.contra}. No lo consigue ${porCiento(p.prob)} de cada 100 veces. Entonces${dano || " le afecta"}.${p.varios ? " Alcanza a todos los enemigos." : ""}`;
    case "seguro":
      return `No puede fallar:${dano}.`;
    case "cura":
      return `Recuperas ${entre(p.dano!)} puntos de vida.`;
  }
}

const CUANDO_CONJURO = {
  ataque: "Para hacer daño desde lejos.",
  salvacion: "Contra enemigos con mucha armadura: aquí la armadura no les sirve.",
  dardos: "Para rematar a un enemigo que está a punto de caer.",
  cura: "Cuando te falta bastante vida.",
  temporales: "Antes de la pelea o al empezar: son puntos de vida de regalo que se gastan antes que los tuyos.",
  efecto: "Al principio de la pelea, para aprovecharlo más turnos.",
} as const;

export function explicarBoton(b: Boton<string>, p: Pronostico | null, blanco: string): Explicacion {
  const cuentas = cuentasDe(p, blanco);
  if (b.tipo === "ataque") return { titulo: b.nombre, que: b.ref === "desarmado" ? "Atacas con los puños, a patadas o a cabezazos." : `Atacas a un enemigo con ${/^bestia:/.test(b.ref ?? "") ? "tus armas de animal" : "esta arma"}.`, cuando: "Se puede usar siempre: no gasta nada.", cuentas };
  if (b.tipo === "conjuro") {
    const c = conjuro(b.ref);
    if (!c || b.nombre.startsWith("Pasar")) return { titulo: b.nombre, que: "Tu conjuro pasa a otro enemigo, ahora que el primero ha caído.", cuando: "Siempre: no gasta nada." };
    const efecto = c.mec?.t === "efecto" && c.mec.efecto !== "castigo" ? ` ${EFECTOS[c.mec.efecto]}` : "";
    const deja = c.mec && "condicion" in c.mec && c.mec.condicion ? ` Lo deja ${minuscula(condicion(c.mec.condicion)!.nombre)}: ${minuscula(sobreEnemigo(c.mec.condicion))}` : "";
    const precio = c.nivel === 0 ? "Es un truco: puedes lanzarlo todas las veces que quieras." : b.niveles?.[0] === 0 ? "Ahora tienes un uso gratis." : "Gasta un espacio de conjuro.";
    return {
      titulo: b.nombre,
      que: `${c.texto}${efecto}${deja}`,
      cuando: `${c.mec ? CUANDO_CONJURO[c.mec.t] : "No sirve para hacer daño, pero puede cambiar la situación. El narrador cuenta lo que consigues."} ${precio}${c.conc ? " Pide concentración: si te hieren, puedes perderlo, y solo puedes mantener uno así." : ""}`,
      cuentas,
    };
  }
  const t = (ACCIONES as Record<string, [string, string]>)[b.tipo];
  const x = (ADICIONALES as Record<string, [string, string]>)[b.tipo];
  // «Esconderte» puede ser las dos cosas: la adicional es la que va en el grupo de rasgos.
  return { ...deTabla(b.nombre, b.tipo === "esconderse" && b.grupo === "rasgo" ? x : (t ?? x), b.detalle), cuentas };
}

export const explicarExtra = (x: { id: string; nombre: string; detalle: string }): Explicacion => deTabla(x.nombre, EXTRAS[x.id], x.detalle);
export const explicarReaccion = (x: { id: string; nombre: string; detalle: string }): Explicacion => deTabla(x.nombre, REACCIONES[x.id], x.detalle);

/** Qué te supone a ti que un enemigo esté así. */
export function sobreEnemigo(id: string): string {
  const c = condicion(id);
  if (!c) return "";
  const l = [
    c.incapacita && "no puede hacer nada",
    c.leAtacanConVentaja && "es más fácil darle",
    c.criticos && "de cerca, todos tus golpes hacen el doble de daño",
    c.atacaConDesventaja && "le cuesta más acertarte",
    c.oculto && "te cuesta más darle",
  ].filter((x) => typeof x === "string");
  return l.length ? `${lista(l)}.`.replace(/^./, (x) => x.toLocaleUpperCase("es")) : "Le estorba, pero puede seguir peleando.";
}

export function explicarCondicion(id: string, enemigo?: string): Explicacion {
  const c = condicion(id);
  const salida: Record<string, string> = { derribado: "Te levantas tú solo en cuanto te toca: no te estorba para atacar ahora." };
  return { titulo: c?.nombre ?? id, que: enemigo ? `${enemigo} está así: ${minuscula(sobreEnemigo(id))}` : `${c?.texto ?? ""} Atacar con ventaja es tirar dos dados y quedarte con el mejor; con desventaja, con el peor.`, ...(!enemigo && salida[id] ? { nota: salida[id] } : {}) };
}

export function explicarEnemigo(e: Enemigo): Explicacion {
  const m = monstruo(e.perfil);
  const at = m ? Object.values(m.ataques) : [];
  return {
    titulo: e.nombre,
    que: `${m ? `Su armadura es ${m.ca}: es el número al que tienen que llegar tus ataques.` : ""} Las cuatro barras son la vida que le queda, a ojo.${at.length ? ` Ataca con ${lista(at.map((x) => `${x.nombre.toLocaleLowerCase("es")} (${nombreDano(x.tipo)})`))}.` : ""}`,
    ...(e.condiciones.length ? { nota: `Ahora está ${lista(e.condiciones.map((c) => minuscula(condicion(c.id)?.nombre ?? c.id)))}: ${minuscula(lista([...new Set(e.condiciones.map((c) => sobreEnemigo(c.id).replace(/\.$/, "")))].map(minuscula)))}.` } : {}),
  };
}

// ---------- Cómo funciona y palabras ----------

export const PASOS: [titulo: string, texto: string][] = [
  ["Eliges a quién y qué haces", "En cada turno tienes una acción: atacar, lanzar un conjuro, esquivar o huir. Algunos personajes tienen además una acción adicional, más pequeña."],
  ["Tiras el dado", "Un dado de 20 caras más lo que sabes hacer. Si llegas a la armadura del enemigo, le das y le quitas vida."],
  ["Les toca a ellos", "Los enemigos que siguen en pie te atacan. Si tienes una reacción activada, salta sola. Después vuelve a ser tu turno, con todo listo otra vez."],
];

export const PALABRAS = {
  vida: ["Vida", "Los puntos de golpe. Si llegas a 0, caes. Se recupera con conjuros, pociones o descansando."],
  armadura: ["Armadura (CA)", "Lo difícil que es darte. Quien te ataca tiene que llegar a ese número con su dado. Cuanto más alta, mejor."],
  accion: ["Acción", "Lo principal que haces en tu turno. Tienes una, y vuelve cada turno."],
  adicional: ["Acción adicional", "Algo rápido que puedes añadir a tu acción en el mismo turno. Es opcional, y solo existe si tu clase, un conjuro o un objeto te la da."],
  reaccion: ["Reacción", "Algo que haces cuando no es tu turno, normalmente para defenderte. Déjala activada y saltará sola cuando haga falta. Una por turno."],
  espacios: ["Espacios de conjuro", "La energía para tus conjuros fuertes. Cada uno gasta un espacio. Vuelven cuando duermes una noche, y a algunas clases, con un descanso corto."],
  truco: ["Truco", "Un conjuro sencillo que no gasta nada. Puedes lanzarlo siempre."],
  ventaja: ["Ventaja y desventaja", "Con ventaja tiras dos dados y te quedas con el mejor. Con desventaja, con el peor. Si tienes las dos, se anulan."],
  salvacion: ["Salvación", "Una tirada para resistir algo que te hacen: apartarte de unas llamas, aguantar un veneno. Los enemigos también las hacen contra tus conjuros."],
  critico: ["Crítico y pifia", "Si el dado saca un 20, aciertas seguro y tiras el doble de dados de daño. Si saca un 1, fallas seguro."],
  iniciativa: ["Iniciativa", "La tirada del principio, que decide quién actúa antes."],
  concentracion: ["Concentración", "Algunos conjuros duran mientras te concentras. Solo puedes mantener uno, y si te hieren puedes perderlo."],
  competencia: ["Competencia", "Un número que sumas en lo que tu personaje sabe hacer. Sube con el nivel."],
  dificultad: ["Dificultad (CD)", "El número al que hay que llegar para que algo salga bien: 10 es fácil, 15 normal y 20 difícil."],
  dados: ["1d6, 2d8…", "El primer número dice cuántos dados se tiran y el segundo, cuántas caras tienen. 2d8 son dos dados de ocho caras."],
  temporales: ["Vida temporal", "Puntos de vida de regalo. Se gastan antes que los tuyos y no se curan."],
  descanso: ["Descanso corto y largo", "El corto dura una hora y cura un poco. El largo es dormir toda la noche y lo recupera todo. En combate no puedes descansar."],
  inspiracion: ["Inspiración heroica", "Un premio que te deja repetir una tirada que ha salido mal."],
} as const satisfies Record<string, readonly [string, string]>;
export type Palabra = keyof typeof PALABRAS;
export const explicarPalabra = (id: Palabra): Explicacion => ({ titulo: PALABRAS[id][0], que: PALABRAS[id][1] });
