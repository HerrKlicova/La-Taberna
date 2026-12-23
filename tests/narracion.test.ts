import { describe, expect, it } from "vitest";
import { defectoNarracion, esMeta, limpiarNarracion, narracionDe } from "../src/comun/limpieza";
import { soloMencionado } from "../src/dj/cambiosMundo";
import { soloAverigua } from "../src/dj/ritmo";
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

  it("quita las frases internas y deja la historia como estaba", () => {
    const t = "Pido la tirada de Sigilo.\n\nIlse cruza el patio. Nadie la ve. ¿O sí?\n\nEl jugador ha elegido esperar.\n\n«¡Alto!», grita alguien… Una antorcha se enciende.\n";
    expect(limpiarNarracion(t)).toBe("Ilse cruza el patio. Nadie la ve. ¿O sí?\n\n«¡Alto!», grita alguien… Una antorcha se enciende.");
  });

  // Respuesta real que llegó a la pantalla el 22 de diciembre de 2026.
  const CONTESTACION =
    "Lo que me has pasado es el bloque de instrucciones y del estado de la partida, no la acción de Fénix Rojo, y mezclarlo con la narración rompería el formato que se me pidió. Si quieres, sigo la escena desde donde quedó: Fénix Rojo está derribado en la torre, con la criatura herida entre la paja y Brenna asomada al hueco de la campana. Dime qué hace él ahora y lo narro.";

  it("una contestación de asistente no pasa, ni nueva ni guardada", () => {
    expect(defectoNarracion(CONTESTACION, "Fénix Rojo")).toBe("asistente");
    expect(limpiarNarracion(CONTESTACION)).toBe("");
    expect(narracionDe({ narracion: CONTESTACION, hechos: ["Atacas a la criatura con bastón y fallas.", "NO LO CONSIGUES (10 contra 12)."] })).toBe("Atacas a la criatura con bastón y fallas. No lo consigues.");
  });

  it("una coletilla al empezar se quita de lo ya guardado", () => {
    expect(limpiarNarracion("Sigo la escena en prosa.\n\nExaminas la palma de la criatura atada.")).toBe("Examinas la palma de la criatura atada.");
  });

  it("tampoco pasan la entradilla y la despedida de una respuesta por lo demás buena", () => {
    const t =
      "Lo que sí puedo decirte es lo que ha pasado en la escena.\n\nObservas de cerca los tres arañazos del yugo.\n\nBrenna, desde el borde del hueco, pregunta en voz baja: «¿Qué ves? Dime que no es lo que estoy pensando».\n\nAbajo, la criatura atada respira despacio en la paja.\n\nSi quieres seguir, dime qué haces a continuación: puedes preguntarle a Brenna por qué subía Olvido a la torre, revisar el resto del yugo o bajar a comprobar cómo está la criatura.";
    expect(defectoNarracion(t, "Fénix Rojo")).toBe("interna");
    expect(limpiarNarracion(t)).toBe("Observas de cerca los tres arañazos del yugo.\n\nBrenna, desde el borde del hueco, pregunta en voz baja: «¿Qué ves? Dime que no es lo que estoy pensando».\n\nAbajo, la criatura atada respira despacio en la paja.");
  });

  it.each([
    ["Sigo la escena en prosa.\n\nExaminas la palma de la criatura.", "interna"],
    ["Abres la puerta. Continúo la historia. El pasillo está vacío.", "asistente"],
    ["Abres la puerta y el pasillo está vacío. ¿Qué haces?", "interna"],
    ["Lo que me has pasado no es una acción. Abres la puerta.", "asistente"],
    ["No puedo continuar con esta escena.", "asistente"],
    ["Here is the scene. Abres la puerta.", "interna"],
    ["Abres la puerta. Tienes que superar CD 12.", "interna"],
    ["Fénix Rojo empuja la puerta y entra.", "persona"],
    ["Empujas la puerta y me miras.", "persona"],
    ["Empujas la puerta. «Dime qué quieres, Fénix Rojo», dice Brenna. «Me has pasado una moneda falsa. Si quieres, sigo la historia luego.»", null],
    ["Lees las instrucciones del arcón. —Yo no lo tocaría —dice Orm.\n\n—No puedo ayudarte —añade.", null],
    ["El juglar empieza a narrar la caída de la torre y tú esperas junto al fuego.", null],
  ])("%s → %s", (t, d) => expect(defectoNarracion(t, "Fénix Rojo")).toBe(d));

  it("quita las opciones y las tiradas de los turnos antiguos", () => {
    expect(limpiarNarracion("[Tirada] Atletismo 12\nIlse sube.\n[OPCIONES]\n- Bajar | atletismo | normal | -")).toBe("Ilse sube.");
  });
});

describe("opciones que se pueden hacer aquí", () => {
  // Caso real del 22 de diciembre de 2026: el baúl está en la posada y la escena, en la torre.
  const torre = "Le preguntas a Brenna si Aldric volvió a su posada. Ella niega con la cabeza, sin apartar la vista del hueco.\n\n«Nunca volvió. Su cama sigue deshecha en el piso de arriba, con la manta de lana todavía dentro del baúl.»\n\nEn la escalera, los pasos se detienen.";
  it.each([
    ["Revisar el baúl que Brenna menciona antes de que suban", true],
    ["Registrar la cama de Aldric", true],
    ["Preguntar a Brenna quién más abrió el baúl", false],
    ["Volver a la posada para mirar el baúl", false],
    ["Asomarte al hueco y decirle a Garmund que suba despacio", false],
    ["Bloquear la escalera con una viga", false],
    ["Examinar los arañazos del yugo", false],
  ])("%s: %s", (o, fuera) => expect(soloMencionado(o, torre, "En el yugo hay tres arañazos.")).toBe(fuera));

  it("si ya se ha visto aquí o lo lleva encima, vale", () => {
    expect(soloMencionado("Revisar el baúl", torre, "Un baúl viejo ocupa el rincón.")).toBe(false);
  });
});

describe("acciones que solo averiguan", () => {
  // Las tres opciones de la captura del 23 de diciembre de 2026, y otras.
  it.each([
    ["Preguntar a Garmund si ha visto alguna vez guantes así en el Vado", true],
    ["Acercarte al hueco y observar mejor las manos de la criatura", true],
    ["Preguntar a Brenna si el hombre dejó alguna vez algo al marcharse", true],
    ["Fijarte en la cuerda", true],
    ["le pregunto por el campanero", true],
    ["Me fijo en sus guantes", true],
    ["Asomarte al hueco y gritar que suban", false],
    ["Fijar la puerta con una viga", false],
    ["Recordarle a Brenna lo que te prometió", false],
    ["Rematar a la criatura antes de que rompa la cuerda", false],
    ["Pedir a Brenna que te acompañe a la posada", false],
  ])("%s: %s", (a, si) => expect(soloAverigua(a)).toBe(si));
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
