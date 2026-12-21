import { describe, expect, it } from "vitest";
import { esMeta, filtroNarracion, limpiarNarracion } from "../src/comun/limpieza";
import { conEsquema, esquemaNarrador, leerSalida, lectorNarracion } from "../src/dj/salida";
import { srd5 } from "../src/engine/srd5";

const porTrozos = (texto: string, n: number, f: (t: string) => void) => {
  for (let i = 0; i < texto.length; i += n) f(texto.slice(i, i + n));
};

describe("texto interno", () => {
  it.each([
    "Este movimiento exige una tirada de Agilidad.",
    "Pido la tirada antes de narrar el desenlace.",
    "Voy a registrar el cambio de confianza.",
    "Ahora actualizo con actualizar_pnj la ficha de Brenna.",
    "La acción es arriesgada, así que hago una tirada de Sigilo.",
    "El jugador quiere convencer a Brenna, CD 15.",
    "Tira 1d20 más Persuasión.",
    "Orm pierde 4 puntos de golpe.",
    "Es un éxito parcial: lo consigue con un coste.",
    "[Tirada] Enfrentar peligro: éxito débil",
    "Primero haré la tirada y luego sigo.",
    "Como director de juego, debo mantener la tensión.",
  ])("se reconoce: %s", (f) => expect(esMeta(f)).toBe(true));

  it.each([
    "Ilse tira de la cuerda con las dos manos.",
    "El jugador de dados recoge sus monedas y se marcha.",
    "«Necesito que me hagas un favor», dice Brenna.",
    "Su movimiento es rápido y silencioso.",
    "Orm lanza los dados sobre la mesa y maldice.",
    "«Ahora te toca a ti decidir», murmura el anciano.",
    "Usa la herramienta del herrero para forzar el candado.",
    "La prueba de que Olvido estuvo aquí es una bota.",
    "Brenna resuelve el asunto con un portazo.",
    "Pide otra jarra y espera.",
    "Hace falta valor para subir ahí de noche.",
  ])("no se toca la historia: %s", (f) => expect(esMeta(f)).toBe(false));

  it("el filtro en directo y el completo dan lo mismo, llegue como llegue el texto", () => {
    const t = "Pido la tirada de Sigilo.\n\nIlse cruza el patio. Nadie la ve. ¿O sí?\n\nEl jugador ha elegido esperar.\n\n«¡Alto!», grita alguien… Una antorcha se enciende.\n";
    const limpio = "Ilse cruza el patio. Nadie la ve. ¿O sí?\n\n«¡Alto!», grita alguien… Una antorcha se enciende.";
    expect(limpiarNarracion(t)).toBe(limpio);
    for (const n of [1, 3, 11, 500]) {
      let salida = "";
      const f = filtroNarracion((x) => (salida += x));
      porTrozos(t, n, f.meter);
      f.cerrar();
      expect(salida).toBe(limpio);
    }
  });

  it("quita las opciones y las tiradas de los turnos antiguos", () => {
    expect(limpiarNarracion("[Tirada] Atletismo 12\nIlse sube.\n[OPCIONES]\n- Bajar | atletismo | normal | -")).toBe("Ilse sube.");
  });
});

describe("respuesta del narrador", () => {
  it("saca la narración de un JSON a medio llegar, con escapes partidos", () => {
    const t = 'Ilse dice: "ya". \n\n«Adiós» \\ é';
    const json = JSON.stringify({ narracion: t, opciones: [] }).replace("é", "\\u00e9");
    for (const n of [1, 2, 5]) {
      let salida = "";
      const l = lectorNarracion((x) => (salida += x));
      porTrozos(json, n, l.meter);
      expect(salida).toBe(t);
    }
  });

  it("lee respuestas completas, cortadas y sin formato", () => {
    expect(leerSalida('```json\n{"narracion":"Hola.","oro":2}\n```')).toEqual({ narracion: "Hola.", oro: 2 });
    expect(leerSalida('{"narracion":"Hola. Y')).toEqual({ narracion: "Hola. Y" });
    expect(leerSalida("Hola.")).toEqual({ narracion: "Hola." });
  });

  it("devuelve los valores cerrados a sus mayúsculas", () => {
    const r = conEsquema({ narracion: "NOCHE", momento: "Noche", opciones: [{ texto: "Ir", habilidad: "Persuasion" }], misiones: [{ accion: "Nueva" }] } as never, esquemaNarrador(srd5));
    expect(r).toEqual({ narracion: "NOCHE", momento: "noche", opciones: [{ texto: "Ir", habilidad: "persuasion" }], misiones: [{ accion: "nueva" }] });
  });

  it("el esquema cumple los límites de la API", () => {
    const revisar = (e: Record<string, unknown>): void => {
      if (e.type === "object") {
        const props = e.properties as Record<string, Record<string, unknown>>;
        expect(e.additionalProperties).toBe(false);
        expect(e.required).toEqual(Object.keys(props));
        Object.values(props).forEach(revisar);
      }
      if (e.type === "array") revisar(e.items as Record<string, unknown>);
      for (const k of ["minimum", "maximum", "minLength", "maxLength", "maxItems", "pattern"]) expect(e).not.toHaveProperty(k);
    };
    const e = esquemaNarrador(srd5);
    revisar(e);
    expect(Object.keys(e.properties as object)[0]).toBe("narracion");
  });
});
