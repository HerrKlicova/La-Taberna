import { ventajasAtaque } from "../engine/srd5/combate";
import { danoConjuro, rayosDe } from "../engine/srd5/conjurar";
import { condicion, NOMBRE_CAR, type Car, type TipoDano } from "../engine/srd5/datos/base";
import { conjuro } from "../engine/srd5/datos/conjuros";
import { monstruo } from "../engine/srd5/datos/monstruos";
import { ataqueConjuros, ataques, carConjuros, cdConjuros, golpesPorAtaque, modDe, tieneEfecto, tieneRasgo, type Enemigo, type Ficha5e } from "../engine/srd5/ficha";
import type { Boton } from "../engine/srd5/menu";
import { bonoSalvacion } from "../engine/srd5/resolutor";
import { media, rango, ventajaDe } from "../engine/srd5/tiradas";
import { necesita, probabilidad } from "./formato";

// Qué cabe esperar de una acción antes de hacerla: con qué número entra, cada
// cuánto y cuánto quita. Sale de las mismas reglas que luego la resuelven.

export interface Pronostico {
  tipo: "ataque" | "resiste" | "seguro" | "cura";
  /** De 0 a 1. */
  prob: number;
  /** Lo mínimo que hay que sacar en el dado; solo si tira el jugador. */
  numero: number | null;
  suma: number;
  /** Armadura del enemigo, o lo que él tiene que superar. */
  contra: number;
  car: Car | null;
  ventaja: -1 | 0 | 1;
  motivos: string[];
  dano: { min: number; max: number; media: number; tipo: TipoDano | null } | null;
  /** Cuántas veces se tira. */
  golpes: number;
  varios: boolean;
}

const unir = (...l: (string | false | null | undefined)[]) => l.filter(Boolean).join("+");
const danoDe = (expr: string, tipo: TipoDano | null) => {
  const [min, max] = rango(expr);
  return { min, max, media: Math.max(0, media(expr)), tipo };
};
/** Bendecir suma 1d4: en el pronóstico cuenta como 2. */
const bendicion = (f: Ficha5e) => (tieneEfecto(f, "bendecido") ? 2 : 0);

/** Como estará todo al empezar el turno: ya en pie y sin lo que solo duraba hasta ahora. */
const alEmpezar = (f: Ficha5e): Ficha5e => ({ ...f, condiciones: f.condiciones.filter((c) => c !== "derribado"), efectos: f.efectos.filter((x) => x.dura !== "turno") });

export function pronostico(ficha: Ficha5e, b: Boton<string>, nivel: number | null, enemigo: Enemigo, libres: string[] = []): Pronostico | null {
  const f = alEmpezar(ficha);
  const e = { ...enemigo, condiciones: enemigo.condiciones.filter((c) => !c.breve) };
  const m = monstruo(e.perfil) ?? monstruo("maton")!;
  const base = { numero: null, suma: 0, contra: 0, car: null, ventaja: 0 as const, motivos: [], dano: null, golpes: 1, varios: false };
  const extraContra = (id: "marca" | "maleficio") => tieneEfecto(f, id)?.objetivo === e.id && "1d6";
  const contraArmadura = (suma: number, distancia: boolean, mas: string[], dano: (v: -1 | 0 | 1) => Pronostico["dano"], golpes: number): Pronostico => {
    const v = ventajasAtaque(f, e, distancia);
    const ventaja = ventajaDe([...v.ventajas, ...mas], v.desventajas);
    const numero = necesita(m.ca, suma + bendicion(f), true)!;
    return { ...base, tipo: "ataque", numero, suma, contra: m.ca, ventaja, motivos: ventaja === 1 ? [...v.ventajas, ...mas] : ventaja === -1 ? v.desventajas : [], prob: probabilidad(numero, ventaja), dano: dano(ventaja), golpes };
  };

  if (b.tipo === "ataque" || b.tipo === "segunda_arma" || b.tipo === "golpe_marcial" || b.tipo === "rafaga") {
    const l = ataques(f);
    const at = b.tipo === "ataque" ? l.find((x) => x.id === b.ref) : b.tipo === "segunda_arma" ? l.find((x) => b.nombre.toLocaleLowerCase("es").endsWith(x.nombre.toLocaleLowerCase("es"))) : l.find((x) => x.id === "desarmado");
    if (!at) return null;
    const temerario = libres.includes("temerario") && at.fuerza && !at.distancia ? ["ataque temerario"] : [];
    const sagrada = tieneEfecto(f, "arma_sagrada") || libres.includes("arma_sagrada") ? Math.max(1, modDe(f, "car")) : 0;
    const golpes = b.tipo === "rafaga" ? 2 : b.tipo === "ataque" && !f.forma ? golpesPorAtaque(f) + (tieneEfecto(f, "acelerado") ? 1 : 0) : 1;
    const dano = (v: -1 | 0 | 1) =>
      danoDe(unir(at.dano, tieneEfecto(f, "furia") && at.fuerza && "2", extraContra("marca"), extraContra("maleficio"), tieneEfecto(f, "favor_divino") && "1d4", tieneRasgo(f, "ataque_furtivo") && at.sutil && v === 1 && b.tipo === "ataque" && `${Math.ceil(f.nivel / 2)}d6`), at.tipo);
    return contraArmadura(at.bono + sagrada, at.distancia, temerario, dano, golpes);
  }

  const c = b.tipo === "conjuro" ? conjuro(b.ref) : undefined;
  const mec = c?.mec;
  if (!c || !mec) return null;
  const n = Math.max(c.nivel, nivel ?? 0);
  const car = modDe(f, carConjuros(f));
  if (mec.t === "ataque") {
    const dano = unir(danoConjuro(f, c, n, mec.dano, mec.porNivel), c.id === "descarga_sobrenatural" && f.invocaciones.includes("descarga_agonizante") && car > 0 && String(car), extraContra("maleficio"));
    return contraArmadura(ataqueConjuros(f), !mec.cuerpo, tieneEfecto(f, "hechiceria") ? ["hechicería innata"] : [], () => danoDe(dano, mec.tipo), rayosDe(f, c, n));
  }
  if (mec.t === "salvacion" && b.objetivo) {
    const cd = cdConjuros(f);
    const conds = e.condiciones.map((x) => condicion(x.id));
    const cae = (mec.car === "fue" || mec.car === "des") && conds.some((x) => x?.fallaFueDes);
    const mal = (mec.car === "des" && conds.some((x) => x?.desventajaDes)) || libres.includes("intensificar");
    const supera = probabilidad(necesita(cd, bonoSalvacion(m, mec.car) - (e.marcas.includes("perdicion") ? 2 : 0))!, mal ? -1 : 0);
    return { ...base, tipo: "resiste", contra: cd, car: mec.car, prob: cae ? 1 : 1 - supera, dano: mec.dano ? danoDe(danoConjuro(f, c, n, mec.dano, mec.porNivel), mec.tipo ?? null) : null, varios: !!mec.area };
  }
  if (mec.t === "dardos") {
    const dardos = mec.n + n - c.nivel;
    const uno = danoDe(mec.dado, mec.tipo);
    return { ...base, tipo: "seguro", prob: 1, dano: { min: uno.min * dardos, max: uno.max * dardos, media: uno.media * dardos, tipo: mec.tipo } };
  }
  if (mec.t === "cura") {
    const extra = n - c.nivel;
    const expr = unir(mec.dados, extra > 0 && mec.porNivel !== "0" && danoConjuro(f, { ...c, nivel: 1 }, 1 + extra, "0", mec.porNivel), c.id !== "buenas_bayas" && String(Math.max(0, car)), tieneRasgo(f, "discipulo_vida") && String(2 + n));
    return { ...base, tipo: "cura", prob: 1, dano: danoDe(expr, null) };
  }
  return null;
}

/** Lo que quita de media en un turno, para sugerir por dónde empezar. */
export const rinde = (p: Pronostico | null): number => (p && p.tipo !== "cura" && p.dano ? p.prob * p.dano.media * p.golpes : 0);

export const porCiento = (p: number): number => Math.round(p * 100);
export const tonoDe = (p: number): "bien" | "medio" | "mal" => (p >= 0.6 ? "bien" : p >= 0.4 ? "medio" : "mal");
export const nombreCar = (c: Car): string => NOMBRE_CAR[c];
