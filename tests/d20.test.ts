import { describe, expect, it } from "vitest";
import { d20 } from "../src/engine/d20";
import { umbralMejora } from "../src/engine/d20/ficha";
import { rngFijo } from "../src/engine/rng";

const ficha = () => d20.crearFicha({ arquetipo: "picaro" });

describe("sistema d20", () => {
  it("crea la ficha del arquetipo", () => {
    const f = ficha();
    expect(f.habilidades.sigilo!.mod).toBe(3);
    expect(f.vidaMax).toBe(18);
    expect(f.inventario.filter((o) => o.tipo === "arma" && o.equipado)).toHaveLength(1);
  });

  it("d20 + modificador contra CD", () => {
    const { resultado } = d20.resolverHerramienta({ habilidad: "sigilo", dificultad: "normal", bonificacion: 0, motivo: "x" }, ficha(), rngFijo([9]));
    expect(resultado.dados).toMatchObject({ d20: 9, modificador: 3, total: 12, cd: 12 });
    expect(resultado.grado).toBe("exito");
  });

  it("éxito parcial hasta 3 por debajo, fallo por debajo", () => {
    const r = (n: number) => d20.resolverHerramienta({ habilidad: "sigilo", dificultad: "normal", bonificacion: 0, motivo: "x" }, ficha(), rngFijo([n])).resultado.grado;
    expect(r(6)).toBe("parcial");
    expect(r(5)).toBe("fallo");
    expect(r(20)).toBe("critico");
    expect(r(1)).toBe("pifia");
  });

  it("las habilidades mejoran con el uso", () => {
    let f = ficha();
    const veces = umbralMejora(f.habilidades.investigacion!.mod);
    for (let i = 0; i < veces; i++) f = d20.resolverHerramienta({ habilidad: "investigacion", dificultad: "facil", bonificacion: 0, motivo: "x" }, f, rngFijo([10])).ficha;
    expect(f.habilidades.investigacion).toEqual({ mod: 1, usos: 0 });
  });

  it("rechaza una habilidad desconocida", () => {
    expect(() => d20.resolverHerramienta({ habilidad: "volar", dificultad: "normal", bonificacion: 0, motivo: "x" }, ficha(), rngFijo([10]))).toThrow();
  });

  it("experiencia y nivel", () => {
    const r = d20.aplicarHerramienta("ganar_experiencia", { cantidad: 35, motivo: "x" }, ficha())!;
    expect(r.ficha.nivel).toBe(2);
    expect(r.ficha.xp).toBe(5);
  });

  it("misiones: crear y completar da experiencia", () => {
    let f = d20.aplicarHerramienta("gestionar_mision", { accion: "crear", titulo: "El campanero", descripcion: "d", objetivo: "o", nota: null, xp: 25 }, ficha())!.ficha;
    f = d20.aplicarHerramienta("gestionar_mision", { accion: "completar", titulo: "el campanero", descripcion: null, objetivo: null, nota: null, xp: null }, f)!.ficha;
    expect(f.misiones[0]!.estado).toBe("completada");
    expect(f.xp).toBe(25);
  });

  it("la vida a 0 deja inconsciente", () => {
    const r = d20.aplicarHerramienta("cambiar_vida", { cantidad: -30, motivo: "x" }, ficha())!;
    expect(r.ficha.vida).toBe(0);
    expect(r.ficha.condiciones).toContain("inconsciente");
  });
});
