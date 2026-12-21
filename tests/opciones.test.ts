import { describe, expect, it } from "vitest";
import { herramientasMundo } from "../src/dj/herramientasMundo";
import { filtroMarca, separarOpciones } from "../src/dj/opciones";
import { d20 } from "../src/engine/d20";
import { ironsworn } from "../src/engine/ironsworn";

describe("opciones sugeridas", () => {
  it("separa la narración de las opciones", () => {
    const r = separarOpciones("La niebla se cierra.\n[OPCIONES]\n- Correr hacia el puente | Atletismo | Difícil\n- Hablar con ella\n1. Esconderse | sigilo | muy fácil");
    expect(r.narracion).toBe("La niebla se cierra.");
    expect(r.opciones).toEqual([
      { texto: "Correr hacia el puente", habilidad: "atletismo", dificultad: "dificil", pnj: null },
      { texto: "Hablar con ella", habilidad: null, dificultad: null, pnj: null },
      { texto: "Esconderse", habilidad: "sigilo", dificultad: "muy_facil", pnj: null },
    ]);
  });

  it("sin marca no hay opciones", () => {
    expect(separarOpciones("Texto.").opciones).toEqual([]);
  });

  it("el streaming no muestra la marca aunque llegue partida", () => {
    let visto = "";
    const f = filtroMarca((t) => (visto += t));
    for (const trozo of ["¿Qué ", "haces?\n[OPC", "IONES]\n- Corro"]) f.meter(trozo);
    f.cerrar();
    expect(visto).toBe("¿Qué haces?\n");
  });

  it("sin marca se emite todo el texto", () => {
    let visto = "";
    const f = filtroMarca((t) => (visto += t));
    for (const trozo of ["Hola [", "mundo"]) f.meter(trozo);
    f.cerrar();
    expect(visto).toBe("Hola [mundo");
  });
});

/** Reglas del modo estricto de la API: la API rechazó un enum con null en un tipo múltiple. */
function revisar(s: Record<string, unknown>, ruta: string, errores: string[]): void {
  if (Array.isArray(s.type) && s.enum) errores.push(`${ruta}: enum con tipo múltiple; usa anyOf`);
  if (s.type === "object") {
    const props = Object.keys((s.properties as object) ?? {});
    if (s.additionalProperties !== false) errores.push(`${ruta}: falta additionalProperties: false`);
    const req = (s.required as string[]) ?? [];
    for (const p of props) if (!req.includes(p)) errores.push(`${ruta}.${p}: no está en required`);
  }
  for (const [k, v] of Object.entries((s.properties as Record<string, Record<string, unknown>>) ?? {})) revisar(v, `${ruta}.${k}`, errores);
  if (s.items) revisar(s.items as Record<string, unknown>, `${ruta}[]`, errores);
  for (const a of (s.anyOf as Record<string, unknown>[]) ?? []) revisar(a, `${ruta}|`, errores);
}

describe("esquemas de herramientas", () => {
  it("cumplen las reglas del modo estricto", () => {
    const errores: string[] = [];
    for (const h of [...ironsworn.herramientas(), ...d20.herramientas(), ...herramientasMundo()]) revisar(h.input_schema as Record<string, unknown>, h.name, errores);
    expect(errores).toEqual([]);
  });
});
