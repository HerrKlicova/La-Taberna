import { describe, expect, it } from "vitest";
import { buscarPnj, nivelConfianza } from "../src/comun/confianza";
import { deducirEscena, escenaDeLugar, luzDeMomento } from "../src/comun/escenas";

describe("confianza", () => {
  it("etiquetas por tramos", () => {
    expect([-80, -45, -15, 0, 15, 45, 80].map(nivelConfianza)).toEqual(["enemigo", "hostil", "desconfiado", "neutral", "curioso", "amistoso", "leal"]);
  });

  it("encuentra a un PNJ por parte del nombre, si no es ambiguo", () => {
    const l = [{ nombre: "Brenna Tallo" }, { nombre: "Orm Tallo" }];
    expect(buscarPnj(l, "brenna")?.nombre).toBe("Brenna Tallo");
    expect(buscarPnj(l, "Tallo")).toBeNull();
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
