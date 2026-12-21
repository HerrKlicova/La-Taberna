import Anthropic from "@anthropic-ai/sdk";
import { env } from "../config/env.js";

export interface PeticionLLM {
  modelo: string;
  system: Anthropic.TextBlockParam[];
  messages: Anthropic.MessageParam[];
  maxTokens: number;
  /** Esquema JSON de la respuesta. Todas las llamadas de la app lo usan. */
  formatoJson?: Record<string, unknown>;
}

/** Abstracción del modelo: permite un DJ simulado en tests y sin clave. */
export interface ClienteLLM {
  stream(p: PeticionLLM, alTexto: (delta: string) => void): Promise<Anthropic.Message>;
  crear(p: PeticionLLM): Promise<Anthropic.Message>;
}

function parametros(p: PeticionLLM): Anthropic.MessageCreateParamsNonStreaming {
  return {
    model: p.modelo,
    max_tokens: p.maxTokens,
    system: p.system,
    messages: p.messages,
    // Haiku va sin razonar. Sonnet 5.5 no admite apagarlo del todo sin que se le
    // escapen notas al texto visible: se deja en automático con esfuerzo bajo y
    // su razonamiento llega en bloques aparte, que nunca se leen.
    ...(p.modelo.startsWith("claude-haiku") ? { thinking: { type: "disabled" as const } } : {}),
    output_config: {
      effort: "low",
      ...(p.formatoJson ? { format: { type: "json_schema" as const, schema: p.formatoJson } } : {}),
    },
  };
}

export function clienteAnthropic(): ClienteLLM {
  if (!env.ANTHROPIC_API_KEY) {
    throw new Error("Falta ANTHROPIC_API_KEY. Defínela como variable de entorno o usa DJ_SIMULADO=1.");
  }
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
  return {
    async stream(p, alTexto) {
      const s = client.messages.stream(parametros(p));
      s.on("text", alTexto);
      return s.finalMessage();
    },
    async crear(p) {
      return client.messages.create(parametros(p));
    },
  };
}

let cache: ClienteLLM | null = null;
let simulado: (() => ClienteLLM) | null = null;

/** Registra el constructor del DJ simulado (evita dependencia circular). */
export function registrarSimulado(f: () => ClienteLLM): void {
  simulado = f;
}

export function clienteLLM(): ClienteLLM {
  if (cache) return cache;
  if (env.djSimulado || !env.ANTHROPIC_API_KEY) {
    if (!simulado) throw new Error("DJ simulado no registrado");
    if (!env.djSimulado) console.warn("AVISO: no hay ANTHROPIC_API_KEY; se usa el DJ simulado.");
    cache = simulado();
  } else {
    cache = clienteAnthropic();
  }
  return cache;
}

/** Solo para tests. */
export function usarClienteLLM(c: ClienteLLM | null): void {
  cache = c;
}

export function textoDe(m: Anthropic.Message): string {
  return m.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("");
}
