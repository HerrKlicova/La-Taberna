import { ESCENAS } from "../comun/escenas.js";
import type { SistemaReglas } from "../engine/tipos.js";
import { AVANCES, EFECTOS } from "./ritmo.js";

// El narrador responde con un único JSON. `narracion` va primero para poder
// enseñarla según llega; el resto son cambios que el código comprueba y aplica.
// Así no hay ningún sitio donde el modelo pueda «pensar en voz alta».

export const MOMENTOS = ["amanecer", "mañana", "mediodía", "tarde", "anochecer", "noche", "madrugada"] as const;

const str = { type: "string" };
const objeto = (properties: Record<string, unknown>) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });

/** Dónde está lo que toca una opción. Las de «otro_sitio» no se enseñan. */
export const DONDE = ["aqui", "se_marcha", "otro_sitio"] as const;

export function esquemaOpciones(sistema: SistemaReglas<any, any, any>): Record<string, unknown> {
  return {
    type: "array",
    items: objeto({
      texto: str,
      donde: { type: "string", enum: [...DONDE] },
      efecto: { type: "string", enum: [...EFECTOS] },
      habilidad: { type: "string", enum: ["", "ataque", ...sistema.habilidades.map((h) => h.id)] },
      dificultad: { type: "string", enum: ["", ...sistema.dificultades.map((d) => d.id)] },
      persona: str,
    }),
  };
}

export function esquemaNarrador(sistema: SistemaReglas<any, any, any>): Record<string, unknown> {
  return objeto({
    narracion: str,
    // Antes que las opciones, para que se escriban pensando en ello.
    asunto: str,
    avance: { type: "string", enum: [...AVANCES] },
    opciones: esquemaOpciones(sistema),
    lugar: str,
    escena: { type: "string", enum: ["", ...ESCENAS] },
    momento: { type: "string", enum: ["", ...MOMENTOS] },
    personas: {
      type: "array",
      items: objeto({ nombre: str, descripcion: str, actitud: str, estado: str, ubicacion: str, aprende: str, confianza: { type: "integer" }, recuerdo: str }),
    },
    relojes: { type: "array", items: objeto({ nombre: str, avance: { type: "integer" } }) },
    hechos: { type: "array", items: objeto({ titulo: str, contenido: str, palabras_clave: { type: "array", items: str }, secreto: { type: "boolean" } }) },
    escena_cerrada: str,
    ...sistema.esquemaSalida,
  });
}

/**
 * Saca el valor de «narracion» de un JSON que va llegando a trozos y lo va
 * emitiendo ya sin escapar.
 */
export function lectorNarracion(emitir: (t: string) => void): { meter(delta: string): void; texto(): string; completa(): boolean } {
  let crudo = "";
  let pos = -1; // posición de lectura dentro de la cadena; -1 si aún no ha empezado
  let fin = false;
  let total = "";
  return {
    meter(delta) {
      if (fin) return;
      crudo += delta;
      if (pos < 0) {
        const m = /"narracion"\s*:\s*"/.exec(crudo);
        if (!m) return;
        pos = m.index + m[0].length;
      }
      let salida = "";
      while (pos < crudo.length) {
        const c = crudo[pos]!;
        if (c === '"') {
          fin = true;
          break;
        }
        if (c !== "\\") {
          salida += c;
          pos += 1;
          continue;
        }
        const e = crudo[pos + 1];
        if (e === undefined) break;
        if (e === "u") {
          const hex = crudo.slice(pos + 2, pos + 6);
          if (hex.length < 4) break;
          salida += String.fromCharCode(Number.parseInt(hex, 16));
          pos += 6;
        } else {
          salida += { n: "\n", t: " ", r: "", b: "", f: "" }[e] ?? e;
          pos += 2;
        }
      }
      if (salida) {
        total += salida;
        emitir(salida);
      }
    },
    texto: () => total,
    completa: () => fin,
  };
}

/** Lee la respuesta completa. Si viene cortada o sin formato, salva al menos la narración. */
export function leerSalida(texto: string): Record<string, unknown> & { narracion: string } {
  const i = texto.indexOf("{");
  if (i >= 0) {
    try {
      const d = JSON.parse(texto.slice(i, texto.lastIndexOf("}") + 1)) as Record<string, unknown>;
      if (typeof d.narracion === "string") return d as Record<string, unknown> & { narracion: string };
    } catch {
      // Cortada: se rescata lo que haya llegado de la narración.
    }
    const l = lectorNarracion(() => {});
    l.meter(texto);
    if (l.texto()) return { narracion: l.texto() };
  }
  return { narracion: i >= 0 ? texto.slice(0, i).trim() : texto.trim() };
}

type Esquema = { type?: string; enum?: string[]; properties?: Record<string, Esquema>; items?: Esquema };

/** La API garantiza la forma, pero no las mayúsculas de los valores cerrados: se devuelven a las del esquema. */
export function conEsquema<T>(valor: T, esquema: unknown): T {
  const ir = (v: unknown, e: Esquema | undefined): unknown => {
    if (!e) return v;
    if (e.enum && typeof v === "string") return e.enum.find((x) => x.toLocaleLowerCase("es") === v.trim().toLocaleLowerCase("es")) ?? v;
    if (Array.isArray(v)) return v.map((x) => ir(x, e.items));
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, ir(x, e.properties?.[k])]));
    return v;
  };
  return ir(valor, esquema as Esquema) as T;
}
