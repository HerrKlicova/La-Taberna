import { describe, expect, it } from "vitest";
import { rngConSemilla } from "../src/engine/rng";
import { srd5 } from "../src/engine/srd5";
import type { Accion, TipoAccion, TipoAdicional } from "../src/engine/srd5/combate";
import { CLASES } from "../src/engine/srd5/datos/clases";
import { ESPECIES } from "../src/engine/srd5/datos/origenes";
import { crearFicha, subirNivel, type Ficha5e } from "../src/engine/srd5/ficha";
import type { Intencion } from "../src/engine/srd5/intencion";
import { menuCombate, menuCuidados, type Boton } from "../src/engine/srd5/menu";

// La web solo enseña lo que sale de aquí: si un botón se ofrece, las reglas
// tienen que aceptarlo.

const pulsar = <T extends string>(b: Boton<T>, objetivo: string | null): Accion<T> => ({ tipo: b.tipo, ref: b.ref, objetivo: b.objetivo ? objetivo : null, nivel: b.niveles?.at(-1) ?? null });
const maniobra = (accion: Accion<TipoAccion> | null, adicional: Accion<TipoAdicional> | null, libres: string[]): Intencion => ({ tipo: "maniobra", maniobra: { accion, adicional, libres }, enemigos: [], sorpresa: false }) as Intencion;

function heroe(clase: string, especie: string, linaje: string | null, nivel: number): Ficha5e {
  let f = crearFicha({ clase, especie, linaje, trasfondo: "erudito" });
  while (f.nivel < nivel) f = subirNivel(f, {});
  return { ...f, pg: Math.ceil(f.pgMax / 2) };
}

describe("menú de combate", () => {
  it("todos los botones que se ofrecen se pueden usar", () => {
    const rng = rngConSemilla(7);
    const elige = <T>(l: T[]): T | null => (l.length ? l[rng.dado(l.length) - 1]! : null);
    for (const c of CLASES)
      for (const e of ESPECIES)
        for (const l of (e.linajes?.opciones ?? [null]).slice(0, 6))
          for (const nivel of [1, 3, 5]) {
            const ctx = { nombre: "Ilse", letalidad: "baja" as const, reacciones: ["escudo", "represion_infernal", "palabras_cortantes", "gigante_piedra", "gigante_tormenta"] };
            const inicial = heroe(c.id, e.id, l?.id ?? null, nivel);
            let f = srd5.resolver(inicial, { tipo: "maniobra", maniobra: { accion: { tipo: "esquivar", ref: null, objetivo: null, nivel: null }, adicional: null, libres: [] }, enemigos: [{ nombre: "Esqueleto", perfil: "esqueleto" }, { nombre: "Bandido", perfil: "bandido" }], sorpresa: true } as Intencion, ctx, rng, () => {}).ficha;
            for (let t = 0; t < 3 && f.combate; t++) {
              const m = menuCombate(f);
              const blanco = f.combate.enemigos.find((x) => x.estado === "vivo")!.id;
              // Cada botón, por separado, sobre la misma situación.
              for (const b of m.acciones) expect(() => srd5.resolver(f, maniobra(pulsar(b, blanco), null, []), ctx, rng, () => {}), `${c.id} ${e.id} ${nivel}: ${b.tipo} ${b.ref}`).not.toThrow();
              for (const b of m.adicionales) expect(() => srd5.resolver(f, maniobra(b.conAtaque ? pulsar(m.acciones[0]!, blanco) : null, pulsar(b, blanco), []), ctx, rng, () => {}), `${c.id} ${e.id} ${nivel}: ${b.tipo} ${b.ref}`).not.toThrow();
              // Y un turno al azar para llegar a situaciones distintas.
              const a = elige(m.acciones)!;
              const b = a.grupo === "ataque" ? elige(m.adicionales) : null;
              f = srd5.resolver(f, maniobra(pulsar(a, blanco), b && pulsar(b, blanco), m.extras.map((x) => x.id)), ctx, rng, () => {}).ficha;
            }
          }
  }, 30_000);

  it("no ofrece conjuros en furia ni con forma de animal", () => {
    const b = heroe("barbaro", "tiefling", "infernal", 3);
    const con = (f: Ficha5e) => menuCombate(f).acciones.some((x) => x.grupo === "conjuro");
    expect(con(b)).toBe(true);
    expect(con({ ...b, efectos: [{ id: "furia", nombre: "Furia", dura: "combate", conc: false, objetivo: null, nivel: 1, usos: null }] })).toBe(false);
    expect(con({ ...heroe("druida", "orco", null, 2), forma: "lobo" })).toBe(false);
  });

  it("un tiefling sin espacios lanza su Represión infernal gratis una vez", () => {
    const f = heroe("barbaro", "tiefling", "infernal", 3);
    expect(menuCombate(f).reacciones.map((r) => r.id)).toContain("represion_infernal");
    expect(menuCombate({ ...f, gastados: { "gratis:represion_infernal": 1 } }).reacciones).toEqual([]);
  });

  it("curarse solo se ofrece a quien está herido", () => {
    const f = heroe("guerrero", "orco", null, 1);
    expect(menuCuidados(f).map((b) => b.tipo)).toEqual(["tomar_aliento", "pocion"]);
    expect(menuCuidados({ ...f, pg: f.pgMax })).toEqual([]);
  });
});
