import type Anthropic from "@anthropic-ai/sdk";
import type { ClienteLLM, PeticionLLM } from "./claude.js";

// DJ simulado: no llama a la API. Sirve para probar la app sin gastar y en
// los tests. Responde con textos fijos y usa las herramientas como lo haría
// el modelo real (pide una tirada si la acción parece arriesgada).

const PALABRAS_RIESGO = /\b(intento|ataco|salto|corro|trepo|escalo|convenzo|engaño|lucho|golpeo|huyo|robo|me escondo|forcejeo|cruzo|subir|trepar|tirar)\b/i;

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
          { texto: "Buscar un rincón seguro donde recuperar el aliento y vendarse las heridas", habilidad: null, dificultad: null, pnj: null },
          { texto: "Seguir adelante sin mirar atrás antes de que lleguen las voces", habilidad: "atletismo", dificultad: "normal", pnj: null },
          { texto: "Examinar con calma lo que acaba de pasar en busca de pistas", habilidad: "investigacion", dificultad: "facil", pnj: null },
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
  const estado = p.messages.map((m) => (m.role === "system" && typeof m.content === "string" ? m.content : "")).join("\n");
  const pj = /^## (.+)$/m.exec(estado)?.[1] ?? "Ilse";
  const d20 = (p.tools ?? []).some((t) => t.name === "tirar_habilidad");
  const resultados = Array.isArray(contenido)
    ? (contenido.filter((b) => b.type === "tool_result") as Anthropic.ToolResultBlockParam[])
    : [];
  if (resultados.length > 0) {
    const r = resultados.map((b) => (typeof b.content === "string" ? b.content : JSON.stringify(b.content))).join(" ");
    if (/contra (CD )?\d/.test(r)) {
      const fallo = /→ (fallo|FALLO|PIFIA)/.test(r);
      const debil = /éxito débil|ÉXITO PARCIAL/.test(r);
      const narr = fallo
        ? `El peldaño cede bajo la bota de ${pj}, que cae de costado contra la barandilla. Arriba, la cuerda deja de moverse. Quien estuviera tirando de ella ya sabe que alguien sube.`
        : debil
          ? `${pj} llega arriba, pero una astilla le abre la palma de la mano. En la plataforma no hay nadie: solo la cuerda, todavía caliente, y una capucha gris enganchada en un clavo.`
          : `${pj} alcanza la plataforma sin hacer ruido. Un hombre encapuchado está de espaldas, con la cuerda enrollada en la muñeca y una runa de escarcha tatuada en la palma.`;
      const bloques = [texto(`${narr}\n${OPCIONES_TORRE}`)];
      if ((fallo || debil) && d20) bloques.push(herramienta("cambiar_vida", { cantidad: fallo ? -4 : -2, motivo: "Golpe en la escalera" }));
      else if (fallo || debil) bloques.push(herramienta("aplicar_cambio", { recurso: "salud", cantidad: fallo ? -2 : -1, motivo: "consecuencia (simulada)" }));
      bloques.push(herramienta("mover_a", { lugar: "Campanario del Vado", momento: "noche", escena: "torre" }));
      return mensaje(bloques, "tool_use", p);
    }
    return mensaje([], "end_turn", p);
  }
  const accion = typeof contenido === "string" ? contenido : "";
  if (d20 && /\b(preguntar?|persuadir|convencer|pedir)\b/i.test(accion) && /anunciaba una tirada: persuasion/.test(estado)) {
    return mensaje(
      [
        texto(`${pj} apoya los codos en la barra y espera a que Brenna Tallo termine de secar la jarra.\n\n«Alguien tiene que subir a esa torre. Prefiero hacerlo sabiendo a qué me enfrento.»`),
        herramienta("tirar_habilidad", { habilidad: "persuasion", dificultad: "normal", bonificacion: 0, motivo: "convencer a Brenna de que hable", pnj: "Brenna Tallo" }),
      ],
      "tool_use",
      p,
    );
  }
  if (PALABRAS_RIESGO.test(accion)) {
    return mensaje(
      [
        texto(`${pj} se abre paso entre los vecinos y sube los primeros peldaños de la torre de dos en dos. La madera está helada y cruje con cada paso.`),
        d20
          ? herramienta("tirar_habilidad", { habilidad: "atletismo", dificultad: "normal", bonificacion: 0, motivo: "subir la escalera helada", pnj: null })
          : herramienta("hacer_movimiento", { movimiento: "enfrentar_peligro", atributo: "agilidad", pista_id: null, bonificacion: 0, motivo: accion.slice(0, 80) }),
      ],
      "tool_use",
      p,
    );
  }
  return mensaje(
    [
      texto(
        `${pj} empuja la puerta de El Tejón Mojado y deja fuera el aguanieve. Huele a nabos hervidos y a leña húmeda. Detrás de la barra, una mujer pelirroja seca jarras con un trapo gris.\n\n«Si vienes por la campana, llegas tarde», dice Brenna Tallo sin levantar la vista. «Maese Olvido no se ha ido. Se lo han llevado.»\n\nJunto al fuego, dos leñadores dejan de hablar. Uno se guarda algo en la manga y busca la puerta con los ojos.\n[OPCIONES]\n- Preguntar a Brenna Tallo qué vio anoche en el campanario y por qué nadie se atreve a subir | persuasion | normal | Brenna Tallo\n- Cortarle el paso al leñador y exigirle que enseñe lo que acaba de guardarse en la manga | intimidacion | normal | -\n- Volver a la plaza y trepar al campanario por la fachada para ver quién tira de la cuerda | atletismo | dificil | -\n- Pedir un guiso caliente y sentarse cerca de los leñadores para escuchar lo que dicen`,
      ),
      herramienta("mover_a", { lugar: "El Tejón Mojado", momento: null, escena: "posada" }),
      herramienta("actualizar_pnj", {
        nombre: "Brenna Tallo",
        descripcion: null,
        actitud: null,
        estado: null,
        ubicacion: null,
        nuevo_conocimiento: null,
        cambio_confianza: 6,
        motivo_confianza: "Entró preguntando por Olvido y no por el precio de la cerveza",
      }),
      ...(d20 && !estado.includes("«El campanero desaparecido»")
        ? [
            herramienta("gestionar_mision", {
              accion: "crear",
              titulo: "El campanero desaparecido",
              descripcion: "Maese Olvido ha desaparecido del Vado del Cuervo y la campana sigue sonando sola.",
              objetivo: "Averiguar quién se llevó a Maese Olvido",
              nota: "Brenna vio una luz verde en el campanario.",
              xp: 30,
            }),
          ]
        : []),
    ],
    "tool_use",
    p,
  );
}

const OPCIONES_TORRE = `[OPCIONES]
- Registrar la plataforma a la luz del farol en busca de huellas o de algo que dejara Maese Olvido | investigacion | facil | -
- Tirar de la cuerda con fuerza para obligar a salir a quien se esconde al otro lado | cuerpo_a_cuerpo | dificil | -
- Bajar con cuidado y contar en la posada lo que hay en la torre antes de seguir`;

export function clienteSimulado(): ClienteLLM {
  return {
    async stream(p, alTexto) {
      const m = respuesta(p);
      for (const b of m.content) {
        if (b.type === "text") {
          for (const palabra of b.text.split(/(?<= )/)) {
            alTexto(palabra);
            await new Promise((r) => setTimeout(r, Number(process.env.DJ_SIMULADO_PAUSA ?? 5)));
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
