import { TIPOS_DANO, NOMBRE_DANO, type TipoDano } from "../engine/srd5/datos/base";
import type { Tirada } from "../engine/srd5/tiradas";

/** Dinero real siempre igual: dólares con coma, más decimales si es poco. */
export const usd = (n: number) => `${n.toLocaleString("es-ES", { minimumFractionDigits: n < 1 ? 3 : 2, maximumFractionDigits: n < 1 ? 3 : 2 })} $`;

export type Tono = "bien" | "medio" | "mal" | "oro";

export const sig = (n: number) => (n >= 0 ? `+${n}` : `−${-n}`);
export const miles = (n: number) => n.toLocaleString("es-ES");
export const metros = (n: number) => `${n.toLocaleString("es-ES")} m`;
export const mayuscula = (s: string) => s.charAt(0).toLocaleUpperCase("es") + s.slice(1);
export const minuscula = (s: string) => s.charAt(0).toLocaleLowerCase("es") + s.slice(1);
export const nombreDano = (t: string) => ((TIPOS_DANO as readonly string[]).includes(t) ? NOMBRE_DANO[t as TipoDano] : t);

/** Cómo se canta el resultado de cada clase de tirada. */
export function veredicto(t: Tirada): { titulo: string; explica: string; tono: Tono } {
  switch (t.tipo) {
    case "ataque":
      return {
        critico: { titulo: "Crítico", explica: "Los dados de daño se doblan.", tono: "oro" as const },
        exito: { titulo: "Impacto", explica: "El golpe entra.", tono: "bien" as const },
        fallo: { titulo: "Fallo", explica: "El golpe no entra.", tono: "mal" as const },
        pifia: { titulo: "Pifia", explica: "Un 1 siempre falla.", tono: "mal" as const },
      }[t.grado];
    case "iniciativa":
      return { titulo: String(t.total), explica: "Cuanto más alto, antes actúas.", tono: "medio" };
    case "salvacion":
      return t.grado === "exito" ? { titulo: "A salvo", explica: "Superas la salvación.", tono: "bien" } : { titulo: "Fallo", explica: "No lo evitas.", tono: "mal" };
    case "muerte":
      if (t.grado === "critico") return { titulo: "En pie", explica: "Un 20: recuperas 1 punto de golpe.", tono: "oro" };
      if (t.grado === "pifia") return { titulo: "Dos fallos", explica: "Un 1 cuenta como dos.", tono: "mal" };
      return t.grado === "exito" ? { titulo: "Aguanta", explica: "Con tres, te estabilizas.", tono: "bien" } : { titulo: "Se apaga", explica: "Con tres, mueres.", tono: "mal" };
    default:
      return t.grado === "exito" ? { titulo: "Éxito", explica: "Lo consigues.", tono: "bien" } : { titulo: "Fallo", explica: "No sale, y la cosa se complica.", tono: "mal" };
  }
}

/** Lo que se sabe antes de tirar: los dados que se suman (1d4…) aparecen después. */
export const partesFijas = (t: Tirada) => t.partes.filter((p) => !/\(1d\d+\)/.test(p.nombre));

/**
 * Número que hay que sacar en el dado. null si no hay ninguno que alcanzar;
 * 1 si vale cualquiera; 21 si no llega ni con un 20.
 */
export function necesita(objetivo: number | null, suma: number, ataque = false): number | null {
  if (objetivo === null) return null;
  const n = objetivo - suma;
  // En los ataques, el 1 siempre falla y el 20 siempre da.
  return ataque ? Math.max(2, Math.min(20, n)) : Math.max(1, Math.min(21, n));
}

/** Probabilidad de sacar `n` o más, con ventaja o desventaja. */
export function probabilidad(n: number, ventaja: -1 | 0 | 1): number {
  const p = Math.max(0, Math.min(1, (21 - n) / 20));
  return ventaja === 1 ? 1 - (1 - p) ** 2 : ventaja === -1 ? p * p : p;
}

export function haceCuanto(fecha: string): string {
  const t = Date.parse(fecha.includes("T") ? fecha : `${fecha.replace(" ", "T")}Z`);
  if (Number.isNaN(t)) return "";
  const min = Math.round((Date.now() - t) / 60000);
  const f = new Intl.RelativeTimeFormat("es", { numeric: "auto" });
  if (min < 2) return "ahora mismo";
  if (min < 60) return f.format(-min, "minute");
  if (min < 60 * 24) return f.format(-Math.round(min / 60), "hour");
  return f.format(-Math.round(min / 1440), "day");
}

const ENUMERA = new Intl.ListFormat("es", { type: "conjunction" });
export const lista = (l: string[]) => ENUMERA.format(l);

/** Monedas por metal, de mayor a menor: [[12, "oro"], [5, "plata"]]. */
export function monedas(cobre: number): [cantidad: number, nombre: string][] {
  const r = ([[Math.floor(cobre / 100), "oro"], [Math.floor((cobre % 100) / 10), "plata"], [cobre % 10, "cobre"]] as [number, string][]).filter(([n]) => n > 0);
  return r.length ? r : [[0, "oro"]];
}
