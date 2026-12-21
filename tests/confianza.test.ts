import { describe, expect, it } from "vitest";
import { bonoConfianza, buscarPnj, nivelConfianza } from "../src/comun/confianza";
import { deducirEscena, escenaDeLugar, luzDeMomento } from "../src/comun/escenas";
import { parsearOpcion } from "../src/dj/opciones";
import { d20 } from "../src/engine/d20";
import { rngFijo } from "../src/engine/rng";

describe("confianza", () => {
  it("etiquetas y bonos por tramos", () => {
    expect([-80, -45, -15, 0, 15, 45, 80].map(nivelConfianza)).toEqual(["enemigo", "hostil", "desconfiado", "neutral", "curioso", "amistoso", "leal"]);
    expect([-80, 0, 80].map(bonoConfianza)).toEqual([-3, 0, 3]);
  });

  it("encuentra a un PNJ por parte del nombre, si no es ambiguo", () => {
    const l = [{ nombre: "Brenna Tallo" }, { nombre: "Orm Tallo" }];
    expect(buscarPnj(l, "brenna")?.nombre).toBe("Brenna Tallo");
    expect(buscarPnj(l, "Tallo")).toBeNull();
  });

  it("cuenta al convencer, pero no en otras tiradas", () => {
    const f = d20.crearFicha({ arquetipo: "guerrero" });
    const ctx = { confianza: () => ({ nombre: "Brenna Tallo", confianza: 40 }) };
    const tirar = (habilidad: string) =>
      d20.resolverHerramienta({ habilidad, dificultad: "normal", bonificacion: 0, motivo: "x", pnj: "Brenna" }, f, rngFijo([10]), ctx).resultado.dados;
    expect(tirar("persuasion")).toMatchObject({ confianza: 2, total: 12, pnj: "Brenna Tallo" });
    expect(tirar("percepcion")).toMatchObject({ confianza: 0, pnj: null });
  });

  it("la tirada anunciada en la opción se respeta", () => {
    const e = d20.respetarAnuncio!({ habilidad: "engano", dificultad: "muy_dificil", bonificacion: -2, motivo: "m", pnj: null }, { habilidad: "persuasion", dificultad: "facil", pnj: "Brenna" });
    expect(e).toEqual({ habilidad: "persuasion", dificultad: "facil", bonificacion: 0, motivo: "m", pnj: "Brenna" });
  });

  it("las opciones pueden nombrar a un PNJ", () => {
    expect(parsearOpcion("Pedir la llave | persuasión | difícil | Brenna Tallo")).toEqual({ texto: "Pedir la llave", habilidad: "persuasion", dificultad: "dificil", pnj: "Brenna Tallo" });
    expect(parsearOpcion("Trepar | atletismo | normal | -").pnj).toBeNull();
  });
});

describe("escenas", () => {
  const lugares = [
    { nombre: "El Tejón Mojado", descripcion: "La posada del Vado.", escena: "posada" },
    { nombre: "Vado del Cuervo", descripcion: "Poblado con una torre de madera.", escena: "pueblo" },
  ];
  it("usa el lugar conocido, o el detalle si dice algo por sí mismo", () => {
    expect(escenaDeLugar("El Tejón Mojado, junto al fuego", lugares)).toBe("posada");
    expect(escenaDeLugar("Vado del Cuervo", lugares)).toBe("pueblo");
    expect(escenaDeLugar("Vado del Cuervo, campanario", lugares)).toBe("torre");
    expect(escenaDeLugar("Un sitio cualquiera", lugares)).toBe("camino");
    expect(deducirEscena("Cueva de los ecos")).toBe("cueva");
  });
  it("traduce el momento del día a una luz", () => {
    expect(["amanecer", "mañana", "tarde", "anochecer", "noche", "madrugada"].map(luzDeMomento)).toEqual(["alba", "dia", "dia", "ocaso", "noche", "noche"]);
  });
});
