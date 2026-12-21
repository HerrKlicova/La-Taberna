// Opciones sugeridas al final de cada turno. El narrador las escribe tras la
// marca [OPCIONES]; el servidor las separa del texto para mostrarlas como botones.
// Formato de cada línea: "- Texto de la acción | habilidad | dificultad | PNJ" (las
// tres últimas partes son opcionales).

import type { Opcion } from "./mundo.js";

const VACIO = new Set(["", "-", "ninguna", "ninguno", "null", "no"]);

export function parsearOpcion(linea: string): Opcion {
  const [texto = "", hab, dif, pnj] = linea.split("|").map((x) => x.trim());
  const limpio = (x: string | undefined) => {
    const v = (x ?? "").toLocaleLowerCase("es").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, "_");
    return VACIO.has(v) ? null : v;
  };
  return { texto, habilidad: limpio(hab), dificultad: limpio(dif), pnj: limpio(pnj) === null ? null : pnj! };
}

export const MARCA_OPCIONES = "[OPCIONES]";

/** Separa la narración de las opciones que van tras la marca. */
export function separarOpciones(texto: string): { narracion: string; opciones: Opcion[] } {
  const i = texto.indexOf(MARCA_OPCIONES);
  if (i < 0) return { narracion: texto.trim(), opciones: [] };
  const opciones = texto
    .slice(i + MARCA_OPCIONES.length)
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => /^([-*•]|\d+[.)])\s+/.test(l))
    .map((l) => l.replace(/^([-*•]|\d+[.)])\s+/, "").replace(/[»"]+$/, "").trim())
    .filter(Boolean)
    .slice(0, 4)
    .map(parsearOpcion)
    .filter((o) => o.texto);
  return { narracion: texto.slice(0, i).trim(), opciones };
}

/**
 * Filtro para el streaming: deja pasar el texto hasta la marca y retiene lo que
 * podría ser el principio de la marca partida entre dos fragmentos.
 */
export function filtroMarca(emitir: (t: string) => void): { meter: (delta: string) => void; cerrar: () => void } {
  let total = "";
  let enviado = 0;
  let marcaVista = false;
  const enviarHasta = (n: number) => {
    if (n > enviado) {
      emitir(total.slice(enviado, n));
      enviado = n;
    }
  };
  return {
    meter(delta) {
      if (marcaVista) return;
      total += delta;
      const i = total.indexOf(MARCA_OPCIONES);
      if (i >= 0) {
        marcaVista = true;
        enviarHasta(i);
        return;
      }
      // Retiene el sufijo que coincide con el principio de la marca.
      let retener = 0;
      for (let k = Math.min(MARCA_OPCIONES.length - 1, total.length); k > 0; k--) {
        if (MARCA_OPCIONES.startsWith(total.slice(-k))) {
          retener = k;
          break;
        }
      }
      enviarHasta(total.length - retener);
    },
    cerrar() {
      if (!marcaVista) enviarHasta(total.length);
    },
  };
}

export function schemaOpciones(habilidades: string[], dificultades: string[]): Record<string, unknown> {
  return {
    type: "object",
    properties: {
      opciones: {
        type: "array",
        items: {
          type: "object",
          properties: {
            texto: { type: "string" },
            habilidad: { anyOf: [{ type: "string", enum: habilidades }, { type: "null" }] },
            dificultad: { anyOf: [{ type: "string", enum: dificultades }, { type: "null" }] },
            pnj: { anyOf: [{ type: "string" }, { type: "null" }] },
          },
          required: ["texto", "habilidad", "dificultad", "pnj"],
          additionalProperties: false,
        },
      },
    },
    required: ["opciones"],
    additionalProperties: false,
  };
}

export const SISTEMA_OPCIONES =
  "Eres el ayudante de un director de juego de rol en español. Te dan el final de una escena. Propón 3 acciones distintas que el personaje jugador podría hacer ahora: una prudente, una arriesgada y una social o ingeniosa. Cada una es una frase en infinitivo de 10 a 22 palabras, concreta y ligada a la escena (nombra a las personas, objetos y lugares implicados y qué busca conseguir). Ejemplo: «Aceptar la taza de té de Brenna y preguntarle cuánto le debe por la noche y qué sabe del campanero». Si la acción exigiría tirada, indica la habilidad y la dificultad prevista; si no, null. En pnj pon el nombre de la persona a la que se dirige, o null. Responde solo con el JSON pedido.";
