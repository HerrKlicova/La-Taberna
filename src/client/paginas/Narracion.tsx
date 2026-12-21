import type { ReactNode } from "react";

export interface Nombres {
  pj: string;
  pnjs: string[];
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

export function crearResaltador(n: Nombres): (texto: string) => ReactNode[] {
  const tipo = new Map<string, string>();
  for (const l of n.lugares) if (l.length > 3) tipo.set(l.toLocaleLowerCase("es"), "n-lugar");
  for (const p of n.pnjs) for (const v of variantes(p)) tipo.set(v.toLocaleLowerCase("es"), "n-pnj");
  for (const v of variantes(n.pj)) tipo.set(v.toLocaleLowerCase("es"), "n-pj");
  const claves = [...tipo.keys()].sort((a, b) => b.length - a.length);
  if (claves.length === 0) return (t) => [t];
  const re = new RegExp(`(?<![\\p{L}])(${claves.map(esc).join("|")})(?![\\p{L}])`, "giu");
  return (texto) => {
    const out: ReactNode[] = [];
    let ultimo = 0;
    for (const m of texto.matchAll(re)) {
      if (m.index! > ultimo) out.push(texto.slice(ultimo, m.index));
      out.push(
        <span key={m.index} className={tipo.get(m[0].toLocaleLowerCase("es"))}>
          {m[0]}
        </span>,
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

export function Narracion({ texto, resaltar, clase = "" }: { texto: string; resaltar: (t: string) => ReactNode[]; clase?: string }) {
  const parrafos = texto
    .replace(/\*\*/g, "")
    .split(/\n{2,}|\n(?=«)/)
    .map((p) => p.trim())
    .filter(Boolean);
  return (
    <div className={`narracion ${clase}`}>
      {parrafos.map((p, i) => (
        <p key={i}>
          {trozos(p).map((tz, j) =>
            tz.dialogo ? (
              <em key={j} className="dialogo">
                {resaltar(tz.t)}
              </em>
            ) : (
              <span key={j}>{resaltar(tz.t)}</span>
            ),
          )}
        </p>
      ))}
    </div>
  );
}
