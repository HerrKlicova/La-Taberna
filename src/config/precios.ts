// Precios en USD por millón de tokens.
// Fuente: https://platform.claude.com/docs/en/about-claude/pricing (verificado el 21-12-2026).
// Revisar antes de cambiar de modelo.

export const MODELOS = ["claude-haiku-5-5", "claude-sonnet-5-5"] as const;
export type ModeloNarrador = (typeof MODELOS)[number];

export const NOMBRE_MODELO: Record<ModeloNarrador, string> = {
  "claude-haiku-5-5": "Claude Haiku 5.5 (barato)",
  "claude-sonnet-5-5": "Claude Sonnet 5.5 (más calidad)",
};

interface Precio {
  entrada: number;
  escrituraCache5m: number;
  lecturaCache: number;
  salida: number;
}

const PRECIOS: Record<ModeloNarrador, Precio> = {
  // Haiku 5.5 para prompts de hasta 100.000 tokens (por encima cuesta 5×).
  "claude-haiku-5-5": { entrada: 0.1, escrituraCache5m: 0.125, lecturaCache: 0.01, salida: 0.5 },
  "claude-sonnet-5-5": { entrada: 2, escrituraCache5m: 2.5, lecturaCache: 0.1, salida: 10 },
};

const PRECIO_HAIKU_LARGO: Precio = { entrada: 0.5, escrituraCache5m: 0.625, lecturaCache: 0.05, salida: 2.5 };

export interface UsoTokens {
  input_tokens: number;
  cache_creation_input_tokens?: number | null;
  cache_read_input_tokens?: number | null;
  output_tokens: number;
}

export function costeUsd(modelo: string, uso: UsoTokens): number {
  const base = PRECIOS[modelo as ModeloNarrador];
  if (!base) return 0;
  const escrito = uso.cache_creation_input_tokens ?? 0;
  const leido = uso.cache_read_input_tokens ?? 0;
  const prompt = uso.input_tokens + escrito + leido;
  const p = modelo === "claude-haiku-5-5" && prompt > 100_000 ? PRECIO_HAIKU_LARGO : base;
  return (
    (uso.input_tokens * p.entrada + escrito * p.escrituraCache5m + leido * p.lecturaCache + uso.output_tokens * p.salida) /
    1_000_000
  );
}
