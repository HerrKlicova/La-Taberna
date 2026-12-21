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
      const salida = {
        opciones: [
          { texto: "Buscar un rincón seguro donde recuperar el aliento y vendarse las heridas", habilidad: null, dificultad: null },
          { texto: "Seguir adelante sin mirar atrás antes de que lleguen las voces", habilidad: "atletismo", dificultad: "normal" },
          { texto: "Examinar con calma lo que acaba de pasar en busca de pistas", habilidad: "investigacion", dificultad: "facil" },
        ],
      };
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
    if (/contra (CD )?\d/.test(r)) {
      const fallo = /→ (fallo|FALLO|PIFIA)/.test(r);
      const debil = /éxito débil|ÉXITO PARCIAL/.test(r);
      const d20 = (p.tools ?? []).some((t) => t.name === "tirar_habilidad");
      const narr = fallo
        ? "No sale como esperabas. El suelo cede, la oportunidad se escapa y oyes voces que se acercan. ¿Qué haces?"
        : debil
          ? "Lo consigues por poco, y no sin pagar un precio: notas el golpe en las costillas. Delante, la niebla se abre un instante. ¿Qué haces?"
          : "Lo logras con limpieza. Por un momento, la Marca parece darte un respiro. ¿Qué haces ahora?";
      const bloques = [texto(narr)];
      if ((fallo || debil) && d20) bloques.push(herramienta("cambiar_vida", { cantidad: fallo ? -4 : -2, motivo: "consecuencia (simulada)" }));
      else if (fallo || debil) bloques.push(herramienta("aplicar_cambio", { recurso: "salud", cantidad: fallo ? -2 : -1, motivo: "consecuencia (simulada)" }));
      return mensaje(bloques, "tool_use", p);
    }
    return mensaje([], "end_turn", p);
  }
  const accion = typeof contenido === "string" ? contenido : "";
  if (PALABRAS_RIESGO.test(accion)) {
    return mensaje(
      [
        texto("Ilse contiene la respiración y se lanza."),
        (p.tools ?? []).some((t) => t.name === "tirar_habilidad")
          ? herramienta("tirar_habilidad", { habilidad: "atletismo", dificultad: "normal", bonificacion: 0, motivo: accion.slice(0, 80) })
          : herramienta("hacer_movimiento", { movimiento: "enfrentar_peligro", atributo: "agilidad", pista_id: null, bonificacion: 0, motivo: accion.slice(0, 80) }),
      ],
      "tool_use",
      p,
    );
  }
  return mensaje(
    [
      texto(
        `(DJ simulado) «${accion.slice(0, 120)}». El aguanieve sigue cayendo sobre el Vado del Cuervo y la campana, por fin, calla.\n\nBrenna Tallo se cruza de brazos en la puerta de El Tejón Mojado. «Si buscas problemas, aquí sobran», dice.\n[OPCIONES]\n- Entrar en El Tejón Mojado, pedir algo caliente y escuchar qué se dice del campanero\n- Preguntar a Brenna Tallo qué ha pasado con el campanero y por qué nadie sube a la torre | persuasion | normal\n- Trepar al campanario por la fachada para ver quién tira de la cuerda | atletismo | dificil`,
      ),
      herramienta("actualizar_pnj", {
        nombre: "Brenna Tallo",
        descripcion: null,
        actitud: null,
        estado: null,
        ubicacion: null,
        nuevo_conocimiento: null,
        cambio_confianza: 5,
      }),
    ],
    "tool_use",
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
