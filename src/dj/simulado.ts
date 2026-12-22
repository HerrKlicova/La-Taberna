import type Anthropic from "@anthropic-ai/sdk";
import type { ClienteLLM, PeticionLLM } from "./claude.js";

// DJ simulado: no llama a la API. Sirve para probar la app sin gastar y en los
// tests. Responde con textos fijos, con el mismo formato que el modelo real.

type Esquema = { type?: string; enum?: string[]; properties?: Record<string, Esquema> };

/** Respuesta en blanco que cumple el esquema: lo que devuelve el modelo si nada cambia. */
function vacio(e: Esquema): unknown {
  if (e.enum) return e.enum[0];
  if (e.type === "object") return Object.fromEntries(Object.entries(e.properties ?? {}).map(([k, v]) => [k, vacio(v)]));
  if (e.type === "array") return [];
  if (e.type === "boolean") return false;
  return e.type === "integer" || e.type === "number" ? 0 : "";
}

function mensaje(p: PeticionLLM, salida: unknown): Anthropic.Message {
  const texto = JSON.stringify(salida);
  const total = Math.ceil((p.system.map((b) => b.text).join("").length + JSON.stringify(p.messages).length) / 3.5);
  return {
    id: `msg_simulado_${Math.random().toString(36).slice(2)}`,
    type: "message",
    role: "assistant",
    model: p.modelo,
    content: [{ type: "text", text: texto, citations: null }],
    stop_reason: "end_turn",
    stop_sequence: null,
    usage: { input_tokens: Math.min(total, 900), cache_creation_input_tokens: 300, cache_read_input_tokens: Math.max(0, total - 1200), output_tokens: Math.ceil(texto.length / 3.5) },
  } as unknown as Anthropic.Message;
}

const textoDeMensaje = (m: Anthropic.MessageParam | undefined): string =>
  typeof m?.content === "string" ? m.content : (m?.content ?? []).map((b) => (b.type === "text" ? b.text : "")).join("");
const ultimo = (p: PeticionLLM, rol: string) => textoDeMensaje([...p.messages].reverse().find((m) => m.role === rol));

const opcion = (texto: string, habilidad = "", dificultad = "", persona = "") => ({ texto, habilidad, dificultad, persona });

const OPCIONES_TORRE = [
  opcion("Registrar la plataforma a la luz del farol en busca de huellas o de algo que dejara Maese Olvido", "investigacion", "facil"),
  opcion("Tirar de la cuerda con fuerza para obligar a salir a quien se esconde al otro lado", "atletismo", "media"),
  opcion("Lanzarse contra el encapuchado antes de que tenga tiempo de avisar a los suyos", "ataque"),
];
const OPCIONES_COMBATE = [
  opcion("Volcar el brasero entre los dos para cortarle el paso y ganar un respiro", "atletismo", "media"),
  opcion("Gritarle que los vecinos ya suben por la escalera, a ver si pierde los nervios", "engano", "media"),
];
const OPCIONES_POSADA = [
  opcion("Preguntar a Brenna Tallo qué vio anoche en el campanario y por qué nadie se atreve a subir", "persuasion", "media", "Brenna Tallo"),
  opcion("Cortarle el paso al leñador y exigirle que enseñe lo que acaba de guardarse en la manga", "intimidacion", "media"),
  opcion("Pedir un guiso caliente y sentarse cerca de los leñadores para escuchar lo que dicen"),
];

/** Haiku traduciendo el texto libre. */
function interpretar(p: PeticionLLM, base: Record<string, unknown>): Record<string, unknown> {
  const accion = /El jugador escribe: ([\s\S]*)$/.exec(ultimo(p, "user"))?.[1] ?? "";
  const guia = p.system.map((b) => b.text).join("");
  const enCombate = guia.includes("Está en combate");
  if (/descans(o|ar).*(corto|hora)|una hora/i.test(accion)) return { ...base, tipo: "descanso_corto" };
  if (/dorm(ir|imos)|duermo|acamp/i.test(accion)) return { ...base, tipo: "descanso_largo" };
  if (/\b(huyo|huir|escapo)\b/i.test(accion)) return { ...base, tipo: "huir" };
  if (/\b(ataco|golpeo|disparo|apuñalo|lucho)\b/i.test(accion)) return { ...base, tipo: "atacar", ...(enCombate ? {} : { objetivo: "Encapuchado", enemigos: [{ nombre: "Encapuchado", perfil: "bandido" }] }) };
  const prueba = (habilidad: string, persona = "") => ({ ...base, tipo: "prueba", habilidad, dificultad: "media", persona });
  if (/\b(salto|trepo|escalo|subo|corro|cruzo|forcejeo)\b/i.test(accion)) return prueba("atletismo");
  if (/\b(convenzo|persuado|pido|ruego)\b/i.test(accion)) return prueba("persuasion", "Brenna Tallo");
  if (/\b(busco|registro|examino|investigo)\b/i.test(accion)) return prueba("investigacion");
  if (/\b(me escondo|sigilo)\b/i.test(accion)) return prueba("sigilo");
  return { ...base, tipo: "narrar" };
}

function narrar(p: PeticionLLM, base: Record<string, unknown>): Record<string, unknown> {
  const bloques = (p.messages.at(-1)!.content as Anthropic.TextBlockParam[]).map((b) => b.text);
  const estado = bloques.find((b) => b.startsWith("# Estado actual")) ?? "";
  const encargo = bloques.find((b) => b.startsWith("# Qué ocurre ahora")) ?? "";
  const [accion = "", resuelto = ""] = encargo.split("\n\nEscribe el JSON")[0]!.split("\n\nYa resuelto:\n");
  const combate = /EN COMBATE/.test(estado);
  if (combate) {
    return {
      ...base,
      narracion: "Giras sobre las tablas heladas y buscas un hueco en su guardia. El encapuchado responde con un tajo corto, sin apartar los ojos de la escalera.\n\n«No sabes en lo que te estás metiendo», escupe, y se coloca entre la campana y tú.",
      opciones: OPCIONES_COMBATE,
    };
  }
  if (/venc|derrota|muere|cae|escapa/i.test(resuelto)) {
    return {
      ...base,
      narracion: "La campana deja de moverse. Recuperas el aliento junto a la barandilla y ves, en el suelo, un saquito de cuero que se le ha caído al encapuchado.\n\nDentro hay unas monedas y una llave de hierro con una runa de escarcha.",
      opciones: OPCIONES_TORRE.slice(0, 2),
      objetos: [{ accion: "gana", nombre: "Llave de hierro con una runa", tipo: "objeto", detalle: "La llevaba el encapuchado del campanario", cantidad: 1 }],
      oro: 1.5,
    };
  }
  if (/CONSIGUE/.test(resuelto)) {
    const mal = /NO LO CONSIGUE/.test(resuelto);
    return {
      ...base,
      narracion: mal
        ? "El peldaño cede bajo tu bota y caes de costado contra la barandilla. Arriba, la cuerda deja de moverse. Quien estuviera tirando de ella ya sabe que alguien sube."
        : "Alcanzas la plataforma sin hacer ruido. Un hombre encapuchado está de espaldas, con la cuerda enrollada en la muñeca y una runa de escarcha tatuada en la palma.",
      opciones: OPCIONES_TORRE,
      lugar: "Campanario del Vado",
      escena: "torre",
      momento: "noche",
      ...(mal ? { dano: "1d4", dano_tipo: "contundente", dano_causa: "Caída en la escalera" } : { enemigos_nuevos: /encapuchado/i.test(accion) ? [{ nombre: "Encapuchado", perfil: "bandido" }] : [] }),
    };
  }
  if (/descansa|duerme/.test(resuelto)) {
    return { ...base, narracion: "Descansas cerca del fuego de El Tejón Mojado. Cuando abres los ojos, la posada sigue en silencio y la campana ha vuelto a sonar, una sola vez.", opciones: OPCIONES_POSADA };
  }
  return {
    ...base,
    narracion: "Empujas la puerta de El Tejón Mojado y dejas fuera el aguanieve. Detrás de la barra, una mujer pelirroja seca jarras con un trapo gris.\n\n«Si vienes por la campana, llegas tarde», dice Brenna Tallo sin levantar la vista. «Maese Olvido no se ha ido. Se lo han llevado.»\n\nJunto al fuego, dos leñadores dejan de hablar. Uno se guarda algo en la manga y busca la puerta con los ojos.",
    opciones: OPCIONES_POSADA,
    lugar: "El Tejón Mojado",
    escena: "posada",
    personas: [{ nombre: "Brenna Tallo", descripcion: "", actitud: "", estado: "", ubicacion: "El Tejón Mojado", aprende: "", confianza: 6, recuerdo: "Entró preguntando por Olvido y no por el precio de la cerveza" }],
    misiones: estado.includes("«El campanero desaparecido»")
      ? []
      : [
          {
            accion: "nueva",
            titulo: "El campanero desaparecido",
            descripcion: "Maese Olvido ha desaparecido del Vado del Cuervo y la campana sigue sonando sola.",
            objetivo: "Averiguar quién se llevó a Maese Olvido",
            nota: "Brenna vio una luz verde en el campanario.",
            recompensa: "media",
          },
        ],
  };
}

function responder(p: PeticionLLM): Anthropic.Message {
  const esquema = (p.formatoJson ?? {}) as Esquema;
  const campos = esquema.properties ?? {};
  const base = vacio(esquema) as Record<string, unknown>;
  if (campos.narracion) return mensaje(p, narrar(p, base));
  if (campos.tipo) return mensaje(p, interpretar(p, base));
  if (campos.opciones) return mensaje(p, { opciones: OPCIONES_POSADA });
  return mensaje(p, { ...base, resumen: "(Resumen simulado) El personaje siguió investigando en el Vado del Cuervo." });
}

export function clienteSimulado(): ClienteLLM {
  return {
    async stream(p, alTexto) {
      const m = responder(p);
      const texto = m.content.map((b) => (b.type === "text" ? b.text : "")).join("");
      for (const palabra of texto.split(/(?<= )/)) {
        alTexto(palabra);
        await new Promise((r) => setTimeout(r, Number(process.env.DJ_SIMULADO_PAUSA ?? 5)));
      }
      return m;
    },
    async crear(p) {
      return responder(p);
    },
  };
}
