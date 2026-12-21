import type { ReactNode } from "react";
import type { Pnj } from "../tipos";

export interface Nombres {
  pj: string;
  pnjs: Pnj[];
  lugares: string[];
}

const TITULOS = new Set(["maese", "hermana", "hermano", "don", "doña", "señor", "señora", "padre", "madre", "el", "la", "los", "las"]);
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Variantes con las que se puede nombrar a alguien: nombre completo y nombre de pila. */
function variantes(nombre: string): string[] {
  const v = [nombre];
  const partes = nombre.split(/\s+/);
  const pila = partes.find((p) => !TITULOS.has(p.toLocaleLowerCase("es")));
  if (partes.length > 1 && pila && pila.length > 3) v.push(pila);
  return v;
}

export type Resaltador = (texto: string) => ReactNode[];

/** Marca en el texto a las personas (se pueden tocar), los lugares y al protagonista. */
export function crearResaltador(n: Nombres, alTocar: (p: Pnj) => void): Resaltador {
  const tipo = new Map<string, "lugar" | "pj" | Pnj>();
  for (const l of n.lugares) if (l.length > 3) tipo.set(l.toLocaleLowerCase("es"), "lugar");
  for (const p of n.pnjs) for (const v of variantes(p.nombre)) tipo.set(v.toLocaleLowerCase("es"), p);
  for (const v of variantes(n.pj)) if (v) tipo.set(v.toLocaleLowerCase("es"), "pj");
  const claves = [...tipo.keys()].sort((a, b) => b.length - a.length);
  if (claves.length === 0) return (t) => [t];
  const re = new RegExp(`(?<![\\p{L}])(${claves.map(esc).join("|")})(?![\\p{L}])`, "giu");
  return (texto) => {
    const out: ReactNode[] = [];
    let ultimo = 0;
    for (const m of texto.matchAll(re)) {
      if (m.index! > ultimo) out.push(texto.slice(ultimo, m.index));
      const t = tipo.get(m[0].toLocaleLowerCase("es"))!;
      out.push(
        typeof t === "string" ? (
          <span key={m.index} className={`n-${t}`}>
            {m[0]}
          </span>
        ) : (
          <button key={m.index} type="button" className="n-pnj" onClick={() => alTocar(t)}>
            {m[0]}
          </button>
        ),
      );
      ultimo = m.index! + m[0].length;
    }
    if (ultimo < texto.length) out.push(texto.slice(ultimo));
    return out;
  };
}

/** Separa los diálogos («…» o "…") del resto del texto. */
function trozos(p: string): { dialogo: boolean; t: string }[] {
  const out: { dialogo: boolean; t: string }[] = [];
  const re = /(«[^»]*»?|"[^"]*"?|“[^”]*”?)/g;
  let ultimo = 0;
  for (const m of p.matchAll(re)) {
    if (m.index! > ultimo) out.push({ dialogo: false, t: p.slice(ultimo, m.index) });
    out.push({ dialogo: true, t: m[0] });
    ultimo = m.index! + m[0].length;
  }
  if (ultimo < p.length) out.push({ dialogo: false, t: p.slice(ultimo) });
  return out;
}

export function Narracion({ texto, resaltar }: { texto: string; resaltar: Resaltador }) {
  const parrafos = texto
    .replace(/\*\*/g, "")
    .split(/\n{2,}|\n(?=«)/)
    .map((p) => p.trim())
    .filter(Boolean);
  return (
    <div className="narracion">
      {parrafos.map((p, i) => (
        <p key={i}>
          {trozos(p).map((tz, j) =>
            tz.dialogo ? (
              <em key={j}>{resaltar(tz.t)}</em>
            ) : (
              <span key={j}>{resaltar(tz.t)}</span>
            ),
          )}
        </p>
      ))}
    </div>
  );
}
