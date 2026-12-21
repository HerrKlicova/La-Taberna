import { z } from "zod";
import { ErrorReglas } from "../tipos.js";
import {
  bonoCompetencia,
  CAR_DE_HAB,
  condicion,
  ESPACIOS,
  esHab,
  IDS_CAR,
  IDS_HAB,
  MATRIZ,
  mod,
  NIVEL_MAX,
  nivelPorPx,
  TIPOS_DANO,
  type Car,
  type Hab,
  type TipoDano,
} from "./datos/base.js";
import { clase, ESTILOS, INVOCACIONES, N_INVOCACIONES, ORDENES, type Clase, type IdClase, type Rasgo } from "./datos/clases.js";
import { conjuro, conjurosDe, type IdEfecto } from "./datos/conjuros.js";
import { arma, armadura, reconocer, type Arma } from "./datos/equipo.js";
import { monstruo } from "./datos/monstruos.js";
import { especie, INICIADO, trasfondo, type IdDote } from "./datos/origenes.js";

// La ficha de quinta edición: cómo se guarda, cómo se crea y todo lo que se
// calcula a partir de ella (CA, ataques, salvaciones, CD de conjuros…).

export const TIPOS_OBJETO = ["arma", "armadura", "consumible", "objeto"] as const;

export const esquemaObjeto = z.object({
  nombre: z.string().min(1).max(80),
  tipo: z.enum(TIPOS_OBJETO),
  detalle: z.string().max(160).default(""),
  cantidad: z.number().int().min(1).default(1),
  equipado: z.boolean().default(false),
  /** Arma, armadura o poción del reglamento a la que equivale. */
  ref: z.string().nullable().default(null),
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

export const esquemaEnemigo = z.object({
  id: z.string(),
  nombre: z.string(),
  perfil: z.string(),
  pg: z.number().int(),
  pgMax: z.number().int(),
  iniciativa: z.number(),
  condiciones: z.array(z.object({ id: z.string(), /** CD y característica para librarse al final de su turno. */ cd: z.number().optional(), car: z.enum(IDS_CAR).optional(), /** Se acaba si el personaje pierde la concentración. */ conc: z.boolean().optional(), /** Termina al empezar el siguiente turno del personaje. */ breve: z.boolean().optional() })),
  /** Marcas de un turno: delatado, estorbado, perdición… */
  marcas: z.array(z.string()),
  gastados: z.array(z.string()),
  /** vivo, muerto, huido o rendido. */
  estado: z.enum(["vivo", "muerto", "huido", "rendido"]),
});
export type Enemigo = z.infer<typeof esquemaEnemigo>;

export const esquemaCombate = z.object({
  ronda: z.number().int(),
  /** Iniciativa del personaje; null mientras no se haya tirado. */
  iniciativa: z.number().nullable(),
  sorpresa: z.enum(["", "jugador", "enemigos"]),
  enemigos: z.array(esquemaEnemigo),
});
export type Combate = z.infer<typeof esquemaCombate>;

export const esquemaEfecto = z.object({
  id: z.string(),
  nombre: z.string(),
  dura: z.enum(["combate", "larga", "turno"]),
  conc: z.boolean(),
  /** Enemigo al que afecta, característica elegida o nivel con que se lanzó. */
  objetivo: z.string().nullable().default(null),
  nivel: z.number().int().default(1),
  usos: z.number().int().nullable().default(null),
});
export type Efecto = z.infer<typeof esquemaEfecto>;

const lista = z.array(z.string());

export const esquemaFicha = z.object({
  clase: z.string(),
  especie: z.string(),
  linaje: z.string().nullable(),
  trasfondo: z.string(),
  nivel: z.number().int().min(1),
  px: z.number().int().min(0),
  caracteristicas: z.object(Object.fromEntries(IDS_CAR.map((c) => [c, z.number().int().min(1).max(30)])) as Record<Car, z.ZodNumber>),
  competencias: z.array(z.enum(IDS_HAB)),
  pericias: z.array(z.enum(IDS_HAB)),
  dotes: lista,
  estilo: z.string().nullable(),
  orden: z.string().nullable(),
  invocaciones: lista,
  maestrias: lista,
  trucos: lista,
  preparados: lista,
  /** Siempre preparados por especie, subclase, dote o rasgo. */
  siempre: lista,
  pg: z.number().int().min(0),
  pgMax: z.number().int().min(1),
  pgTemporales: z.number().int().min(0),
  dadosGolpe: z.number().int().min(0),
  /** Espacios gastados por nivel de conjuro (1 a 3). */
  espaciosGastados: z.array(z.number().int().min(0)).length(3),
  /** Usos gastados de cada rasgo o conjuro gratuito. */
  gastados: z.record(z.string(), z.number().int().min(0)),
  inspiracion: z.boolean(),
  /** Dinero en piezas de cobre (100 = 1 de oro). */
  cobre: z.number().int().min(0),
  inventario: z.array(esquemaObjeto),
  misiones: z.array(esquemaMision),
  condiciones: lista,
  efectos: z.array(esquemaEfecto),
  /** Bestia en la que está convertido. */
  forma: z.string().nullable(),
  muerte: z.object({ exitos: z.number().int(), fallos: z.number().int(), estable: z.boolean() }).nullable(),
  muerto: z.boolean(),
  combate: esquemaCombate.nullable(),
  /** Salvación que el director ha dejado pendiente para el próximo turno. */
  salvacion: z.object({ car: z.enum(IDS_CAR), cd: z.number().int(), motivo: z.string(), dano: z.string(), tipo: z.enum(TIPOS_DANO), mitad: z.boolean(), condicion: z.string() }).nullable(),
  /** Un descanso largo al día. */
  descansado: z.boolean(),
});
export type Ficha5e = z.infer<typeof esquemaFicha>;

// ---------- Cálculos ----------

/** Efectos que vienen de rasgos y maniobras, no de conjuros. */
export type EfectoRasgo = "furia" | "esquivar" | "arma_sagrada" | "hechiceria" | "temerario" | "escondido" | "punteria" | "forma_grande" | "vuelo_draconico";

export const modDe = (f: Ficha5e, c: Car): number => mod(caracteristica(f, c));
/** Puntuación actual: en forma salvaje, las físicas son las de la bestia. */
export function caracteristica(f: Ficha5e, c: Car): number {
  const m = f.forma && (c === "fue" || c === "des" || c === "con") ? monstruo(f.forma) : undefined;
  return m ? m.car[c] : f.caracteristicas[c];
}
export const competencia = (f: Ficha5e): number => bonoCompetencia(f.nivel);
export const tieneEfecto = (f: Ficha5e, id: IdEfecto | EfectoRasgo): Efecto | undefined => f.efectos.find((e) => e.id === id);

export function rasgosDe(f: Ficha5e): Rasgo[] {
  const c = clase(f.clase);
  return [...c.rasgos, ...(f.nivel >= 3 ? c.subclase.rasgos : [])].filter((r) => r.nivel <= f.nivel).sort((a, b) => a.nivel - b.nivel);
}
export const tieneRasgo = (f: Ficha5e, id: string): boolean => rasgosDe(f).some((r) => r.id === id);
export const tieneEspecial = (f: Ficha5e, id: string): boolean => especie(f.especie).rasgos.some((r) => r.id === id && (r.nivel ?? 1) <= f.nivel);

/** Usos máximos de un rasgo, de un don de especie o de un conjuro gratuito. */
export function usosMax(f: Ficha5e, id: string): number {
  if (id === "inspiracion_bardica") return Math.max(1, modDe(f, "car"));
  if (id === "aliento" || id === "afinidad_piedra" || id === "subidon" || id.startsWith("gigante")) return competencia(f);
  if (id === "aguante" || id === "vuelo_draconico" || id === "forma_grande") return 1;
  if (id.startsWith("gratis:")) return id === "gratis:hablar_animales" && f.linaje === "gnomo_bosque" ? competencia(f) : 1;
  return rasgosDe(f).find((r) => r.id === id)?.usos?.[f.nivel] ?? 0;
}
export const usosQuedan = (f: Ficha5e, id: string): number => Math.max(0, usosMax(f, id) - (f.gastados[id] ?? 0));

export interface ModHabilidad {
  total: number;
  car: Car;
  modCar: number;
  comp: number;
  otros: number;
}

const FURIA_FUERZA: Hab[] = ["acrobacias", "intimidacion", "percepcion", "sigilo", "supervivencia"];

export function habilidad(f: Ficha5e, h: Hab): ModHabilidad {
  const pb = competencia(f);
  const primigenio = tieneEfecto(f, "furia") && tieneRasgo(f, "conocimiento_primigenio") && FURIA_FUERZA.includes(h) && modDe(f, "fue") > modDe(f, CAR_DE_HAB[h]);
  const car: Car = primigenio ? "fue" : CAR_DE_HAB[h];
  const comp = f.pericias.includes(h) ? pb * 2 : f.competencias.includes(h) ? pb : tieneRasgo(f, "aprendiz") ? Math.floor(pb / 2) : 0;
  let otros = 0;
  const sab = Math.max(1, modDe(f, "sab"));
  if (f.orden === "taumaturgo" && (h === "arcanos" || h === "religion")) otros += sab;
  if (f.orden === "mago" && (h === "arcanos" || h === "naturaleza")) otros += sab;
  if (h === "sigilo" && tieneEfecto(f, "sin_rastro")) otros += 10;
  const modCar = modDe(f, car);
  return { total: modCar + comp + otros, car, modCar, comp, otros };
}

export function salvacion(f: Ficha5e, c: Car): ModHabilidad {
  const comp = clase(f.clase).salvaciones.includes(c) ? competencia(f) : 0;
  const modCar = modDe(f, c);
  return { total: modCar + comp, car: c, modCar, comp, otros: 0 };
}

export const pasiva = (f: Ficha5e, h: Hab): number => 10 + habilidad(f, h).total;

export const armaduraPuesta = (f: Ficha5e) => f.inventario.filter((o) => o.tipo === "armadura" && o.equipado).map((o) => armadura(o.ref)).find((a) => a && a.categoria !== "escudo");
export const escudoPuesto = (f: Ficha5e): boolean => f.inventario.some((o) => o.tipo === "armadura" && o.equipado && armadura(o.ref)?.categoria === "escudo");
/** Competencia con la armadura: sin ella, desventaja en Fuerza y Destreza y no se lanzan conjuros. */
export function sabeLlevar(f: Ficha5e): boolean {
  const cats = new Set(clase(f.clase).armaduras);
  if (f.orden === "protector") cats.add("pesada");
  if (f.orden === "guardian") cats.add("media");
  const a = armaduraPuesta(f);
  return (!a || cats.has(a.categoria)) && (!escudoPuesto(f) || cats.has("escudo"));
}

export function claseArmadura(f: Ficha5e): { total: number; detalle: string } {
  const des = modDe(f, "des");
  const partes: string[] = [];
  let ca: number;
  const bestia = f.forma ? monstruo(f.forma) : undefined;
  const a = armaduraPuesta(f);
  const escudo = !bestia && escudoPuesto(f);
  if (bestia) {
    ca = bestia.ca;
    partes.push(bestia.nombre);
  } else if (a) {
    ca = a.ca + (a.categoria === "ligera" ? des : a.categoria === "media" ? Math.min(2, des) : 0);
    partes.push(a.nombre);
    if (f.estilo === "defensa") {
      ca += 1;
      partes.push("estilo de defensa");
    }
  } else {
    const opciones: [number, string][] = [[10 + des, "sin armadura"]];
    if (tieneRasgo(f, "defensa_barbaro")) opciones.push([10 + des + modDe(f, "con"), "defensa sin armadura"]);
    if (tieneRasgo(f, "defensa_monje") && !escudo) opciones.push([10 + des + modDe(f, "sab"), "defensa sin armadura"]);
    if (tieneRasgo(f, "resistencia_draconica")) opciones.push([10 + des + modDe(f, "car"), "escamas dracónicas"]);
    if (tieneEfecto(f, "armadura_mago")) opciones.push([13 + des, "armadura de mago"]);
    const mejor = opciones.sort((x, y) => y[0] - x[0])[0]!;
    ca = mejor[0];
    partes.push(mejor[1]);
  }
  if (escudo) {
    ca += 2;
    partes.push("escudo");
  }
  if (tieneEfecto(f, "piel_corteza") && ca < 17) {
    ca = 17;
    partes.push("piel de corteza");
  }
  if (tieneEfecto(f, "escudo_fe")) {
    ca += 2;
    partes.push("escudo de la fe");
  }
  if (tieneEfecto(f, "acelerado")) {
    ca += 2;
    partes.push("acelerado");
  }
  return { total: ca, detalle: partes.join(", ") };
}

export function velocidad(f: Ficha5e): number {
  let v = especie(f.especie).velocidad;
  if (f.linaje === "elfo_bosques") v = 10.5;
  if (tieneRasgo(f, "movimiento_monje") && !armaduraPuesta(f) && !escudoPuesto(f)) v += 3;
  if (tieneRasgo(f, "mov_rapido") && armaduraPuesta(f)?.categoria !== "pesada") v += 3;
  const a = armaduraPuesta(f);
  if (a?.fuerza && f.caracteristicas.fue < a.fuerza) v -= 3;
  return v;
}

export function iniciativa(f: Ficha5e): number {
  return modDe(f, "des") + (f.dotes.includes("alerta") ? competencia(f) : 0);
}

export function resistencias(f: Ficha5e): TipoDano[] {
  const e = especie(f.especie);
  const r = new Set<TipoDano>(e.resistencias ?? []);
  const l = e.linajes?.opciones.find((x) => x.id === f.linaje);
  if (l?.resistencia) r.add(l.resistencia);
  if (tieneEfecto(f, "furia")) for (const t of ["contundente", "cortante", "perforante"] as const) r.add(t);
  return [...r];
}

// ---------- Ataques ----------

export interface Ataque {
  /** "arma:<n>" con el índice en el inventario, "desarmado" o "bestia:<id>". */
  id: string;
  nombre: string;
  bono: number;
  dano: string;
  tipo: TipoDano;
  distancia: boolean;
  /** Se puede usar para un ataque furtivo. */
  sutil: boolean;
  ligera: boolean;
  dosManos: boolean;
  /** Usa Fuerza (furia, ataque temerario). */
  fuerza: boolean;
  maestria: Arma["maestria"] | null;
  modCar: number;
  equipada: boolean;
}

export const dadoMarcial = (f: Ficha5e): string => (f.nivel >= 5 ? "1d8" : "1d6");
const conSigno = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `${n}` : "");

export function sabeUsar(f: Ficha5e, a: Arma): boolean {
  if (!a.marcial) return true;
  const c = clase(f.clase).armas;
  if (c === "todas" || f.orden === "protector" || f.orden === "guardian") return true;
  if (c === "ligeras") return a.props.includes("ligera") && !a.props.includes("distancia");
  if (c === "sutiles_ligeras") return a.props.includes("ligera") || a.props.includes("sutil");
  return false;
}

export function ataques(f: Ficha5e): Ataque[] {
  const pb = competencia(f);
  const bestia = f.forma ? monstruo(f.forma) : undefined;
  if (bestia) {
    return Object.entries(bestia.ataques)
      .filter(([, a]) => a.bono !== null)
      .map(([id, a]) => ({ id: `bestia:${id}`, nombre: a.nombre, bono: a.bono!, dano: a.dano, tipo: a.tipo, distancia: false, sutil: false, ligera: false, dosManos: false, fuerza: true, maestria: null, modCar: 0, equipada: true }));
  }
  const fue = modDe(f, "fue");
  const des = modDe(f, "des");
  const marcial = tieneRasgo(f, "artes_marciales") && !armaduraPuesta(f) && !escudoPuesto(f);
  const libre = !escudoPuesto(f);
  const lista: Ataque[] = [];
  f.inventario.forEach((o, i) => {
    if (o.tipo !== "arma") return;
    const a = arma(o.ref);
    if (!a) {
      // Arma improvisada o que el reglamento no recoge.
      lista.push({ id: `arma:${i}`, nombre: o.nombre, bono: fue + pb, dano: `1d6${conSigno(fue)}`, tipo: "contundente", distancia: false, sutil: false, ligera: false, dosManos: false, fuerza: true, maestria: null, modCar: fue, equipada: o.equipado });
      return;
    }
    const distancia = a.props.includes("distancia");
    const deMonje = marcial && !distancia && (!a.marcial || a.props.includes("ligera"));
    const magica = tieneEfecto(f, "shillelagh") && (a.id === "baston" || a.id === "garrote") ? carConjuros(f) : null;
    const usaDes = distancia || ((a.props.includes("sutil") || deMonje) && des > fue);
    let m = usaDes ? des : fue;
    let dado = !distancia && a.dano2 && libre ? a.dano2 : a.dano;
    if (deMonje && caras(dado) < caras(dadoMarcial(f))) dado = dadoMarcial(f);
    if (magica && modDe(f, magica) >= m) {
      m = modDe(f, magica);
      dado = "1d8";
    }
    const mas = tieneEfecto(f, "arma_magica") && o.equipado ? 1 : 0;
    lista.push({
      id: `arma:${i}`,
      nombre: o.nombre,
      bono: m + (sabeUsar(f, a) ? pb : 0) + (distancia && f.estilo === "arqueria" ? 2 : 0) + mas,
      dano: `${dado}${conSigno(m + mas)}`,
      tipo: a.tipo,
      distancia,
      sutil: a.props.includes("sutil") || distancia,
      ligera: a.props.includes("ligera"),
      dosManos: a.props.includes("a_dos_manos") || (a.props.includes("versatil") && libre),
      fuerza: !usaDes && !magica,
      maestria: f.maestrias.includes(a.id) ? a.maestria : null,
      modCar: m,
      equipada: o.equipado,
    });
  });
  const m = marcial ? Math.max(fue, des) : fue;
  lista.push({
    id: "desarmado",
    nombre: "Golpe sin armas",
    bono: m + pb,
    dano: marcial ? `${dadoMarcial(f)}${conSigno(m)}` : `${Math.max(1, 1 + fue)}`,
    tipo: "contundente",
    distancia: false,
    sutil: false,
    ligera: false,
    dosManos: false,
    fuerza: !marcial || fue >= des,
    maestria: null,
    modCar: m,
    equipada: false,
  });
  return lista.sort((a, b) => Number(b.equipada) - Number(a.equipada));
}
const caras = (d: string): number => {
  const m = /(\d*)d(\d+)/.exec(d);
  return m ? Number(m[1] || 1) * Number(m[2]) : 0;
};

export const golpesPorAtaque = (f: Ficha5e): number => (tieneRasgo(f, "ataque_extra") ? 2 : 1);

// ---------- Conjuros ----------

/** Característica con la que lanza: la de su clase o, si no tiene, la mejor de las mentales. */
export function carConjuros(f: Ficha5e): Car {
  const c = clase(f.clase).conjuros;
  if (c) return c.car;
  return (["int", "sab", "car"] as Car[]).sort((a, b) => f.caracteristicas[b] - f.caracteristicas[a])[0]!;
}
export const cdConjuros = (f: Ficha5e): number => 8 + competencia(f) + modDe(f, carConjuros(f)) + (tieneEfecto(f, "hechiceria") ? 1 : 0);
export const ataqueConjuros = (f: Ficha5e): number => competencia(f) + modDe(f, carConjuros(f));

export function espacios(f: Ficha5e): { nivel: number; max: number; quedan: number }[] {
  const t = clase(f.clase).conjuros?.tipo;
  if (!t) return [];
  return ESPACIOS[t][f.nivel]!.map((max, i) => ({ nivel: i + 1, max, quedan: Math.max(0, max - (f.espaciosGastados[i] ?? 0)) })).filter((e) => e.max > 0);
}
export const nivelMaxConjuro = (f: Ficha5e): number => Math.max(0, ...espacios(f).map((e) => e.nivel));

/** Todos los conjuros que puede lanzar, sin repetir. */
export const conjurosListos = (f: Ficha5e): string[] => [...new Set([...f.trucos, ...f.preparados, ...f.siempre])];

/** Conjuros que se lanzan sin gastar espacio: null si no, usos que quedan si sí. */
export function gratis(f: Ficha5e, id: string): { clave: string; quedan: number } | null {
  if ((id === "armadura_mago" && f.invocaciones.includes("armadura_sombras")) || (id === "falsa_vida" && f.invocaciones.includes("vigor_infernal")) || (id === "disfrazarse" && f.invocaciones.includes("mascara")) || (id === "imagen_silenciosa" && f.invocaciones.includes("visiones")))
    return { clave: "", quedan: 99 };
  if (id === "marca_cazador" && tieneRasgo(f, "enemigo_predilecto")) return { clave: "enemigo_predilecto", quedan: usosQuedan(f, "enemigo_predilecto") };
  if (id === "castigo_divino" && tieneRasgo(f, "castigo_paladin")) return { clave: "castigo_paladin", quedan: usosQuedan(f, "castigo_paladin") };
  if (dones(f).includes(id)) return { clave: `gratis:${id}`, quedan: usosQuedan(f, `gratis:${id}`) };
  return null;
}
/** Conjuros de especie o de dote, con un uso gratis al día. */
function dones(f: Ficha5e): string[] {
  const l = especie(f.especie).linajes?.opciones.find((x) => x.id === f.linaje);
  const de = Object.entries(l?.conjuros ?? {}).filter(([n]) => Number(n) <= f.nivel).map(([, id]) => id!);
  return [...de, ...f.dotes.map((d) => INICIADO[d as IdDote]?.conjuro).filter((x): x is string => !!x)];
}

/** Niveles de espacio con los que puede lanzar ahora un conjuro (vacío si no puede). 0 = sin gastar espacio. */
export function nivelesPara(f: Ficha5e, id: string): number[] {
  const c = conjuro(id);
  if (!c || !conjurosListos(f).includes(id)) return [];
  if (c.nivel === 0) return [0];
  const r: number[] = [];
  const g = gratis(f, id);
  // Como ritual (diez minutos más) no gasta nada, pero no cabe en un combate.
  if ((g && g.quedan > 0) || (c.ritual && !f.combate)) r.push(0);
  for (const e of espacios(f)) if (e.nivel >= c.nivel && e.quedan > 0) r.push(e.nivel);
  return r;
}

export const condicionesActivas = (f: Ficha5e) => f.condiciones.map(condicion).filter((c) => c !== undefined);

// ---------- Creación ----------

export const esquemaCreacion = z.object({
  clase: z.string(),
  especie: z.string(),
  linaje: z.string().nullable().default(null),
  trasfondo: z.string(),
  /** Reparto de la matriz estándar; si falta, el recomendado de la clase. */
  caracteristicas: z.record(z.string(), z.number().int()).nullable().default(null),
  /** Mejoras del trasfondo: +2 y +1, o +1 a las tres. */
  mejoras: z.record(z.string(), z.number().int()).nullable().default(null),
  habilidades: lista.default([]),
  pericias: lista.default([]),
  /** Dote extra de los humanos. */
  dote: z.string().nullable().default(null),
  estilo: z.string().nullable().default(null),
  orden: z.string().nullable().default(null),
  invocaciones: lista.default([]),
  trucos: lista.default([]),
  conjuros: lista.default([]),
  equipo: z.number().int().min(0).default(0),
});
export type Creacion = z.input<typeof esquemaCreacion>;

export { ErrorReglas };

export const repartoRecomendado = (c: Clase): Record<Car, number> => Object.fromEntries(c.prioridad.map((x, i) => [x, MATRIZ[i]!])) as Record<Car, number>;

/** +2 y +1 en las que más le sirven a la clase, de las que permite el trasfondo. */
export function mejorasRecomendadas(c: Clase, t: string): Partial<Record<Car, number>> {
  const orden = c.prioridad.filter((x) => trasfondo(t).caracteristicas.includes(x));
  return { [orden[0]!]: 2, [orden[1]!]: 1 };
}

/** Completa una lista elegida con recomendaciones, sin repetir ni salirse de lo permitido. */
function completar(elegidos: string[], recomendados: string[], validos: string[], n: number, que: string): string[] {
  const malos = elegidos.filter((x) => !validos.includes(x));
  if (malos.length) throw new ErrorReglas(`${que} no permitido: ${malos.join(", ")}.`);
  const u = [...new Set(elegidos)];
  if (u.length > n) throw new ErrorReglas(`Has elegido demasiado en «${que}»: el máximo es ${n}.`);
  for (const r of [...recomendados, ...validos]) if (u.length < n && validos.includes(r) && !u.includes(r)) u.push(r);
  return u;
}

/** Cuántas habilidades elige, además de las del trasfondo, y entre cuáles. */
export function habilidadesElegibles(e: { clase: string; especie: string; trasfondo: string; dote: string | null }): { deClase: { n: number; lista: Hab[] }; libres: number; fijas: Hab[] } {
  const c = clase(e.clase);
  const t = trasfondo(e.trasfondo);
  const dotes = [t.dote as string, ...(e.especie === "humano" ? [e.dote ?? "habilidoso"] : [])];
  return {
    fijas: t.habilidades,
    deClase: { n: c.nHabilidades, lista: c.habilidades.filter((h) => !t.habilidades.includes(h)) },
    libres: (e.especie === "humano" ? 1 : 0) + (e.especie === "elfo" ? 1 : 0) + dotes.filter((d) => d === "habilidoso").length * 3,
  };
}

/** Competencias finales: valida las elegidas y completa con las recomendadas. */
function repartirHabilidades(e: z.output<typeof esquemaCreacion>, dote: string | null): Hab[] {
  const c = clase(e.clase);
  const h = habilidadesElegibles({ ...e, dote });
  const elegidas = [...new Set(e.habilidades)].filter((x) => !h.fijas.includes(x as Hab));
  if (elegidas.some((x) => !esHab(x))) throw new ErrorReglas("Hay una habilidad que no existe.");
  const total = h.deClase.n + h.libres;
  if (elegidas.length > total) throw new ErrorReglas(`Has elegido demasiadas habilidades: el máximo es ${total}.`);
  // Las que no son de la clase tienen que caber en las libres.
  if (elegidas.filter((x) => !h.deClase.lista.includes(x as Hab)).length > h.libres) throw new ErrorReglas("Has elegido habilidades que tu clase no enseña.");
  const r = [...elegidas] as Hab[];
  const utiles: Hab[] = ["percepcion", "perspicacia", "investigacion", "persuasion", "supervivencia", "medicina", "sigilo", "atletismo"];
  for (const x of [...c.recomendadas, ...h.deClase.lista]) if (r.filter((y) => h.deClase.lista.includes(y)).length < h.deClase.n && r.length < total && !r.includes(x) && h.deClase.lista.includes(x)) r.push(x);
  for (const x of [...utiles, ...IDS_HAB]) if (r.length < total && !r.includes(x) && !h.fijas.includes(x)) r.push(x);
  return [...h.fijas, ...r];
}

export const objetoDe = (nombre: string, tipo: Objeto["tipo"], ref: string | null, cantidad = 1, detalle = ""): Objeto => ({ nombre, tipo, detalle, cantidad, equipado: false, ref });

export function nombreRef(ref: string): string {
  return arma(ref)?.nombre ?? armadura(ref)?.nombre ?? ref;
}

/** Pone lo mejor que lleva: armadura, escudo si va con arma a una mano, y un arma. */
export function equiparPorDefecto(f: Ficha5e): void {
  for (const o of f.inventario) o.equipado = false;
  const monje = f.clase === "monje";
  const puede = (ref: string | null) => {
    const a = armadura(ref);
    if (!a || monje) return false;
    const cats: string[] = [...clase(f.clase).armaduras, ...(f.orden === "protector" ? ["pesada"] : []), ...(f.orden === "guardian" ? ["media"] : [])];
    return cats.includes(a.categoria);
  };
  const cuerpo = f.inventario.filter((o) => o.tipo === "armadura" && puede(o.ref) && armadura(o.ref)!.categoria !== "escudo").sort((a, b) => armadura(b.ref)!.ca - armadura(a.ref)!.ca)[0];
  if (cuerpo) cuerpo.equipado = true;
  const armas = f.inventario.filter((o) => o.tipo === "arma" && arma(o.ref) && sabeUsar(f, arma(o.ref)!));
  const valor = (o: Objeto) => {
    const a = arma(o.ref)!;
    const m = a.props.includes("distancia") ? modDe(f, "des") - 1 : a.props.includes("sutil") || monje ? Math.max(modDe(f, "des"), modDe(f, "fue")) : modDe(f, "fue");
    return caras(a.dano) / 2 + m * 2;
  };
  const mejor = armas.sort((a, b) => valor(b) - valor(a))[0];
  if (mejor) mejor.equipado = true;
  const escudo = f.inventario.find((o) => puede(o.ref) && armadura(o.ref)!.categoria === "escudo");
  if (escudo && !arma(mejor?.ref)?.props.includes("a_dos_manos")) escudo.equipado = true;
}

/** Conjuros que siempre tiene preparados a su nivel. */
export function siemprePreparados(f: Pick<Ficha5e, "clase" | "nivel" | "especie" | "linaje" | "dotes" | "invocaciones">): string[] {
  const c = clase(f.clase);
  const s = new Set<string>();
  if (f.nivel >= 3) for (const [n, l] of Object.entries(c.subclase.conjuros ?? {})) if (Number(n) <= f.nivel) l.forEach((x) => s.add(x));
  if (f.clase === "explorador") s.add("marca_cazador");
  if (f.clase === "paladin" && f.nivel >= 2) s.add("castigo_divino");
  if (f.clase === "druida") s.add("hablar_animales");
  const l = especie(f.especie).linajes?.opciones.find((x) => x.id === f.linaje);
  for (const [n, id] of Object.entries(l?.conjuros ?? {})) if (Number(n) <= f.nivel) s.add(id!);
  for (const d of f.dotes) if (INICIADO[d as IdDote]) s.add(INICIADO[d as IdDote]!.conjuro);
  const porInvocacion: Record<string, string> = { armadura_sombras: "armadura_mago", vigor_infernal: "falsa_vida", mascara: "disfrazarse", visiones: "imagen_silenciosa" };
  for (const i of f.invocaciones) if (porInvocacion[i]) s.add(porInvocacion[i]);
  return [...s];
}

export function pgMaximos(f: Pick<Ficha5e, "clase" | "nivel" | "especie" | "caracteristicas">): number {
  const c = clase(f.clase);
  const con = mod(f.caracteristicas.con);
  let pg = Math.max(1, c.dado + con);
  for (let n = 2; n <= f.nivel; n++) pg += Math.max(1, c.dado / 2 + 1 + con);
  if (f.especie === "enano") pg += f.nivel;
  if (f.clase === "hechicero" && f.nivel >= 3) pg += f.nivel;
  return pg;
}

export function crearFicha(entrada: unknown): Ficha5e {
  const e = esquemaCreacion.parse(entrada);
  const c = clase(e.clase);
  const esp = especie(e.especie);
  const t = trasfondo(e.trasfondo);
  const linaje = esp.linajes ? (esp.linajes.opciones.find((l) => l.id === e.linaje) ?? esp.linajes.opciones[0]!) : null;

  const base = (e.caracteristicas as Record<Car, number> | null) ?? repartoRecomendado(c);
  const orden = (l: number[]) => [...l].sort((a, b) => b - a).join();
  if (orden(IDS_CAR.map((x) => base[x] ?? 0)) !== orden([...MATRIZ])) throw new ErrorReglas(`Reparte ${MATRIZ.join(", ")} entre las seis características, sin repetir.`);
  const mejoras = (e.mejoras as Partial<Record<Car, number>> | null) ?? mejorasRecomendadas(c, t.id);
  const vm = Object.entries(mejoras).filter(([, v]) => v);
  if (vm.some(([k]) => !t.caracteristicas.includes(k as Car)) || !["2,1", "1,1,1"].includes(orden(vm.map(([, v]) => v!)))) throw new ErrorReglas("Las mejoras del trasfondo son +2 y +1, o +1 a las tres.");
  const caracteristicas = Object.fromEntries(IDS_CAR.map((x) => [x, base[x] + (mejoras[x] ?? 0)])) as Record<Car, number>;

  const extra = e.especie === "humano" ? (e.dote ?? "habilidoso") : null;
  if (extra === t.dote && extra !== "habilidoso") throw new ErrorReglas("Esa dote ya te la da el trasfondo. Elige otra.");
  const dotes = [t.dote, ...(extra ? [extra] : [])];

  const competencias = repartirHabilidades(e, extra);
  const pericias = c.id === "picaro" ? (completar(e.pericias, ["sigilo", "juego_de_manos", ...competencias], competencias, 2, "pericia") as Hab[]) : [];
  const ord = ORDENES[c.id];
  const ordenId = ord ? (ord.find((o) => o.id === e.orden) ?? ord[0]!).id : null;
  const estilo = c.rasgos.some((r) => r.id === "estilo" && r.nivel === 1) ? estiloValido(e.estilo) : null;
  const invocaciones = c.id === "brujo" ? completar(e.invocaciones, [], INVOCACIONES.filter((i) => i.nivel <= 1).map((i) => i.id), N_INVOCACIONES[1], "invocaciones") : [];

  const trucos = new Set<string>();
  let preparados: string[] = [];
  if (c.conjuros) {
    const nT = c.conjuros.trucos[1]! + (ordenId === "taumaturgo" || ordenId === "mago" ? 1 : 0);
    completar(e.trucos, c.conjuros.trucosRecomendados, conjurosDe(c.id, 0, true).map((x) => x.id), nT, "trucos").forEach((x) => trucos.add(x));
    preparados = completar(e.conjuros, c.conjuros.recomendados, conjurosDe(c.id, 1).map((x) => x.id), c.conjuros.preparados[1]!, "conjuros");
  }
  if (linaje?.truco) trucos.add(linaje.truco);
  if (linaje?.id === "gnomo_rocas") trucos.add("prestidigitacion");
  if (e.especie === "tiefling") trucos.add("taumaturgia");
  for (const d of dotes) {
    const ini = INICIADO[d as IdDote];
    if (ini) ini.trucos.filter((x) => !trucos.has(x)).slice(0, 2).forEach((x) => trucos.add(x));
  }

  const kit = c.equipo[e.equipo] ?? c.equipo[0]!;
  const inventario: Objeto[] = [];
  for (const [ref, n] of [...kit.objetos, ...t.objetos]) {
    const ya = inventario.find((o) => o.ref === ref);
    if (ya) ya.cantidad += n;
    else inventario.push(objetoDe(nombreRef(ref), arma(ref) ? "arma" : "armadura", ref, n));
  }
  for (const nombre of [...kit.otros, ...t.otros]) {
    const [, corto, detalle] = /^(.*?)(?: \((.*)\))?$/.exec(nombre)!;
    if (!inventario.some((o) => o.nombre === corto)) inventario.push(objetoDe(corto!, "objeto", null, 1, detalle ?? ""));
  }
  inventario.push(objetoDe("Poción de curación", "consumible", "pocion_curacion", 1, "Recupera 2d4+2 puntos de golpe"));

  const base5e = { clase: c.id, especie: esp.id, linaje: linaje?.id ?? null, trasfondo: t.id, nivel: 1, dotes: dotes as string[], invocaciones, caracteristicas };
  const pgMax = pgMaximos(base5e);
  const f: Ficha5e = {
    ...base5e,
    px: 0,
    competencias,
    pericias,
    estilo,
    orden: ordenId,
    maestrias: [],
    trucos: [...trucos],
    preparados,
    siempre: siemprePreparados(base5e),
    pg: pgMax,
    pgMax,
    pgTemporales: 0,
    dadosGolpe: 1,
    espaciosGastados: [0, 0, 0],
    gastados: {},
    inspiracion: esp.id === "humano",
    cobre: (kit.oro + t.oro) * 100,
    inventario,
    misiones: [],
    condiciones: [],
    efectos: [],
    forma: null,
    muerte: null,
    muerto: false,
    combate: null,
    salvacion: null,
    descansado: false,
  };
  f.maestrias = inventario
    .filter((o) => o.tipo === "arma" && sabeUsar(f, arma(o.ref)!))
    .map((o) => o.ref!)
    .slice(0, c.maestrias);
  equiparPorDefecto(f);
  return esquemaFicha.parse(f);
}

function estiloValido(id: string | null): string {
  return (ESTILOS.find((x) => x.id === id) ?? ESTILOS[0]).id;
}

// ---------- Subir de nivel ----------

export const esquemaNivel = z.object({
  /** Nivel 4: puntos que se reparten. */
  mejoras: z.record(z.string(), z.number().int()).nullable().default(null),
  pericias: lista.default([]),
  habilidades: lista.default([]),
  estilo: z.string().nullable().default(null),
  invocaciones: lista.default([]),
  trucos: lista.default([]),
  conjuros: lista.default([]),
});
export type EleccionesNivel = z.input<typeof esquemaNivel>;

export const puedeSubir = (f: Ficha5e): boolean => f.nivel < NIVEL_MAX && nivelPorPx(f.px) > f.nivel && !f.combate && !f.muerte && !f.muerto;

/** Qué hay que decidir al pasar al nivel siguiente. */
export function decisionesNivel(f: Ficha5e): {
  nivel: number;
  pg: number;
  rasgos: Rasgo[];
  mejora: boolean;
  pericias: { n: number; lista: Hab[] };
  habilidades: { n: number; lista: Hab[] };
  estilo: boolean;
  invocaciones: { n: number; lista: string[] };
  trucos: { n: number; lista: string[] };
  conjuros: { n: number; lista: string[]; recomendados: string[] };
} {
  const n = f.nivel + 1;
  const c = clase(f.clase);
  const nuevos = [...c.rasgos, ...c.subclase.rasgos].filter((r) => r.nivel === n);
  const tiene = (id: string) => nuevos.some((r) => r.id === id);
  const estudio: Hab[] = ["arcanos", "historia", "investigacion", "medicina", "naturaleza", "religion"];
  const sinPericia = f.competencias.filter((h) => !f.pericias.includes(h));
  const pericias = tiene("pericia") ? { n: 2, lista: sinPericia } : tiene("explorador_habil") ? { n: 1, lista: sinPericia } : tiene("academico") ? { n: 1, lista: sinPericia.filter((h) => estudio.includes(h)) } : { n: 0, lista: [] };
  const faltan = IDS_HAB.filter((h) => !f.competencias.includes(h));
  const habilidades = tiene("competencias_extra") ? { n: 3, lista: faltan } : tiene("conocimiento_primigenio") ? { n: 1, lista: faltan.filter((h) => c.habilidades.includes(h)) } : { n: 0, lista: [] };
  const sig = { ...f, nivel: n };
  const max = nivelMaxConjuro(sig);
  const ya = new Set([...f.preparados, ...siemprePreparados(sig)]);
  const nInv = c.id === "brujo" ? N_INVOCACIONES[n]! - f.invocaciones.length : 0;
  return {
    nivel: n,
    pg: pgMaximos(sig) - pgMaximos(f),
    rasgos: nuevos,
    mejora: n === 4,
    pericias,
    habilidades,
    estilo: tiene("estilo"),
    invocaciones: { n: nInv, lista: INVOCACIONES.filter((i) => i.nivel <= n && !f.invocaciones.includes(i.id)).map((i) => i.id) },
    trucos: { n: c.conjuros ? c.conjuros.trucos[n]! - c.conjuros.trucos[n - 1]! : 0, lista: conjurosDe(c.id, 0, true).map((x) => x.id).filter((x) => !f.trucos.includes(x)) },
    conjuros: {
      n: c.conjuros ? c.conjuros.preparados[n]! - f.preparados.length : 0,
      lista: conjurosDe(c.id, max).map((x) => x.id).filter((x) => !ya.has(x)),
      recomendados: (c.conjuros?.recomendados ?? []).filter((x) => conjuro(x)!.nivel <= max && !ya.has(x)).sort((a, b) => conjuro(b)!.nivel - conjuro(a)!.nivel),
    },
  };
}

export function subirNivel(original: Ficha5e, el: EleccionesNivel): Ficha5e {
  const f = structuredClone(original);
  if (f.nivel >= NIVEL_MAX) throw new ErrorReglas(`El nivel máximo es ${NIVEL_MAX}.`);
  const d = decisionesNivel(f);
  if (d.mejora) {
    const m = el.mejoras ?? { [clase(f.clase).prioridad.find((x) => f.caracteristicas[x] <= 18)!]: 2 };
    const v = Object.entries(m).filter(([, x]) => x);
    if (v.reduce((s, [, x]) => s + x!, 0) !== 2 || v.some(([k, x]) => !IDS_CAR.includes(k as Car) || x! < 0 || f.caracteristicas[k as Car] + x! > 20)) throw new ErrorReglas("Reparte 2 puntos sin pasar de 20 en ninguna característica.");
    for (const [k, x] of v) f.caracteristicas[k as Car] += x!;
  }
  const prior = d.pericias.lista as string[];
  f.pericias.push(...(completar(el.pericias ?? [], [], prior, Math.min(d.pericias.n, prior.length), "pericia") as Hab[]));
  f.competencias.push(...(completar(el.habilidades ?? [], ["percepcion", "perspicacia", "investigacion"], d.habilidades.lista, Math.min(d.habilidades.n, d.habilidades.lista.length), "habilidades") as Hab[]));
  if (d.estilo) f.estilo = estiloValido(el.estilo ?? null);
  f.invocaciones.push(...completar(el.invocaciones ?? [], ["descarga_agonizante"], d.invocaciones.lista, Math.min(d.invocaciones.n, d.invocaciones.lista.length), "invocaciones"));
  f.trucos.push(...completar(el.trucos ?? [], clase(f.clase).conjuros?.trucosRecomendados ?? [], d.trucos.lista, d.trucos.n, "trucos"));
  f.nivel = d.nivel;
  f.siempre = siemprePreparados(f);
  f.preparados = f.preparados.filter((x) => !f.siempre.includes(x));
  const total = clase(f.clase).conjuros?.preparados[f.nivel] ?? 0;
  const libres = conjurosDe(clase(f.clase).id, nivelMaxConjuro(f)).map((x) => x.id).filter((x) => !f.siempre.includes(x) && !f.preparados.includes(x));
  if (total) f.preparados.push(...completar(el.conjuros ?? [], d.conjuros.recomendados, libres, total - f.preparados.length, "conjuros"));
  const antes = f.pgMax;
  f.pgMax = pgMaximos(f) + (tieneEfecto(f, "auxilio") ? 5 : 0);
  f.pg = Math.min(f.pgMax, f.pg + Math.max(0, f.pgMax - antes));
  f.dadosGolpe += 1;
  return esquemaFicha.parse(f);
}

/** Los conjuros se cambian el mismo día en que se ha hecho un descanso largo. */
export const puedePreparar = (f: Ficha5e): boolean => !!clase(f.clase).conjuros && f.descansado && !f.combate;

export function prepararConjuros(original: Ficha5e, ids: string[]): Ficha5e {
  const f = structuredClone(original);
  const c = clase(f.clase);
  if (!c.conjuros) throw new ErrorReglas("Tu clase no lanza conjuros.");
  if (!puedePreparar(f)) throw new ErrorReglas("Los conjuros se cambian después de un descanso largo.");
  f.preparados = completar(ids, f.preparados, conjurosDe(c.id, nivelMaxConjuro(f)).map((x) => x.id).filter((x) => !f.siempre.includes(x)), c.conjuros.preparados[f.nivel]!, "conjuros");
  return f;
}

export function anadirObjeto(f: Ficha5e, nombre: string, tipo: Objeto["tipo"], detalle: string, cantidad = 1): Objeto {
  const r = reconocer(nombre);
  // Un «libro sobre espadas» no es una espada: solo cuenta si el director dice que es un arma.
  const encaja = r && (r.tipo === tipo || r.tipo === "consumible") ? r : null;
  const igual = f.inventario.find((o) => o.nombre.toLocaleLowerCase("es") === nombre.toLocaleLowerCase("es"));
  if (igual) {
    igual.cantidad += cantidad;
    return igual;
  }
  const o = objetoDe(nombre, encaja?.tipo ?? tipo, encaja?.id ?? null, cantidad, detalle);
  f.inventario.push(o);
  return o;
}

/** Se pone o se quita un arma, una armadura o un escudo. En combate, un arma se empuña al atacar con ella. */
export function equipar(original: Ficha5e, indice: number): Ficha5e {
  const f = structuredClone(original);
  const o = f.inventario[indice];
  if (!o || (o.tipo !== "arma" && o.tipo !== "armadura")) throw new ErrorReglas("Eso no se puede equipar.");
  if (f.combate) throw new ErrorReglas("En pleno combate no da tiempo a cambiarse.");
  if (f.forma) throw new ErrorReglas("Con forma de animal no puedes equiparte nada.");
  const poner = !o.equipado;
  const esEscudo = (x: Objeto) => armadura(x.ref)?.categoria === "escudo";
  const pesaDos = (x: Objeto) => x.tipo === "arma" && !!arma(x.ref)?.props.includes("a_dos_manos");
  if (poner) {
    for (const x of f.inventario) {
      if (!x.equipado) continue;
      if (o.tipo === "arma" ? x.tipo === "arma" || (pesaDos(o) && esEscudo(x)) : esEscudo(o) ? esEscudo(x) || pesaDos(x) : x.tipo === "armadura" && !esEscudo(x)) x.equipado = false;
    }
  }
  o.equipado = poner;
  return f;
}

export type { Clase, IdClase };
