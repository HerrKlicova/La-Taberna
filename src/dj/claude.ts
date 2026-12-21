import Anthropic from "@anthropic-ai/sdk";
import { env } from "../config/env.js";

export interface PeticionLLM {
  modelo: string;
  system: Anthropic.TextBlockParam[];
  messages: Anthropic.MessageParam[];
  tools?: Anthropic.Tool[];
  maxTokens: number;
  /** Esquema JSON para salida estructurada (resúmenes). */
  formatoJson?: Record<string, unknown>;
}

/** Abstracción del modelo: permite un DJ simulado en tests y sin clave. */
export interface ClienteLLM {
  stream(p: PeticionLLM, alTexto: (delta: string) => void): Promise<Anthropic.Message>;
  crear(p: PeticionLLM): Promise<Anthropic.Message>;
}

/** Configuración de razonamiento: apagado para narrar (más barato y rápido). */
function thinking(modelo: string): Anthropic.ThinkingConfigParam {
  // Sonnet 5.5 no admite "disabled"; "between_tools" desactiva el razonamiento.
  if (modelo.startsWith("claude-sonnet-5-5")) return { type: "between_tools" };
  return { type: "disabled" };
}

function parametros(p: PeticionLLM): Anthropic.MessageCreateParamsNonStreaming {
  return {
    model: p.modelo,
    max_tokens: p.maxTokens,
    system: p.system,
    messages: p.messages,
    thinking: thinking(p.modelo),
    ...(p.tools && p.tools.length ? { tools: p.tools, tool_choice: { type: "auto" as const } } : {}),
    ...(p.formatoJson ? { output_config: { format: { type: "json_schema" as const, schema: p.formatoJson } } } : {}),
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
