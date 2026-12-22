import type { Rng } from "../tipos.js";
import { CAR_DE_HAB, condicion, esCar, esHab, NOMBRE_CAR, NOMBRE_HAB, type Car, type Hab, type TipoDano } from "./datos/base.js";
import { armadura } from "./datos/equipo.js";
import { armaduraPuesta, habilidad, modDe, sabeLlevar, salvacion, tieneEfecto, tieneEspecial, tieneRasgo, type Ficha5e } from "./ficha.js";

// Lo que se enseña al jugador de cada tirada, y las reglas de ventaja y
// desventaja de las pruebas y las salvaciones. Funciones puras: las usa también
// la web para anunciar la tirada antes de hacerla.

export interface Parte {
  nombre: string;
  valor: number;
}

/** Tirada de d20 del personaje: siempre sale con el dado en la web. */
export interface Tirada {
  clase: "tirada";
  tipo: "prueba" | "salvacion" | "ataque" | "iniciativa" | "muerte";
  titulo: string;
  /** Para qué o contra quién. */
  detalle: string;
  /** Valor que cuenta y, con ventaja o desventaja, el que se descarta. */
  d20: number;
  descartado: number | null;
  ventaja: -1 | 0 | 1;
  /** Por qué hay ventaja o desventaja, o qué ha cambiado la tirada. */
  notas: string[];
  partes: Parte[];
  total: number;
  /** CD o CA; null si no hay número que alcanzar (iniciativa). */
  objetivo: number | null;
  /** «CD» o «CA». */
  contra: "CD" | "CA";
  grado: "critico" | "exito" | "fallo" | "pifia";
  dano?: { total: number; tipo: TipoDano; dados: string };
}

/** Algo que pasa en las reglas sin que tire el jugador: golpes enemigos, daño, curas. */
export interface Suceso {
  clase: "suceso";
  tono: "bueno" | "malo" | "neutro";
  texto: string;
}
export type Mecanica = Tirada | Suceso;

/** «2d6+3», «1d10+2d6», «4»: total y dados que han salido. */
export function tirarDados(expr: string, rng: Rng, o: { critico?: boolean; minimo?: number; repetirBajos?: number } = {}): { total: number; dados: number[]; fijo: number } {
  let fijo = 0;
  const tirados: { v: number; caras: number }[] = [];
  for (const m of expr.replace(/\s/g, "").matchAll(/([+-]?)(?:(\d*)d(\d+)|(\d+))/g)) {
    const signo = m[1] === "-" ? -1 : 1;
    if (m[3]) {
      const n = Number(m[2] || 1) * (o.critico ? 2 : 1);
      for (let i = 0; i < n; i++) tirados.push({ v: rng.dado(Number(m[3])), caras: Number(m[3]) });
    } else fijo += signo * Number(m[4]);
  }
  // Conjuro potenciado: repite los dados más bajos si están por debajo de la media.
  if (o.repetirBajos) {
    for (const d of [...tirados].sort((a, b) => a.v / a.caras - b.v / b.caras).slice(0, o.repetirBajos)) if (d.v <= d.caras / 2) d.v = rng.dado(d.caras);
  }
  const dados = tirados.map((d) => Math.max(d.v, o.minimo ?? 1));
  return { total: Math.max(0, dados.reduce((s, x) => s + x, 0) + fijo), dados, fijo };
}

/** Multiplica los dados: «2d6» por 2 es «4d6». Los sumandos fijos no cambian. */
export const multiplicar = (expr: string, n: number): string => expr.replace(/(\d*)d(\d+)/g, (_, a: string, b: string) => `${Number(a || 1) * n}d${b}`);
export const media = (expr: string): number => {
  let t = 0;
  for (const m of expr.matchAll(/([+-]?)(?:(\d*)d(\d+)|(\d+))/g)) t += (m[1] === "-" ? -1 : 1) * (m[3] ? (Number(m[2] || 1) * (Number(m[3]) + 1)) / 2 : Number(m[4]));
  return t;
};

/** Lo menos y lo más que puede salir. */
export const rango = (expr: string): [min: number, max: number] => {
  let [a, b] = [0, 0];
  for (const m of expr.matchAll(/([+-]?)(?:(\d*)d(\d+)|(\d+))/g)) {
    const signo = m[1] === "-" ? -1 : 1;
    const [x, y] = m[3] ? [Number(m[2] || 1), Number(m[2] || 1) * Number(m[3])] : [Number(m[4]), Number(m[4])];
    a += signo * x;
    b += signo * y;
  }
  return [Math.max(0, a), Math.max(0, b)];
};

/** Reparto de ventajas: si hay de las dos, se anulan. */
export const ventajaDe = (a: string[], d: string[]): -1 | 0 | 1 => (a.length > 0 === d.length > 0 ? 0 : a.length ? 1 : -1);

export type Actitud = "amistosa" | "indiferente" | "hostil";
/** Trato que da alguien según su confianza, como en el reglamento. */
export const actitudDe = (confianza: number | null | undefined): Actitud | null => (confianza === null || confianza === undefined ? null : confianza >= 30 ? "amistosa" : confianza <= -30 ? "hostil" : "indiferente");
/** Habilidades con las que se influye en alguien. */
export const HABS_INFLUIR: readonly Hab[] = ["persuasion", "engano", "intimidacion", "interpretacion", "trato_animales"];

export interface Fuentes {
  partes: Parte[];
  ventajas: string[];
  desventajas: string[];
}

/** Lo que suma y lo que da ventaja en una prueba de habilidad o de característica. */
export function fuentesPrueba(f: Ficha5e, que: Hab | Car, actitud?: Actitud | null): Fuentes {
  const ventajas: string[] = [];
  const desventajas: string[] = [];
  const partes: Parte[] = [];
  let car: Car;
  if (esHab(que)) {
    const h = habilidad(f, que);
    car = h.car;
    partes.push({ nombre: NOMBRE_CAR[car], valor: h.modCar });
    if (h.comp) partes.push({ nombre: f.pericias.includes(que) ? "Pericia" : f.competencias.includes(que) ? "Competencia" : "Aprendiz de mucho", valor: h.comp });
    if (h.otros) partes.push({ nombre: que === "sigilo" ? "Pasar sin rastro" : "Orden", valor: h.otros });
    if (HABS_INFLUIR.includes(que)) {
      if (actitud === "amistosa") ventajas.push("te aprecia");
      if (actitud === "hostil") desventajas.push("te es hostil");
    }
    const a = armaduraPuesta(f);
    if (que === "sigilo" && a && armadura(a.id)?.sigiloDesventaja) desventajas.push("armadura ruidosa");
    if (que === "atletismo" && tieneRasgo(f, "atleta")) ventajas.push("atleta excepcional");
  } else {
    car = que;
    partes.push({ nombre: NOMBRE_CAR[que], valor: modDe(f, que) });
  }
  if (car === "fue" && tieneEfecto(f, "furia")) ventajas.push("furia");
  if (tieneEfecto(f, "mejora")?.objetivo === car) ventajas.push("Mejorar característica");
  if ((car === "fue" || car === "des") && !sabeLlevar(f)) desventajas.push("armadura que no dominas");
  for (const id of f.condiciones) if (condicion(id)?.pruebasConDesventaja) desventajas.push(condicion(id)!.nombre.toLowerCase());
  return { partes, ventajas, desventajas };
}

/** `contra`: condición que se intenta evitar, o "concentracion". */
export function fuentesSalvacion(f: Ficha5e, car: Car, contra = ""): Fuentes & { fallaSola: boolean } {
  const s = salvacion(f, car);
  const partes: Parte[] = [{ nombre: NOMBRE_CAR[car], valor: s.modCar }];
  if (s.comp) partes.push({ nombre: "Competencia", valor: s.comp });
  const ventajas: string[] = [];
  const desventajas: string[] = [];
  if (car === "des") {
    if (tieneRasgo(f, "sentir_peligro")) ventajas.push("sentir el peligro");
    if (tieneEfecto(f, "acelerado")) ventajas.push("acelerado");
    if (tieneEfecto(f, "esquivar")) ventajas.push("esquivas");
  }
  if (car === "fue" && tieneEfecto(f, "furia")) ventajas.push("furia");
  if (["int", "sab", "car"].includes(car) && tieneEspecial(f, "astucia_gnoma")) ventajas.push("astucia gnoma");
  if (contra === "envenenado" && tieneEspecial(f, "resistencia_enana")) ventajas.push("resistencia enana");
  if (contra === "asustado" && tieneEspecial(f, "valiente")) ventajas.push("valiente");
  if (contra === "hechizado" && tieneEspecial(f, "ascendencia_feerica")) ventajas.push("ascendencia feérica");
  if (contra === "agarrado" && tieneEspecial(f, "constitucion_poderosa")) ventajas.push("constitución poderosa");
  if (contra === "concentracion" && f.invocaciones.includes("mente_sobrenatural")) ventajas.push("mente sobrenatural");
  if ((car === "fue" || car === "des") && !sabeLlevar(f)) desventajas.push("armadura que no dominas");
  let fallaSola = false;
  for (const id of f.condiciones) {
    const c = condicion(id);
    if (c?.desventajaDes && car === "des") desventajas.push(c.nombre.toLowerCase());
    if (c?.fallaFueDes && (car === "fue" || car === "des")) fallaSola = true;
  }
  return { partes, ventajas, desventajas, fallaSola };
}

export const suma = (p: Parte[]): number => p.reduce((s, x) => s + x.valor, 0);
export const nombrePrueba = (que: string): string => (esHab(que) ? NOMBRE_HAB[que] : esCar(que) ? NOMBRE_CAR[que] : que);
export const carDePrueba = (que: Hab | Car): Car => (esHab(que) ? CAR_DE_HAB[que] : que);
export const signo = (n: number): string => (n >= 0 ? `+${n}` : `−${-n}`);
