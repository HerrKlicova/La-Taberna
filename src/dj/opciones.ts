// Opciones sugeridas al final de cada turno. El narrador las escribe tras la
// marca [OPCIONES]; el servidor las separa del texto para mostrarlas como botones.

export const MARCA_OPCIONES = "[OPCIONES]";

/** Separa la narración de las opciones que van tras la marca. */
export function separarOpciones(texto: string): { narracion: string; opciones: string[] } {
  const i = texto.indexOf(MARCA_OPCIONES);
  if (i < 0) return { narracion: texto.trim(), opciones: [] };
  const opciones = texto
    .slice(i + MARCA_OPCIONES.length)
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => /^([-*•]|\d+[.)])\s+/.test(l))
    .map((l) => l.replace(/^([-*•]|\d+[.)])\s+/, "").replace(/[»"]+$/, "").trim())
    .filter(Boolean)
    .slice(0, 4);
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

export const SCHEMA_OPCIONES = {
  type: "object",
  properties: { opciones: { type: "array", items: { type: "string" } } },
  required: ["opciones"],
  additionalProperties: false,
};

export const SISTEMA_OPCIONES =
  "Eres el ayudante de un director de juego de rol en español. Te dan el final de una escena. Propón entre 2 y 4 acciones concretas y distintas que el personaje podría hacer ahora (una prudente, una arriesgada, una social…), en primera persona. Si una exigiría tirada, añade el atributo entre paréntesis al final: (Agilidad), (Corazón), (Hierro), (Sombra) o (Ingenio). Responde solo con el JSON pedido.";
