import { readFileSync } from "node:fs";
import { createClient } from "@libsql/client";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { costeUsd } from "../src/config/precios";
import { db, migrar, usarCliente } from "../src/db/cliente";
import { cambiarFicha, convertirCampana, crearCampana, deshacerUltimoTurno, guardarMundo, listarTurnos, obtenerCampana, obtenerMundo, obtenerPersonaje } from "../src/db/repos";
import { usarClienteLLM, type ClienteLLM, type PeticionLLM } from "../src/dj/claude";
import { inicioVentana } from "../src/dj/contexto";
import { activarLore } from "../src/dj/lorebook";
import { esquemaMundo } from "../src/dj/mundo";
import { soloAverigua } from "../src/dj/ritmo";
import { clienteSimulado } from "../src/dj/simulado";
import { ErrorTurno, jugarTurno, type EventoTurno, type PeticionTurno } from "../src/dj/turno";
import { rngConSemilla } from "../src/engine/rng";
import { srd5 } from "../src/engine/srd5";
import { vistaPartida } from "../src/server/app";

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

type Ficha = { pg: number; pgMax: number; combate: unknown; misiones: { titulo: string }[]; nivel: number; px: number };
const ficha = async (id: string) => (await obtenerPersonaje(id)).ficha as Ficha;
const jugar = async (id: string, accion: string, p: PeticionTurno = {}) => {
  const eventos: EventoTurno[] = [];
  const r = await jugarTurno(id, accion, (e) => eventos.push(e), { rng: rngConSemilla(1), ...p });
  const tiradas = eventos.flatMap((e) => (e.tipo === "mecanica" ? [e.dato as { clase: string; tipo: string; grado: string; titulo: string }] : [])).filter((m) => m.clase === "tirada");
  return { r, eventos, tiradas, texto: eventos.map((e) => (e.tipo === "texto" ? e.texto : "")).join("") };
};

async function nuevaPartida(clase = "guerrero"): Promise<string> {
  const mundo = (await obtenerMundo("marca-gris"))!;
  return crearCampana({
    mundo,
    titulo: "Test",
    modelo: "claude-sonnet-5-5",
    sesionCero: { tono: "", letalidad: "baja", lineas: "", velos: "", temas: "" },
    personaje: { nombre: "Ilse", descripcion: "", trasfondo: "", ficha: srd5.crearFicha({ clase, especie: "humano", trasfondo: "soldado" }) },
  });
}

/** Modelo que contesta siempre lo mismo al narrar; lo demás lo hace el simulado. */
function conNarracion(salida: unknown, o: { fallaConFormato?: boolean; stop?: string } = {}): ClienteLLM & { llamadas: PeticionLLM[] } {
  const sim = clienteSimulado();
  const llamadas: PeticionLLM[] = [];
  return {
    llamadas,
    crear: (p) => (llamadas.push(p), sim.crear(p)),
    async stream(p, alTexto) {
      llamadas.push(p);
      if (o.fallaConFormato && p.formatoJson) throw Object.assign(new Error("Schema is too complex for compilation"), { status: 400 });
      const texto = typeof salida === "string" ? salida : JSON.stringify(salida);
      for (let i = 0; i < texto.length; i += 7) alTexto(texto.slice(i, i + 7));
      const m = await sim.crear(p.formatoJson ? p : { ...p, formatoJson: { type: "object", properties: { resumen: { type: "string" } } } });
      return { ...m, content: [{ type: "text", text: texto, citations: null }], stop_reason: o.stop ?? "end_turn" } as typeof m;
    },
  };
}

describe("partida con el DJ simulado", () => {
  let id = "";
  beforeAll(async () => {
    process.env.DJ_SIMULADO_PAUSA = "0";
    usarCliente(createClient({ url: ":memory:" }));
    await migrar();
    await guardarMundo(esquemaMundo.parse(JSON.parse(readFileSync("content/mundos/marca-gris.json", "utf8"))), "predefinido");
    id = await nuevaPartida();
  });
  beforeEach(() => usarClienteLLM(clienteSimulado()));

  it("juega un turno sin tirada, emite texto y lo guarda con su coste", async () => {
    const { r, eventos, tiradas, texto } = await jugar(id, "Pregunto en la posada");
    expect(r.numero).toBe(1);
    expect(tiradas).toHaveLength(0);
    expect(r.uso.costeUsd).toBeGreaterThan(0);
    expect(r.opciones.length).toBeGreaterThanOrEqual(2);
    expect(texto).toBe(r.narracion);
    expect(eventos.some((e) => e.tipo === "cambio" && e.cambio.tipo === "persona")).toBe(true);
    const turnos = await listarTurnos(id);
    expect(turnos).toHaveLength(1);
    expect(turnos[0]!.narracion).toBe(r.narracion);
    expect((await ficha(id)).misiones[0]!.titulo).toBe("El campanero desaparecido");
  });

  it("una opción con tirada anunciada se tira tal cual, sin preguntar al intérprete, y antes de narrar", async () => {
    const mundo = (await obtenerCampana(id))!.estado_mundo;
    const i = mundo.opciones.findIndex((o) => o.habilidad === "persuasion");
    const { r, eventos, tiradas } = await jugar(id, mundo.opciones[i]!.texto, { opcion: i });
    expect(tiradas).toHaveLength(1);
    expect(tiradas[0]).toMatchObject({ tipo: "prueba", titulo: "Persuasión" });
    expect(eventos.findIndex((e) => e.tipo === "mecanica")).toBeLessThan(eventos.findIndex((e) => e.tipo === "texto"));
    expect(r.uso.llamadas).toBe(1);
  });

  it("lo que se escribe a mano también tira cuando toca", async () => {
    const { tiradas, r } = await jugar(id, "Trepo por la fachada de la torre");
    expect(tiradas[0]).toMatchObject({ tipo: "prueba", titulo: "Atletismo" });
    expect(r.uso.llamadas).toBe(2);
  });

  it("deshacer restaura la ficha y borra el turno", async () => {
    const antes = await ficha(id);
    await jugar(id, "Ataco al encapuchado");
    await deshacerUltimoTurno(id);
    expect(await ficha(id)).toEqual(antes);
    expect(await listarTurnos(id)).toHaveLength(3);
  });

  it("un combate se juega hasta el final con acciones de la web", async () => {
    let t = await jugar(id, "Ataco al encapuchado", { rng: rngConSemilla(3) });
    expect(t.tiradas.some((x) => x.tipo === "iniciativa")).toBe(true);
    const atacar = { tipo: "maniobra", maniobra: { accion: { tipo: "ataque" }, adicional: null, libres: [] } };
    for (let i = 0; i < 25 && (await ficha(id)).combate; i++) t = await jugar(id, "Atacar", { rng: rngConSemilla(10 + i), intencion: atacar });
    const f = await ficha(id);
    expect(f.combate).toBeNull();
    expect(f.pg).toBeGreaterThan(0);
  });

  it("lo que las reglas no permiten se explica y no gasta turno", async () => {
    const n = (await listarTurnos(id)).length;
    await expect(jugar(id, "Lanzo un conjuro", { intencion: { tipo: "maniobra", maniobra: { accion: { tipo: "conjuro", ref: "bola_fuego" }, adicional: null, libres: [] } } })).rejects.toThrow(ErrorTurno);
    expect(await listarTurnos(id)).toHaveLength(n);
  });

  it("nada interno llega al jugador aunque el modelo lo escriba", async () => {
    const otra = await nuevaPartida();
    usarClienteLLM(
      conNarracion({
        narracion: "Voy a pedir la tirada de Agilidad para esto. Ilse salta la zanja y cae de rodillas al otro lado.\n\nNecesito resolver la tirada antes de seguir. El jugador ha elegido correr.\n\n«Por aquí», susurra Orm. Uso la herramienta actualizar_pnj.",
        opciones: [{ texto: "Seguir a Orm entre los juncos hasta el molino viejo", habilidad: "", dificultad: "", persona: "" }, { texto: "Esconderse bajo el puente y esperar a que pasen", habilidad: "sigilo", dificultad: "facil", persona: "" }],
      }),
    );
    const { r, texto } = await jugar(otra, "Pregunto en la posada");
    expect(r.narracion).toBe("Ilse salta la zanja y cae de rodillas al otro lado.\n\n«Por aquí», susurra Orm.");
    expect(texto).toBe(r.narracion);
    expect((await listarTurnos(otra))[0]!.narracion).toBe(r.narracion);
  });

  it("si todo lo que escribe es interno, se cuenta lo ocurrido en llano", async () => {
    const otra = await nuevaPartida();
    usarClienteLLM(conNarracion({ narracion: "Necesito hacer una tirada de Atletismo con CD 15.", opciones: [] }));
    const { r, texto } = await jugar(otra, "Trepo por la fachada");
    expect(r.narracion).toMatch(/^(Lo|No lo) consigues/);
    expect(texto).toBe(r.narracion);
    // Sin opciones del narrador, se piden aparte.
    expect(r.opciones.length).toBeGreaterThanOrEqual(2);
  });

  it("si la API no acepta el esquema, sigue sin él", async () => {
    const otra = await nuevaPartida();
    const c = conNarracion({ narracion: "Entras en la posada.", opciones: [] }, { fallaConFormato: true });
    usarClienteLLM(c);
    expect((await jugar(otra, "Entro en la posada")).r.narracion).toBe("Entras en la posada.");
    expect(c.llamadas.filter((p) => p.maxTokens === 4000).map((p) => !!p.formatoJson)).toEqual([true, false]);
  });

  it("una respuesta cortada a medias conserva la narración", async () => {
    const otra = await nuevaPartida();
    usarClienteLLM(conNarracion('{"narracion": "Entras en la posada. Brenna levanta la vista y', { stop: "max_tokens" }));
    const { r } = await jugar(otra, "Entro en la posada");
    expect(r.narracion).toBe("Entras en la posada. Brenna levanta la vista y");
    expect(r.opciones.length).toBeGreaterThanOrEqual(2);
  });

  it("el narrador recibe un encargo, no una conversación", async () => {
    const c = conNarracion({ narracion: "Esperas.", opciones: [] });
    usarClienteLLM(c);
    await jugar(id, "Espero junto al fuego");
    const p = c.llamadas.find((x) => x.maxTokens === 4000)!;
    expect(p.messages.map((m) => m.role)).toEqual(["user"]);
    const bloques = (p.messages[0]!.content as { text: string; cache_control?: unknown }[]);
    expect(bloques.at(-1)!.text).toMatch(/^# Qué ocurre ahora\nIlse intenta: Espero junto al fuego/);
    // Con los dos del prompt, la API admite cuatro marcas de caché.
    expect(bloques.filter((b) => b.cache_control).length).toBe(2);
  });

  it("si contesta como un asistente, se repite sin que el jugador lo vea", async () => {
    const otra = await nuevaPartida();
    const mala = conNarracion({ narracion: "Lo que me has pasado es el estado de la partida. Dime qué hace y lo narro.", opciones: [], oro: 50 });
    const buena = conNarracion({ narracion: "Entras en la posada.", opciones: [] });
    let n = 0;
    usarClienteLLM({ crear: (p) => buena.crear(p), stream: (p, f) => (n++ ? buena : mala).stream(p, f) });
    const { r, texto } = await jugar(otra, "Entro en la posada");
    expect([r.narracion, texto]).toEqual(["Entras en la posada.", "Entras en la posada."]);
    expect(JSON.stringify(buena.llamadas.find((p) => p.maxTokens === 4000)!.messages)).toContain("Tu primer intento no valía");

    // Si insiste, se cuenta en llano y no se aplican sus cambios.
    usarClienteLLM(mala);
    const antes = (await ficha(otra) as unknown as { cobre: number }).cobre;
    const mal = await jugar(otra, "Espero");
    expect(mal.texto).toBe("La escena sigue igual.");
    expect((await ficha(otra) as unknown as { cobre: number }).cobre).toBe(antes);
  });

  it("sigue el hilo de quién es quién", async () => {
    const otra = await nuevaPartida();
    const persona = (nombre: string, descripcion: string) => ({ nombre, descripcion, actitud: "", estado: "", ubicacion: "", aprende: "", confianza: 5, recuerdo: "" });
    usarClienteLLM(conNarracion({ narracion: "Garmund te saluda junto a Brenna.", opciones: [], personas: [persona("Garmund", "Herrero de brazos quemados."), persona("Brenna Tallo", "")] }));
    await jugar(otra, "Entro");
    usarClienteLLM(conNarracion({ narracion: "Llegas a la torre.", opciones: [], lugar: "Torre del campanario" }));
    await jugar(otra, "Voy a la torre");

    // «El otro hombre» es Garmund: el narrador lo recibe ya aclarado, aunque no esté delante.
    const c = conNarracion({ narracion: "Garmund sube la escalera detrás de ti. «Brenna se ha quedado abajo», dice.", opciones: [] });
    let pregunta = "";
    usarClienteLLM({
      stream: (p, f) => c.stream(p, f),
      crear: async (p) => {
        const m = await c.crear(p);
        if (!(p.formatoJson as { properties: object }).properties.hasOwnProperty("alude")) return m;
        pregunta = String(p.messages[0]!.content);
        const d = JSON.parse((m.content[0] as { text: string }).text);
        return { ...m, content: [{ type: "text", text: JSON.stringify({ ...d, alude: "Garmund", alude_con: "el otro hombre" }), citations: null }] } as typeof m;
      },
    });
    await jugar(otra, "Llamo al otro hombre");
    expect(pregunta).toMatch(/Garmund te saluda[^]*Llegas a la torre[^]*- Garmund el Mayor: Herrero de brazos quemados/);
    expect(JSON.stringify(c.llamadas.find((p) => p.maxTokens === 4000)!.messages)).toContain("Con «el otro hombre» se refiere a Garmund el Mayor.");

    // Quien sale en la narración está aquí; de quien solo se habla, no.
    const v = (await vistaPartida(otra))!.pnjs;
    expect(v.find((p) => p.nombre === "Garmund el Mayor")!.presente).toBe(true);
    expect(v.find((p) => p.nombre === "Brenna Tallo")!.presente).toBe(false);
  });

  it("no enseña opciones sobre cosas que están en otro sitio", async () => {
    const otra = await nuevaPartida();
    const o = (texto: string, donde: string) => ({ texto, donde, habilidad: "", dificultad: "", persona: "" });
    usarClienteLLM(conNarracion({ narracion: "Llegas a la torre. «La carta sigue en el baúl de mi posada», dice Brenna.", opciones: [o("Revisar el baúl de Brenna", "aqui"), o("Leer una carta vieja", "otro_sitio"), o("Preguntar a Brenna por la carta", "aqui"), o("Volver a la posada", "se_marcha")] }));
    expect((await jugar(otra, "Entro")).r.opciones.map((x) => x.texto)).toEqual(["Preguntar a Brenna por la carta", "Volver a la posada"]);
  });

  it("no deja que las opciones sean solo preguntas", async () => {
    const otra = await nuevaPartida();
    const o = (texto: string, efecto = "mueve") => ({ texto, donde: "aqui", efecto, habilidad: "", dificultad: "", persona: "" });
    usarClienteLLM(conNarracion({ narracion: "La criatura tensa la cuerda.", opciones: [o("Preguntar a Garmund por los guantes"), o("Acercarte al hueco y observar mejor a la criatura"), o("Reforzar el nudo de la cuerda")] }));
    expect((await jugar(otra, "Entro")).r.opciones.map((x) => x.texto)).toEqual(["Preguntar a Garmund por los guantes", "Reforzar el nudo de la cuerda"]);
    // Si todas son preguntas, se queda una y el resto se pide aparte.
    usarClienteLLM(conNarracion({ narracion: "La criatura tensa la cuerda.", opciones: [o("Preguntar a Garmund por los guantes"), o("Hablar con Brenna del hombre", "averigua")] }));
    const { opciones } = (await jugar(otra, "Espero")).r;
    expect(opciones[0]!.texto).toBe("Preguntar a Garmund por los guantes");
    expect(opciones.length).toBeGreaterThanOrEqual(2);
    expect(opciones.slice(1).some((x) => soloAverigua(x.texto))).toBe(false);
  });

  it("si la escena no se mueve, le exige al narrador que pase algo y luego un desenlace", async () => {
    const otra = await nuevaPartida();
    const c = conNarracion({ narracion: "Brenna duda.", asunto: "La criatura puede soltarse.", avance: "avanza", opciones: [] });
    usarClienteLLM(c);
    for (let i = 0; i < 5; i++) await jugar(otra, "Pregunto a Brenna por los guantes");
    const pedido = c.llamadas.filter((x) => x.maxTokens === 4000).map((x) => JSON.stringify(x.messages));
    expect(pedido.map((x) => (x.includes("TOCA DESENLACE") ? 2 : x.includes("LA ESCENA ESTÁ PARADA") ? 1 : 0))).toEqual([0, 0, 1, 1, 2]);
    expect(pedido[1]).toContain("La criatura puede soltarse.");

    // Una partida anterior a esta cuenta la saca de su historial.
    await db().execute({ sql: "UPDATE campanas SET estado_mundo = json_remove(estado_mundo, '$.ritmo') WHERE id = ?", args: [otra] });
    await jugar(otra, "Miro por la ventana");
    expect(JSON.stringify(c.llamadas.filter((x) => x.maxTokens === 4000).at(-1)!.messages)).toContain("TOCA DESENLACE");

    // Al resolverse, vuelve a empezar.
    usarClienteLLM(conNarracion({ narracion: "La criatura cae.", asunto: "", avance: "resuelto", opciones: [] }));
    await jugar(otra, "Remato a la criatura");
    expect((await obtenerCampana(otra))!.estado_mundo.ritmo).toEqual({ asunto: "", turnos: 0, quietos: 0 });
  });

  it("habla al jugador de tú, sin nombrar a su personaje", async () => {
    const c = conNarracion({ narracion: "Esperas.", opciones: [] });
    usarClienteLLM(c);
    await jugar(id, "Espero");
    expect(JSON.stringify(c.llamadas.find((x) => x.maxTokens === 4000)!.messages)).toMatch(/hablándole a Ilse de tú[^]*Entre \d+ y \d+ palabras/);

    usarClienteLLM(clienteSimulado());
    const otra = await nuevaPartida("mago");
    for (const accion of ["Pregunto en la posada", "Subo a la torre", "Ataco al encapuchado", "Ataco", "Ataco", "Huyo"]) await jugar(otra, accion).catch(() => undefined);
    const turnos = (await vistaPartida(otra))!.turnos;
    expect(turnos.length).toBeGreaterThan(3);
    expect(JSON.stringify(turnos.map((x) => [x.narracion, x.mecanica]))).not.toContain("Ilse");
  });
});

describe("partidas de reglamentos anteriores", () => {
  let id = "";
  beforeAll(async () => {
    usarClienteLLM(clienteSimulado());
    id = await nuevaPartida();
    await jugar(id, "Pregunto en la posada");
    await db().execute({ sql: "UPDATE campanas SET sistema_id = 'ironsworn' WHERE id = ?", args: [id] });
    await cambiarFicha(id, { atributos: { hierro: 2 }, salud: 4, inventario: ["Espada larga", "Mapa del vado"], pistas: [{ id: "a", tipo: "voto", titulo: "Encontrar a Maese Olvido", terminada: false }, { id: "b", tipo: "viaje", titulo: "Al norte", terminada: false }] });
  });

  it("se pueden leer, pero no jugar con las reglas viejas", async () => {
    const v = (await vistaPartida(id))!;
    expect(v.campana.vigente).toBe(false);
    expect(v.turnos).toHaveLength(1);
    await expect(jugar(id, "Entro")).rejects.toThrow(/ficha nueva/);
  });

  it("al hacer la ficha nueva conservan historia, misiones y objetos, y no se deshace lo anterior", async () => {
    const { ficha: vieja } = await obtenerPersonaje(id);
    await convertirCampana(id, "srd5", srd5.heredar(srd5.crearFicha({ clase: "guerrero", especie: "enano", trasfondo: "soldado" }), vieja));
    const f = (await obtenerPersonaje(id)).ficha as { misiones: { titulo: string }[]; inventario: { nombre: string }[] };
    expect(f.misiones.map((m) => m.titulo)).toEqual(["Encontrar a Maese Olvido"]);
    expect(f.inventario.some((o) => o.nombre === "Mapa del vado")).toBe(true);
    expect(await deshacerUltimoTurno(id)).toBe(false);
    expect((await jugar(id, "Pregunto en la posada")).r.numero).toBe(2);
    expect(await deshacerUltimoTurno(id)).toBe(true);
    expect(await listarTurnos(id)).toHaveLength(1);
  });
});
