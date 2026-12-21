// Escala de confianza de los PNJ (-100..100). La comparten el servidor y la web.

export const NIVELES_CONFIANZA = [
  { id: "enemigo", desde: -100, bono: -3 },
  { id: "hostil", desde: -59, bono: -2 },
  { id: "desconfiado", desde: -29, bono: -1 },
  { id: "neutral", desde: -9, bono: 0 },
  { id: "curioso", desde: 10, bono: 1 },
  { id: "amistoso", desde: 30, bono: 2 },
  { id: "leal", desde: 60, bono: 3 },
] as const;

function nivel(c: number) {
  let n: (typeof NIVELES_CONFIANZA)[number] = NIVELES_CONFIANZA[0];
  for (const x of NIVELES_CONFIANZA) if (c >= x.desde) n = x;
  return n;
}

/** Etiqueta de la relación según la confianza. */
export const nivelConfianza = (c: number): string => nivel(c).id;

/** Lo que la confianza suma o resta al convencer o engañar a ese PNJ. */
export const bonoConfianza = (c: number): number => nivel(c).bono;

/** Habilidades en las que cuenta la confianza de la otra persona. */
export const HABILIDADES_CON_CONFIANZA: readonly string[] = ["persuasion", "engano"];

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
