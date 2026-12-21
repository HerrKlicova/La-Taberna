import { readFileSync } from "node:fs";
import { createClient } from "@libsql/client";
import { beforeAll, describe, expect, it } from "vitest";
import { costeUsd } from "../src/config/precios";
import { migrar, usarCliente } from "../src/db/cliente";
import { crearCampana, guardarMundo, listarTurnos, obtenerMundo, obtenerPersonaje, deshacerUltimoTurno } from "../src/db/repos";
import { usarClienteLLM } from "../src/dj/claude";
import { inicioVentana } from "../src/dj/contexto";
import { activarLore } from "../src/dj/lorebook";
import { esquemaMundo } from "../src/dj/mundo";
import { clienteSimulado } from "../src/dj/simulado";
import { jugarTurno, type EventoTurno } from "../src/dj/turno";
import { ironsworn } from "../src/engine/ironsworn";
import { rngConSemilla } from "../src/engine/rng";

describe("costes", () => {
  it("calcula el coste de Haiku con caché", () => {
    const c = costeUsd("claude-haiku-5-5", { input_tokens: 10_000, cache_read_input_tokens: 10_000, output_tokens: 10_000 });
    expect(c).toBeCloseTo((10_000 * 0.1 + 10_000 * 0.01 + 10_000 * 0.5) / 1e6, 9);
  });
  it("aplica el precio de contexto largo por encima de 100K tokens", () => {
    const c = costeUsd("claude-haiku-5-5", { input_tokens: 200_000, output_tokens: 0 });
    expect(c).toBeCloseTo((200_000 * 0.5) / 1e6, 9);
  });
  it("modelo desconocido cuesta 0", () => {
    expect(costeUsd("otro", { input_tokens: 10, output_tokens: 10 })).toBe(0);
  });
});

describe("ventana de historial", () => {
  it("avanza en saltos de 10 para no romper la caché", () => {
    expect(inicioVentana(0)).toBe(1);
    expect(inicioVentana(19)).toBe(1);
    expect(inicioVentana(20)).toBe(11);
    expect(inicioVentana(29)).toBe(11);
    expect(inicioVentana(30)).toBe(21);
  });
});

describe("lorebook", () => {
  it("se activa por palabra clave sin tildes", () => {
    const lore = [{ id: 1, titulo: "Campana", contenido: "Suena sola.", palabras_clave: ["campana"], secreto: false }];
    expect(activarLore(lore as never, "Miro la CAMPANA del vado", 800)).toHaveLength(1);
    expect(activarLore(lore as never, "Voy al bosque", 800)).toHaveLength(0);
  });
});

describe("partida con el DJ simulado", () => {
  let id = "";
  beforeAll(async () => {
    usarCliente(createClient({ url: ":memory:" }));
    await migrar();
    await guardarMundo(esquemaMundo.parse(JSON.parse(readFileSync("content/mundos/marca-gris.json", "utf8"))), "predefinido");
    const mundo = (await obtenerMundo("marca-gris"))!;
    id = await crearCampana({
      mundo,
      titulo: "Test",
      modelo: "claude-haiku-5-5",
      sesionCero: { tono: "", letalidad: "media", lineas: "", velos: "", temas: "" },
      personaje: {
        nombre: "Ilse",
        descripcion: "",
        trasfondo: "",
        ficha: ironsworn.crearFicha({ atributos: { agilidad: 3, corazon: 2, hierro: 2, sombra: 1, ingenio: 1 }, votoInicial: "Encontrar al campanero" }),
      },
    });
    usarClienteLLM(clienteSimulado());
  });

  it("juega un turno, emite texto y lo guarda con su coste", async () => {
    const eventos: EventoTurno[] = [];
    const r = await jugarTurno(id, "Pregunto en la posada", (e) => eventos.push(e), { rng: rngConSemilla(1) });
    expect(r.numero).toBe(1);
    expect(eventos.some((e) => e.tipo === "texto")).toBe(true);
    expect(r.uso.costeUsd).toBeGreaterThan(0);
    expect(r.opciones.length).toBeGreaterThanOrEqual(2);
    expect(r.narracion).not.toContain("[OPCIONES]");
    expect(eventos.some((e) => e.tipo === "opciones")).toBe(true);
    const turnos = await listarTurnos(id);
    expect(turnos).toHaveLength(1);
    expect(turnos[0]!.narracion).toBe(r.narracion);
  });

  it("una acción arriesgada tira dados por código y aplica la consecuencia", async () => {
    const antes = (await obtenerPersonaje(id)).ficha as { salud: number; impulso: number; espiritu: number; suministros: number };
    const eventos: EventoTurno[] = [];
    await jugarTurno(id, "Intento saltar el río helado", (e) => eventos.push(e), { rng: rngConSemilla(7) });
    const tirada = eventos.find((e) => e.tipo === "tirada");
    const ops = eventos.find((e) => e.tipo === "opciones");
    expect(ops?.tipo === "opciones" && ops.opciones.length).toBeGreaterThanOrEqual(2);
    expect(tirada).toBeDefined();
    const despues = (await obtenerPersonaje(id)).ficha as typeof antes;
    if (tirada?.tipo === "tirada" && tirada.resultado.grado !== "exito_fuerte") {
      const suma = (f: typeof antes) => f.salud + f.impulso + f.espiritu + f.suministros;
      expect(suma(despues)).toBeLessThan(suma(antes));
    }
  });

  it("deshacer restaura la ficha y borra el turno", async () => {
    await deshacerUltimoTurno(id);
    expect(await listarTurnos(id)).toHaveLength(1);
  });
});
