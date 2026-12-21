import { describe, expect, it } from "vitest";
import { ironsworn, type FichaIronsworn } from "../src/engine/ironsworn/index.js";
import { rngConSemilla, rngFijo } from "../src/engine/rng.js";
import { oraculoSiNo } from "../src/engine/oraculos.js";

function fichaBase(): FichaIronsworn {
  return ironsworn.crearFicha({
    atributos: { agilidad: 3, corazon: 2, hierro: 2, sombra: 1, ingenio: 1 },
    votoInicial: "Vengar a mi hermana",
    inventario: ["espada", "cuerda"],
  });
}

describe("creación de ficha", () => {
  it("crea la ficha con valores iniciales y el voto", () => {
    const f = fichaBase();
    expect(f.salud).toBe(5);
    expect(f.impulso).toBe(2);
    expect(f.pistas[0]).toMatchObject({ id: "p1", tipo: "voto", rango: "extremo", ticks: 0 });
  });
  it("rechaza un reparto de atributos incorrecto", () => {
    expect(() =>
      ironsworn.crearFicha({ atributos: { agilidad: 3, corazon: 3, hierro: 2, sombra: 1, ingenio: 1 }, votoInicial: "Algo" }),
    ).toThrow();
  });
});

describe("tirada de acción", () => {
  it("éxito fuerte cuando supera ambos d10", () => {
    // d6=5 + agilidad 3 = 8 contra 2 y 7
    const { ficha, resultado } = ironsworn.resolver(
      { movimiento: "enfrentar_peligro", atributo: "agilidad", pistaId: null, bonificacion: 0 },
      fichaBase(),
      rngFijo([5, 2, 7]),
    );
    expect(resultado.grado).toBe("exito_fuerte");
    expect(resultado.dados.puntuacion).toBe(8);
    expect(ficha.impulso).toBe(3);
    expect(resultado.consecuenciaExigida).toBeNull();
  });

  it("éxito débil exige consecuencia", () => {
    const { resultado } = ironsworn.resolver(
      { movimiento: "enfrentar_peligro", atributo: "agilidad", pistaId: null, bonificacion: 0 },
      fichaBase(),
      rngFijo([2, 3, 9]),
    );
    expect(resultado.grado).toBe("exito_debil");
    expect(resultado.consecuenciaExigida?.cantidad).toBe(1);
  });

  it("fallo con giro si los d10 son dobles", () => {
    const { resultado } = ironsworn.resolver(
      { movimiento: "enfrentar_peligro", atributo: "sombra", pistaId: null, bonificacion: 0 },
      fichaBase(),
      rngFijo([1, 8, 8]),
    );
    expect(resultado.grado).toBe("fallo");
    expect(resultado.giro).toBe(true);
    expect(resultado.consecuenciaExigida?.cantidad).toBe(2);
  });

  it("empate con el d10 no lo supera", () => {
    const { resultado } = ironsworn.resolver(
      { movimiento: "obtener_ventaja", atributo: "ingenio", pistaId: null, bonificacion: 0 },
      fichaBase(),
      rngFijo([4, 5, 5]),
    );
    expect(resultado.grado).toBe("fallo");
  });

  it("el impulso negativo anula el dado de acción si coincide", () => {
    const f = fichaBase();
    f.impulso = -4;
    const { resultado } = ironsworn.resolver(
      { movimiento: "enfrentar_peligro", atributo: "agilidad", pistaId: null, bonificacion: 0 },
      f,
      rngFijo([4, 2, 2]),
    );
    expect(resultado.dados.impulsoCancela).toBe(true);
    expect(resultado.dados.puntuacion).toBe(3);
  });

  it("rechaza un atributo no permitido", () => {
    expect(() =>
      ironsworn.resolver({ movimiento: "recabar_informacion", atributo: "hierro", pistaId: null, bonificacion: 0 }, fichaBase(), rngFijo([1, 1, 1])),
    ).toThrow(/Ingenio/);
  });

  it("no modifica la ficha original", () => {
    const f = fichaBase();
    ironsworn.resolver({ movimiento: "obtener_ventaja", atributo: "agilidad", pistaId: null, bonificacion: 0 }, f, rngFijo([6, 1, 1]));
    expect(f.impulso).toBe(2);
  });

  it("es determinista con semilla", () => {
    const p = { movimiento: "enfrentar_peligro", atributo: "agilidad", pistaId: null, bonificacion: 0 };
    const a = ironsworn.resolver(p, fichaBase(), rngConSemilla(42)).resultado;
    const b = ironsworn.resolver(p, fichaBase(), rngConSemilla(42)).resultado;
    expect(a.dados).toEqual(b.dados);
  });
});

describe("pistas de progreso", () => {
  it("golpear marca progreso en la pista de combate", () => {
    let f = fichaBase();
    f = ironsworn.aplicarHerramienta("crear_pista", { tipo: "combate", titulo: "Lobo gris", rango: "peligroso" }, f)!.ficha;
    const { ficha } = ironsworn.resolver({ movimiento: "golpear", atributo: "hierro", pistaId: "p2", bonificacion: 0 }, f, rngFijo([6, 1, 2]));
    expect(ficha.pistas[1]!.ticks).toBe(16); // 2 marcas x 8 ticks
  });

  it("cumplir voto con éxito fuerte da experiencia y cierra la pista", () => {
    const f = fichaBase();
    f.pistas[0]!.ticks = 40; // progreso 10
    const { ficha, resultado } = ironsworn.resolver({ movimiento: "cumplir_voto", atributo: null, pistaId: "p1", bonificacion: 0 }, f, rngFijo([3, 9]));
    expect(resultado.grado).toBe("exito_fuerte");
    expect(ficha.pistas[0]!.terminada).toBe(true);
    expect(ficha.experiencia).toBe(4);
  });

  it("un movimiento de progreso sin pista da error", () => {
    expect(() =>
      ironsworn.resolver({ movimiento: "terminar_combate", atributo: null, pistaId: null, bonificacion: 0 }, fichaBase(), rngFijo([1, 1])),
    ).toThrow(/pista/);
  });
});

describe("herramientas del narrador", () => {
  it("aplicar_cambio respeta los límites y marca condiciones", () => {
    const r = ironsworn.aplicarHerramienta("aplicar_cambio", { recurso: "salud", cantidad: -3, motivo: "x" }, fichaBase())!;
    const r2 = ironsworn.aplicarHerramienta("aplicar_cambio", { recurso: "salud", cantidad: -3, motivo: "y" }, r.ficha)!;
    expect(r2.ficha.salud).toBe(0);
    expect(r2.ficha.condiciones).toContain("herido de gravedad");
  });

  it("no se puede quitar un objeto que no se tiene", () => {
    const r = ironsworn.aplicarHerramienta("gestionar_objeto", { accion: "quitar", objeto: "antorcha" }, fichaBase())!;
    expect(r.ok).toBe(false);
  });

  it("quita un objeto existente", () => {
    const r = ironsworn.aplicarHerramienta("gestionar_objeto", { accion: "quitar", objeto: "Cuerda" }, fichaBase())!;
    expect(r.ok).toBe(true);
    expect(r.ficha.inventario).toEqual(["espada"]);
  });

  it("devuelve null para herramientas que no son del sistema", () => {
    expect(ironsworn.aplicarHerramienta("mover_a", {}, fichaBase())).toBeNull();
  });
});

describe("oráculo", () => {
  it("sí/no según probabilidad", () => {
    expect(oraculoSiNo("¿Hay guardias?", "probable", rngFijo([70])).respuesta).toBe("sí");
    expect(oraculoSiNo("¿Hay guardias?", "probable", rngFijo([80])).respuesta).toBe("no");
    expect(oraculoSiNo("¿Hay guardias?", "igualado", rngFijo([33])).extrema).toBe(true);
  });
});
