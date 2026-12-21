import { Hono, type Context } from "hono";
import { getSignedCookie, setSignedCookie, deleteCookie } from "hono/cookie";
import { streamSSE } from "hono/streaming";
import { z } from "zod";
import { env } from "../config/env.js";
import { MODELOS, NOMBRE_MODELO } from "../config/precios.js";
import { listarSistemas, obtenerSistema } from "../engine/registro.js";
import {
  borrarCampana,
  cambiarModelo,
  costeCampana,
  costeMes,
  crearCampana,
  deshacerUltimoTurno,
  escenaActual,
  listarCampanas,
  listarEscenas,
  listarMundos,
  listarPnjs,
  listarTurnos,
  nieva,
  obtenerCampana,
  obtenerMundo,
  obtenerPersonaje,
} from "../db/repos.js";
import { esquemaSesionCero, nivelConfianza } from "../dj/mundo.js";
import { ARQUETIPOS, DIFICULTADES, HABILIDADES } from "../engine/d20/ficha.js";
import { ErrorTurno, jugarTurno } from "../dj/turno.js";

const COOKIE = "taberna_sesion";

async function autenticado(c: Context): Promise<boolean> {
  if (!env.APP_PASSWORD) return true;
  const v = await getSignedCookie(c, env.SESSION_SECRET, COOKIE);
  return v === "ok";
}

export async function vistaPartida(id: string) {
  const campana = await obtenerCampana(id);
  if (!campana) return null;
  const [personaje, pnjs, turnos, escenas, coste] = await Promise.all([
    obtenerPersonaje(id),
    listarPnjs(id),
    listarTurnos(id),
    listarEscenas(id),
    costeCampana(id),
  ]);
  const { mundo, ...resto } = campana;
  const aqui = campana.estado_mundo.lugar_actual.toLocaleLowerCase("es");
  return {
    campana: {
      ...resto,
      estado_mundo: { ...campana.estado_mundo, escena: escenaActual(campana.estado_mundo, mundo) },
      mundo: {
        id: mundo.id,
        nombre: mundo.nombre,
        inicio: mundo.inicio.replaceAll("{pj}", personaje.nombre),
        lugares: mundo.lugares.map((l) => l.nombre),
        facciones: mundo.facciones.map((f) => f.nombre),
        nieve: nieva(mundo),
        inicial: { lugar: mundo.lugar_inicial, momento: mundo.momento_inicial, escena: escenaActual({ lugar_actual: mundo.lugar_inicial }, mundo) },
      },
    },
    personaje,
    // Solo los PNJ que el jugador ha conocido o que están en su lugar actual.
    pnjs: pnjs.filter((p) => p.conocido).map(({ conoce: _, ...p }) => ({ ...p, relacion: nivelConfianza(p.confianza), presente: p.ubicacion.toLocaleLowerCase("es") === aqui })),
    turnos: turnos.map((t) => ({
      ...t,
      escenario: t.escenario.lugar ? { ...t.escenario, escena: escenaActual({ lugar_actual: t.escenario.lugar, escena: t.escenario.escena }, mundo) } : t.escenario,
    })),
    escenas,
    costeCampana: coste,
  };
}

const esquemaNuevaCampana = z.object({
  mundoId: z.string(),
  titulo: z.string().min(1).max(120),
  modelo: z.enum(MODELOS),
  sesionCero: esquemaSesionCero,
  personaje: z.object({
    nombre: z.string().min(1).max(80),
    descripcion: z.string().max(1000).default(""),
    trasfondo: z.string().max(2000).default(""),
    arquetipo: z.string().optional(),
    atributos: z.record(z.string(), z.number()).optional(),
    votoInicial: z.string().max(200).optional(),
    inventario: z.array(z.string()).default([]),
  }),
});

export function crearApp(): Hono {
  const app = new Hono();

  app.onError((err, c) => {
    console.error(err);
    const mensaje = err instanceof z.ZodError ? `Datos no válidos: ${err.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}` : err.message;
    return c.json({ error: mensaje }, err instanceof z.ZodError ? 400 : 500);
  });

  app.get("/api/salud", (c) => c.json({ ok: true }));

  app.get("/api/sesion", async (c) => c.json({ autenticado: await autenticado(c), requiereContrasena: Boolean(env.APP_PASSWORD) }));

  app.post("/api/login", async (c) => {
    const { contrasena } = z.object({ contrasena: z.string() }).parse(await c.req.json());
    if (!env.APP_PASSWORD || contrasena === env.APP_PASSWORD) {
      await setSignedCookie(c, COOKIE, "ok", env.SESSION_SECRET, {
        httpOnly: true,
        sameSite: "Lax",
        secure: env.produccion,
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
      return c.json({ ok: true });
    }
    return c.json({ error: "Contraseña incorrecta" }, 401);
  });

  app.post("/api/logout", (c) => {
    deleteCookie(c, COOKIE, { path: "/" });
    return c.json({ ok: true });
  });

  app.use("/api/*", async (c, next) => {
    if (!(await autenticado(c))) return c.json({ error: "No autenticado" }, 401);
    await next();
  });

  app.get("/api/config", async (c) =>
    c.json({
      modelos: MODELOS.map((id) => ({ id, nombre: NOMBRE_MODELO[id] })),
      sistemas: listarSistemas(),
      djSimulado: env.djSimulado || !env.ANTHROPIC_API_KEY,
      limiteMensualUsd: env.LIMITE_MENSUAL_USD,
      costeMes: await costeMes(),
    }),
  );

  app.get("/api/mundos", async (c) => {
    const mundos = await Promise.all((await listarMundos()).map(async (m) => ({ m, datos: await obtenerMundo(m.id) })));
    return c.json(
      mundos.map(({ m, datos }) => ({
        ...m,
        ...(datos && { nieve: nieva(datos), momento: datos.momento_inicial, escena: escenaActual({ lugar_actual: datos.lugar_inicial }, datos), nombres: datos.oraculos.nombres }),
      })),
    );
  });

  app.get("/api/reglas/d20", (c) => c.json({ arquetipos: ARQUETIPOS, habilidades: HABILIDADES, dificultades: DIFICULTADES }));

  app.get("/api/mundos/:id", async (c) => {
    const m = await obtenerMundo(c.req.param("id"));
    if (!m) return c.json({ error: "Mundo no encontrado" }, 404);
    return c.json({ id: m.id, nombre: m.nombre, descripcion: m.descripcion, tono: m.tono, inicio: m.inicio, sistema_id: m.sistema_id });
  });

  app.get("/api/campanas", async (c) => c.json(await listarCampanas()));

  app.post("/api/campanas", async (c) => {
    const d = esquemaNuevaCampana.parse(await c.req.json());
    const mundo = await obtenerMundo(d.mundoId);
    if (!mundo) return c.json({ error: "Mundo no encontrado" }, 404);
    const sistema = obtenerSistema(mundo.sistema_id);
    let ficha: unknown;
    try {
      ficha = sistema.crearFicha({
        arquetipo: d.personaje.arquetipo,
        atributos: d.personaje.atributos,
        votoInicial: d.personaje.votoInicial,
        inventario: d.personaje.inventario,
      });
    } catch (e) {
      return c.json({ error: e instanceof z.ZodError ? "Ficha no válida." : (e as Error).message }, 400);
    }
    const id = await crearCampana({
      mundo,
      titulo: d.titulo,
      modelo: d.modelo,
      sesionCero: d.sesionCero,
      personaje: { nombre: d.personaje.nombre, descripcion: d.personaje.descripcion, trasfondo: d.personaje.trasfondo, ficha },
    });
    return c.json({ id }, 201);
  });

  app.get("/api/campanas/:id", async (c) => {
    const v = await vistaPartida(c.req.param("id"));
    return v ? c.json(v) : c.json({ error: "Campaña no encontrada" }, 404);
  });

  app.patch("/api/campanas/:id", async (c) => {
    const { modelo } = z.object({ modelo: z.enum(MODELOS) }).parse(await c.req.json());
    await cambiarModelo(c.req.param("id"), modelo);
    return c.json({ ok: true });
  });

  app.delete("/api/campanas/:id", async (c) => {
    await borrarCampana(c.req.param("id"));
    return c.json({ ok: true });
  });

  app.post("/api/campanas/:id/deshacer", async (c) => {
    const ok = await deshacerUltimoTurno(c.req.param("id"));
    return ok ? c.json(await vistaPartida(c.req.param("id"))) : c.json({ error: "No hay turnos que deshacer" }, 400);
  });

  app.post("/api/campanas/:id/turnos", async (c) => {
    const id = c.req.param("id");
    const { accion, opcion } = z.object({ accion: z.string(), opcion: z.number().int().min(0).max(9).nullable().default(null) }).parse(await c.req.json());
    return streamSSE(c, async (s) => {
      const enviar = (event: string, data: unknown) => s.writeSSE({ event, data: JSON.stringify(data) });
      try {
        const r = await jugarTurno(
          id,
          accion,
          (e) => {
            void enviar(e.tipo, e);
          },
          { opcion },
        );
        await enviar("fin", { resultado: r, partida: await vistaPartida(id) });
      } catch (e) {
        const mensaje = e instanceof ErrorTurno ? e.message : `Error al jugar el turno: ${(e as Error).message}`;
        if (!(e instanceof ErrorTurno)) console.error(e);
        await enviar("error", { mensaje });
      }
    });
  });

  return app;
}
