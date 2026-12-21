import { srd5 } from "./srd5/index.js";
import type { SistemaReglas } from "./tipos.js";

// Para añadir un sistema nuevo: crear src/engine/<sistema>/ que implemente
// SistemaReglas y registrarlo aquí.
const SISTEMAS: Record<string, SistemaReglas<any, any, any>> = {
  [srd5.id]: srd5,
};

/** Los sistemas retirados (d20 propio, ironsworn) solo se pueden leer: hay que pasar la partida a uno actual. */
export const sistemaVigente = (id: string): boolean => id in SISTEMAS;

export function obtenerSistema(id: string): SistemaReglas<any, any, any> {
  const s = SISTEMAS[id];
  if (!s) throw new Error(`Sistema de reglas desconocido: ${id}`);
  return s;
}

export function listarSistemas(): { id: string; nombre: string; atribucion: string }[] {
  return Object.values(SISTEMAS).map((s) => ({ id: s.id, nombre: s.nombre, atribucion: s.atribucion }));
}
