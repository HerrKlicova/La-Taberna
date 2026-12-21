import { d20 } from "./d20/index.js";
import { ironsworn } from "./ironsworn/index.js";
import type { SistemaReglas } from "./tipos.js";

// Para añadir un sistema nuevo: crear src/engine/<sistema>/ que implemente
// SistemaReglas y registrarlo aquí.
const SISTEMAS: Record<string, SistemaReglas<any>> = {
  [d20.id]: d20,
  [ironsworn.id]: ironsworn,
};

export function obtenerSistema(id: string): SistemaReglas<any> {
  const s = SISTEMAS[id];
  if (!s) throw new Error(`Sistema de reglas desconocido: ${id}`);
  return s;
}

export function listarSistemas(): { id: string; nombre: string }[] {
  return Object.values(SISTEMAS).map((s) => ({ id: s.id, nombre: s.nombre }));
}
