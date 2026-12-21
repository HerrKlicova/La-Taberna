import type Anthropic from "@anthropic-ai/sdk";
import type { ClienteLLM, PeticionLLM } from "./claude.js";

// DJ simulado: no llama a la API. Sirve para probar la app sin gastar y en
// los tests. Responde con textos fijos y usa las herramientas como lo haría
// el modelo real (pide una tirada si la acción parece arriesgada).

const PALABRAS_RIESGO = /\b(intento|ataco|salto|corro|trepo|escalo|convenzo|engaño|lucho|golpeo|huyo|robo|me escondo|forcejeo|cruzo)\b/i;

function longitud(p: PeticionLLM): number {
  const sys = p.system.map((b) => b.text).join("").length;
  const msgs = JSON.stringify(p.messages).length;
  return Math.ceil((sys + msgs) / 3.5);
}

function mensaje(contenido: Anthropic.ContentBlock[], stop: Anthropic.StopReason, p: PeticionLLM): Anthropic.Message {
  const total = longitud(p);
  const salida = Math.ceil(JSON.stringify(contenido).length / 3.5);
  return {
    id: `msg_simulado_${Math.random().toString(36).slice(2)}`,
    type: "message",
    role: "assistant",
    model: p.modelo,
    content: contenido,
    stop_reason: stop,
    stop_sequence: null,
    usage: {
      input_tokens: Math.min(total, 900),
      cache_creation_input_tokens: 300,
      cache_read_input_tokens: Math.max(0, total - 1200),
      output_tokens: salida,
    },
  } as unknown as Anthropic.Message;
}

const texto = (t: string) => ({ type: "text", text: t, citations: null }) as unknown as Anthropic.ContentBlock;
const herramienta = (name: string, input: unknown) =>
  ({ type: "tool_use", id: `toolu_${Math.random().toString(36).slice(2)}`, name, input }) as unknown as Anthropic.ContentBlock;

function ultimoMensajeUsuario(p: PeticionLLM): Anthropic.MessageParam | undefined {
  return [...p.messages].reverse().find((m) => m.role === "user");
}

function respuesta(p: PeticionLLM): Anthropic.Message {
  if (p.formatoJson) {
    const esquema = JSON.stringify(p.formatoJson);
    if (esquema.includes("opciones")) {
      const salida = { opciones: ["Busco un lugar seguro donde recuperar el aliento", "Sigo adelante sin mirar atrás (Hierro)", "Examino lo que ha pasado con calma (Ingenio)"] };
      return mensaje([texto(JSON.stringify(salida))], "end_turn", p);
    }
    const esBloque = esquema.includes("hechos");
    const salida = esBloque
      ? { resumen: "(Resumen simulado) El personaje siguió investigando en el Vado del Cuervo.", hechos: [] }
      : { resumen: "(Resumen de campaña simulado.)" };
    return mensaje([texto(JSON.stringify(salida))], "end_turn", p);
  }
  const ultimo = ultimoMensajeUsuario(p);
  const contenido = ultimo?.content;
  const resultados = Array.isArray(contenido)
    ? (contenido.filter((b) => b.type === "tool_result") as Anthropic.ToolResultBlockParam[])
    : [];
  if (resultados.length > 0) {
    const r = resultados.map((b) => (typeof b.content === "string" ? b.content : JSON.stringify(b.content))).join(" ");
    if (r.includes("→")) {
      const fallo = r.includes("→ fallo");
      const debil = r.includes("éxito débil");
      const narr = fallo
        ? "No sale como esperabas. El suelo cede, la oportunidad se escapa y oyes voces que se acercan. ¿Qué haces?"
        : debil
          ? "Lo consigues por poco, y no sin pagar un precio: notas el golpe en las costillas. Delante, la niebla se abre un instante. ¿Qué haces?"
          : "Lo logras con limpieza. Por un momento, la Marca parece darte un respiro. ¿Qué haces ahora?";
      const bloques = [texto(narr)];
      if (fallo || debil) bloques.push(herramienta("aplicar_cambio", { recurso: "salud", cantidad: fallo ? -2 : -1, motivo: "consecuencia (simulada)" }));
      return mensaje(bloques, "tool_use", p);
    }
    return mensaje([], "end_turn", p);
  }
  const accion = typeof contenido === "string" ? contenido : "";
  if (PALABRAS_RIESGO.test(accion)) {
    return mensaje(
      [
        texto("Contienes la respiración y lo intentas."),
        herramienta("hacer_movimiento", { movimiento: "enfrentar_peligro", atributo: "agilidad", pista_id: null, bonificacion: 0, motivo: accion.slice(0, 80) }),
      ],
      "tool_use",
      p,
    );
  }
  return mensaje(
    [texto(`(DJ simulado) Describes tu intención: «${accion.slice(0, 120)}». El aguanieve sigue cayendo sobre el Vado del Cuervo y la campana, por fin, calla. Brenna Tallo te observa desde la puerta de El Tejón Mojado. ¿Qué haces?\n[OPCIONES]\n- Entro en El Tejón Mojado y pido algo caliente\n- Le pregunto a Brenna qué ha pasado con el campanero (Corazón)\n- Subo al campanario a investigar (Agilidad)`)],
    "end_turn",
    p,
  );
}

export function clienteSimulado(): ClienteLLM {
  return {
    async stream(p, alTexto) {
      const m = respuesta(p);
      for (const b of m.content) {
        if (b.type === "text") {
          for (const palabra of b.text.split(/(?<= )/)) {
            alTexto(palabra);
            await new Promise((r) => setTimeout(r, 5));
          }
        }
      }
      return m;
    },
    async crear(p) {
      return respuesta(p);
    },
  };
}
