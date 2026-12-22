// Escala de confianza de los PNJ (-100..100). La comparten el servidor y la web.

export const NIVELES_CONFIANZA = [
  { id: "enemigo", desde: -100 },
  { id: "hostil", desde: -59 },
  { id: "desconfiado", desde: -29 },
  { id: "neutral", desde: -9 },
  { id: "curioso", desde: 10 },
  { id: "amistoso", desde: 30 },
  { id: "leal", desde: 60 },
] as const;

function nivel(c: number) {
  let n: (typeof NIVELES_CONFIANZA)[number] = NIVELES_CONFIANZA[0];
  for (const x of NIVELES_CONFIANZA) if (c >= x.desde) n = x;
  return n;
}

/** Etiqueta de la relación según la confianza. */
export const nivelConfianza = (c: number): string => nivel(c).id;

const plano = (s: string) =>
  s
    .toLocaleLowerCase("es")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();

/** Busca un PNJ por nombre completo o por una parte inequívoca de él («Brenna»). */
export function buscarPnj<T extends { nombre: string }>(pnjs: T[], nombre: string | null | undefined): T | null {
  if (!nombre) return null;
  const n = plano(nombre);
  if (!n) return null;
  const exacto = pnjs.find((p) => plano(p.nombre) === n);
  if (exacto) return exacto;
  const parciales = pnjs.filter((p) => plano(p.nombre).split(/\s+/).includes(n) || n.includes(plano(p.nombre)));
  return parciales.length === 1 ? parciales[0]! : null;
}

/** ¿Sale esta persona en el texto? Vale el nombre completo o el de pila. */
export function sale(p: { nombre: string }, texto: string): boolean {
  const palabras = new Set(plano(texto).split(/[^a-z0-9ñ]+/));
  const pila = plano(p.nombre)
    .split(/\s+/)
    .find((x) => !TRATAMIENTOS.has(x));
  return !!pila && palabras.has(pila);
}
const TRATAMIENTOS = new Set(["maese", "don", "doña", "dona", "sir", "lady", "fray", "padre", "madre", "hermano", "hermana", "capitan", "capitana", "sargento", "el", "la", "los", "las", "un", "una", "viejo", "vieja"]);
