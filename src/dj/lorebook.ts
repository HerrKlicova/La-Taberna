import type { EntradaLore } from "../db/repos.js";

/** Normaliza para comparar sin mayúsculas ni tildes. */
export function normalizar(s: string): string {
  return s
    .toLocaleLowerCase("es")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
}

/** Estimación rápida de tokens (aprox. 3,5 caracteres por token en español). */
export function estimarTokens(s: string): number {
  return Math.ceil(s.length / 3.5);
}

function coincide(texto: string, clave: string): boolean {
  const c = normalizar(clave).trim();
  if (!c) return false;
  const escapada = c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^\\p{L}])${escapada}`, "u").test(texto);
}

/**
 * Selecciona las entradas del lorebook activadas por palabras clave en el
 * texto reciente, respetando un presupuesto de tokens. Las constantes van
 * aparte (en el bloque estable del prompt).
 */
export function activarLore(entradas: EntradaLore[], textoReciente: string, presupuestoTokens = 800): EntradaLore[] {
  const texto = normalizar(textoReciente);
  const activadas = entradas
    .filter((e) => !e.constante && e.palabras_clave.some((k) => coincide(texto, k)))
    .sort((a, b) => b.prioridad - a.prioridad || b.id - a.id);
  const elegidas: EntradaLore[] = [];
  let usado = 0;
  for (const e of activadas) {
    const t = estimarTokens(e.titulo + e.contenido);
    if (usado + t > presupuestoTokens) continue;
    elegidas.push(e);
    usado += t;
  }
  return elegidas;
}

export function formatearLore(e: EntradaLore): string {
  return `- ${e.secreto ? "[SECRETO DEL DJ] " : ""}${e.titulo}: ${e.contenido}`;
}
