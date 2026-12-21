import { randomUUID } from "node:crypto";
import type { InValue, Transaction } from "@libsql/client";
import { db } from "./cliente.js";
import { esEscena, escenaDeLugar, type Escena as TipoEscena } from "../comun/escenas.js";
import { esquemaEstadoMundo, esquemaMundo, esquemaSesionCero, estadoInicial, type EstadoMundo, type Mundo, type SesionCero } from "../dj/mundo.js";

// ---------- Tipos de filas ----------

export interface Campana {
  id: string;
  mundo_id: string;
  titulo: string;
  sistema_id: string;
  modelo_narrador: string;
  sesion_cero: SesionCero;
  mundo: Mundo;
  estado_mundo: EstadoMundo;
  escena_actual: number;
  turno_actual: number;
  /** Último turno jugado con un reglamento retirado: no se puede deshacer más atrás. */
  conversion_turno: number;
  creado_en: string;
  actualizado_en: string;
}

export interface Personaje {
  id: string;
  campana_id: string;
  nombre: string;
  descripcion: string;
  trasfondo: string;
  ficha: unknown;
}

export interface Pnj {
  id: string;
  nombre: string;
  descripcion: string;
  actitud: string;
  estado: string;
  ubicacion: string;
  conoce: string[];
  /** De -100 (enemigo) a 100 (leal). */
  confianza: number;
  /** El personaje jugador lo conoce. */
  conocido: boolean;
  /** Por qué ha cambiado su confianza: lo que recuerda del personaje. */
  recuerdos: { turno: number; cambio: number; motivo: string }[];
}

export interface Turno {
  numero: number;
  escena: number;
  accion_jugador: string;
  narracion: string;
  mecanica: unknown[];
  cambios: unknown[];
  /** Lo que resolvieron las reglas, tal como se le contó al narrador. */
  hechos: string[];
  coste_usd: number;
  creado_en: string;
  /** Lugar y momento del día al terminar el turno (para la cabecera de escena). */
  escenario: { lugar?: string; momento?: string; escena?: string | null };
}

export interface EntradaLore {
  id: number;
  titulo: string;
  contenido: string;
  palabras_clave: string[];
  constante: boolean;
  prioridad: number;
  secreto: boolean;
  turno_origen: number | null;
}

export interface Escena {
  numero: number;
  titulo: string;
  lugar: string;
  turno_inicio: number;
  turno_fin: number | null;
}

/** Instantánea del estado mutable (para deshacer un turno). */
export interface EstadoPartida {
  ficha: unknown;
  estado_mundo: EstadoMundo;
  pnjs: Pnj[];
  escena_actual: number;
}

type Fila = Record<string, unknown>;
const json = <T>(v: unknown): T => JSON.parse(String(v)) as T;

function aCampana(f: Fila): Campana {
  return {
    id: String(f.id),
    mundo_id: String(f.mundo_id),
    titulo: String(f.titulo),
    sistema_id: String(f.sistema_id),
    modelo_narrador: String(f.modelo_narrador),
    sesion_cero: esquemaSesionCero.parse(json(f.sesion_cero)),
    mundo: esquemaMundo.parse(json(f.mundo)),
    estado_mundo: esquemaEstadoMundo.parse(json(f.estado_mundo)),
    escena_actual: Number(f.escena_actual),
    turno_actual: Number(f.turno_actual),
    conversion_turno: Number(f.conversion_turno ?? 0),
    creado_en: String(f.creado_en),
    actualizado_en: String(f.actualizado_en),
  };
}

function aPnj(f: Fila): Pnj {
  return {
    id: String(f.id),
    nombre: String(f.nombre),
    descripcion: String(f.descripcion),
    actitud: String(f.actitud),
    estado: String(f.estado),
    ubicacion: String(f.ubicacion),
    conoce: json<string[]>(f.conoce),
    confianza: Number(f.confianza ?? 0),
    conocido: Number(f.conocido ?? 0) === 1,
    recuerdos: json<Pnj["recuerdos"]>(f.recuerdos ?? "[]"),
  };
}

function aLore(f: Fila): EntradaLore {
  return {
    id: Number(f.id),
    titulo: String(f.titulo),
    contenido: String(f.contenido),
    palabras_clave: json<string[]>(f.palabras_clave),
    constante: Number(f.constante) === 1,
    prioridad: Number(f.prioridad),
    secreto: Number(f.secreto) === 1,
    turno_origen: f.turno_origen === null || f.turno_origen === undefined ? null : Number(f.turno_origen),
  };
}

// ---------- Mundos ----------

export async function guardarMundo(m: Mundo, origen: "predefinido" | "generado" = "predefinido"): Promise<void> {
  await db().execute({
    sql: `INSERT INTO mundos (id, nombre, descripcion, sistema_id, datos, origen) VALUES (?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET nombre = excluded.nombre, descripcion = excluded.descripcion, sistema_id = excluded.sistema_id, datos = excluded.datos`,
    args: [m.id, m.nombre, m.descripcion, m.sistema_id, JSON.stringify(m), origen],
  });
}

export async function listarMundos(): Promise<{ id: string; nombre: string; descripcion: string; sistema_id: string }[]> {
  const r = await db().execute("SELECT id, nombre, descripcion, sistema_id FROM mundos ORDER BY nombre");
  return r.rows.map((f) => ({ id: String(f.id), nombre: String(f.nombre), descripcion: String(f.descripcion), sistema_id: String(f.sistema_id) }));
}

export async function obtenerMundo(id: string): Promise<Mundo | null> {
  const r = await db().execute({ sql: "SELECT datos FROM mundos WHERE id = ?", args: [id] });
  const f = r.rows[0];
  return f ? esquemaMundo.parse(json(f.datos)) : null;
}

// ---------- Campañas ----------

export interface NuevaCampana {
  mundo: Mundo;
  titulo: string;
  modelo: string;
  sesionCero: SesionCero;
  personaje: { nombre: string; descripcion: string; trasfondo: string; ficha: unknown };
}

export async function crearCampana(n: NuevaCampana): Promise<string> {
  const id = randomUUID();
  const estado = estadoInicial(n.mundo);
  const tx = await db().transaction("write");
  try {
    await tx.execute({
      sql: `INSERT INTO campanas (id, mundo_id, titulo, sistema_id, modelo_narrador, sesion_cero, mundo, estado_mundo)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [id, n.mundo.id, n.titulo, n.mundo.sistema_id, n.modelo, JSON.stringify(n.sesionCero), JSON.stringify(n.mundo), JSON.stringify(estado)],
    });
    await tx.execute({
      sql: "INSERT INTO personajes (id, campana_id, nombre, descripcion, trasfondo, ficha) VALUES (?, ?, ?, ?, ?, ?)",
      args: [randomUUID(), id, n.personaje.nombre, n.personaje.descripcion, n.personaje.trasfondo, JSON.stringify(n.personaje.ficha)],
    });
    for (const p of n.mundo.pnjs) {
      await tx.execute({
        sql: "INSERT INTO pnjs (id, campana_id, nombre, descripcion, actitud, ubicacion, conoce, confianza, conocido) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)",
        args: [randomUUID(), id, p.nombre, p.descripcion, p.actitud, p.ubicacion, JSON.stringify(p.conoce), p.confianza],
      });
    }
    for (const l of n.mundo.lore) {
      await tx.execute({
        sql: "INSERT INTO lore (campana_id, titulo, contenido, palabras_clave, constante, secreto) VALUES (?, ?, ?, ?, ?, ?)",
        args: [id, l.titulo, l.contenido, JSON.stringify(l.palabras_clave), l.constante ? 1 : 0, l.secreto ? 1 : 0],
      });
    }
    await tx.execute({
      sql: "INSERT INTO escenas (campana_id, numero, titulo, lugar, turno_inicio) VALUES (?, 1, ?, ?, 1)",
      args: [id, "Llegada", estado.lugar_actual],
    });
    await tx.commit();
  } catch (e) {
    await tx.rollback();
    throw e;
  }
  return id;
}

export interface CampanaResumen {
  id: string;
  titulo: string;
  personaje: string;
  mundo: string;
  sistema_id: string;
  turno_actual: number;
  modelo_narrador: string;
  coste_usd: number;
  actualizado_en: string;
  /** Situación actual, para la portada. */
  lugar: string;
  momento: string;
  escena: TipoEscena;
  nieve: boolean;
  /** Último párrafo de la historia. */
  extracto: string;
  ficha: unknown;
}

export async function listarCampanas(): Promise<CampanaResumen[]> {
  const r = await db().execute(`
    SELECT c.id, c.titulo, c.sistema_id, c.turno_actual, c.modelo_narrador, c.actualizado_en, c.mundo, c.estado_mundo, p.nombre AS personaje, p.ficha,
           (SELECT narracion FROM turnos t WHERE t.campana_id = c.id ORDER BY numero DESC LIMIT 1) AS narracion,
           COALESCE((SELECT SUM(coste_usd) FROM uso_api u WHERE u.campana_id = c.id), 0) AS coste
    FROM campanas c JOIN personajes p ON p.campana_id = c.id
    ORDER BY c.actualizado_en DESC`);
  return r.rows.map((f) => {
    const mundo = esquemaMundo.parse(json(f.mundo));
    const estado = esquemaEstadoMundo.parse(json(f.estado_mundo));
    const texto = String(f.narracion || mundo.inicio.replaceAll("{pj}", String(f.personaje)));
    return {
      id: String(f.id),
      titulo: String(f.titulo),
      personaje: String(f.personaje),
      mundo: mundo.nombre,
      sistema_id: String(f.sistema_id),
      turno_actual: Number(f.turno_actual),
      modelo_narrador: String(f.modelo_narrador),
      coste_usd: Number(f.coste),
      actualizado_en: String(f.actualizado_en),
      lugar: estado.lugar_actual,
      momento: estado.momento,
      escena: escenaActual(estado, mundo),
      nieve: nieva(mundo),
      extracto: texto.trim().split(/\n{2,}/).at(-1) ?? "",
      ficha: json(f.ficha),
    };
  });
}

/** Ilustración que toca ahora (las campañas antiguas no la guardaban). */
export function escenaActual(e: { lugar_actual: string; escena?: string | null }, m: Mundo): TipoEscena {
  return esEscena(e.escena) ? e.escena : escenaDeLugar(e.lugar_actual, m.lugares);
}

export function nieva(m: Mundo): boolean {
  return m.nieve ?? /invierno|nieve|hielo/i.test(m.descripcion);
}

export async function obtenerCampana(id: string): Promise<Campana | null> {
  const r = await db().execute({ sql: "SELECT * FROM campanas WHERE id = ?", args: [id] });
  return r.rows[0] ? aCampana(r.rows[0] as Fila) : null;
}

export async function borrarCampana(id: string): Promise<void> {
  const tablas = ["personajes", "pnjs", "escenas", "turnos", "tiradas", "lore", "resumenes", "uso_api"];
  await db().batch(
    [...tablas.map((t) => ({ sql: `DELETE FROM ${t} WHERE campana_id = ?`, args: [id] })), { sql: "DELETE FROM campanas WHERE id = ?", args: [id] }],
    "write",
  );
}

export async function cambiarModelo(id: string, modelo: string): Promise<void> {
  await db().execute({ sql: "UPDATE campanas SET modelo_narrador = ? WHERE id = ?", args: [modelo, id] });
}

export async function cambiarFicha(campanaId: string, ficha: unknown): Promise<void> {
  await db().execute({ sql: "UPDATE personajes SET ficha = ? WHERE campana_id = ?", args: [JSON.stringify(ficha), campanaId] });
}

/** Pasa una partida a otro reglamento. Lo ya jugado se queda como está y no se puede deshacer. */
export async function convertirCampana(id: string, sistemaId: string, ficha: unknown): Promise<void> {
  await db().batch(
    [
      { sql: "UPDATE campanas SET sistema_id = ?, conversion_turno = turno_actual WHERE id = ?", args: [sistemaId, id] },
      { sql: "UPDATE personajes SET ficha = ? WHERE campana_id = ?", args: [JSON.stringify(ficha), id] },
    ],
    "write",
  );
}

export async function obtenerPersonaje(campanaId: string): Promise<Personaje> {
  const r = await db().execute({ sql: "SELECT * FROM personajes WHERE campana_id = ?", args: [campanaId] });
  const f = r.rows[0];
  if (!f) throw new Error("La campaña no tiene personaje");
  return {
    id: String(f.id),
    campana_id: String(f.campana_id),
    nombre: String(f.nombre),
    descripcion: String(f.descripcion),
    trasfondo: String(f.trasfondo),
    ficha: json(f.ficha),
  };
}

export async function listarPnjs(campanaId: string): Promise<Pnj[]> {
  const r = await db().execute({ sql: "SELECT * FROM pnjs WHERE campana_id = ? ORDER BY nombre", args: [campanaId] });
  return r.rows.map((f) => aPnj(f as Fila));
}

export async function listarEscenas(campanaId: string): Promise<Escena[]> {
  const r = await db().execute({ sql: "SELECT * FROM escenas WHERE campana_id = ? ORDER BY numero", args: [campanaId] });
  return r.rows.map((f) => ({
    numero: Number(f.numero),
    titulo: String(f.titulo),
    lugar: String(f.lugar),
    turno_inicio: Number(f.turno_inicio),
    turno_fin: f.turno_fin === null ? null : Number(f.turno_fin),
  }));
}

// ---------- Turnos e historial ----------

export async function listarTurnos(campanaId: string, desde = 1, hasta = Number.MAX_SAFE_INTEGER): Promise<Turno[]> {
  const r = await db().execute({
    sql: "SELECT * FROM turnos WHERE campana_id = ? AND numero >= ? AND numero <= ? ORDER BY numero",
    args: [campanaId, desde, hasta],
  });
  return r.rows.map((f) => ({
    numero: Number(f.numero),
    escena: Number(f.escena),
    accion_jugador: String(f.accion_jugador),
    narracion: String(f.narracion),
    mecanica: json<unknown[]>(f.mecanica),
    cambios: json<unknown[]>(f.cambios),
    hechos: json<string[]>(f.hechos ?? "[]"),
    coste_usd: Number(f.coste_usd),
    creado_en: String(f.creado_en),
    escenario: json<Turno["escenario"]>(f.escenario ?? "{}"),
  }));
}

export async function estadoActual(campanaId: string): Promise<EstadoPartida> {
  const [c, p, pnjs] = await Promise.all([obtenerCampana(campanaId), obtenerPersonaje(campanaId), listarPnjs(campanaId)]);
  if (!c) throw new Error("Campaña no encontrada");
  return { ficha: p.ficha, estado_mundo: c.estado_mundo, pnjs, escena_actual: c.escena_actual };
}

async function escribirEstado(tx: Transaction, campanaId: string, e: EstadoPartida, turnoActual: number): Promise<void> {
  await tx.execute({
    sql: "UPDATE campanas SET estado_mundo = ?, escena_actual = ?, turno_actual = ?, actualizado_en = datetime('now') WHERE id = ?",
    args: [JSON.stringify(e.estado_mundo), e.escena_actual, turnoActual, campanaId],
  });
  await tx.execute({ sql: "UPDATE personajes SET ficha = ? WHERE campana_id = ?", args: [JSON.stringify(e.ficha), campanaId] });
  await tx.execute({ sql: "DELETE FROM pnjs WHERE campana_id = ?", args: [campanaId] });
  for (const p of e.pnjs) {
    await tx.execute({
      sql: "INSERT INTO pnjs (id, campana_id, nombre, descripcion, actitud, estado, ubicacion, conoce, confianza, conocido, recuerdos) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      args: [p.id, campanaId, p.nombre, p.descripcion, p.actitud, p.estado, p.ubicacion, JSON.stringify(p.conoce), p.confianza ?? 0, p.conocido ? 1 : 0, JSON.stringify(p.recuerdos ?? [])],
    });
  }
}

export interface TurnoAGuardar {
  campanaId: string;
  numero: number;
  accion: string;
  narracion: string;
  mecanica: unknown[];
  cambios: unknown[];
  hechos: string[];
  estadoAntes: EstadoPartida;
  estadoDespues: EstadoPartida;
  costeUsd: number;
  loreNuevo: { titulo: string; contenido: string; palabras_clave: string[]; secreto: boolean }[];
  escenaCerrada: { titulo: string } | null;
  tiradas: { tipo: string; datos: unknown; semilla: string }[];
}

/** Guarda un turno completo de forma atómica (guardado automático). */
export async function guardarTurno(t: TurnoAGuardar): Promise<void> {
  const tx = await db().transaction("write");
  try {
    await tx.execute({
      sql: `INSERT INTO turnos (campana_id, numero, escena, accion_jugador, narracion, mecanica, cambios, estado_antes, coste_usd, escenario, hechos)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        t.campanaId,
        t.numero,
        t.estadoAntes.escena_actual,
        t.accion,
        t.narracion,
        JSON.stringify(t.mecanica),
        JSON.stringify(t.cambios),
        JSON.stringify(t.estadoAntes),
        t.costeUsd,
        JSON.stringify({ lugar: t.estadoDespues.estado_mundo.lugar_actual, momento: t.estadoDespues.estado_mundo.momento, escena: t.estadoDespues.estado_mundo.escena }),
        JSON.stringify(t.hechos),
      ],
    });
    for (const tir of t.tiradas) {
      await tx.execute({
        sql: "INSERT INTO tiradas (campana_id, turno, tipo, datos, semilla) VALUES (?, ?, ?, ?, ?)",
        args: [t.campanaId, t.numero, tir.tipo, JSON.stringify(tir.datos), tir.semilla],
      });
    }
    for (const l of t.loreNuevo) {
      await tx.execute({
        sql: "INSERT INTO lore (campana_id, titulo, contenido, palabras_clave, secreto, turno_origen) VALUES (?, ?, ?, ?, ?, ?)",
        args: [t.campanaId, l.titulo, l.contenido, JSON.stringify(l.palabras_clave), l.secreto ? 1 : 0, t.numero],
      });
    }
    if (t.escenaCerrada) {
      await tx.execute({
        sql: "UPDATE escenas SET titulo = ?, turno_fin = ? WHERE campana_id = ? AND numero = ?",
        args: [t.escenaCerrada.titulo, t.numero, t.campanaId, t.estadoAntes.escena_actual],
      });
      await tx.execute({
        sql: "INSERT INTO escenas (campana_id, numero, titulo, lugar, turno_inicio) VALUES (?, ?, '', ?, ?)",
        args: [t.campanaId, t.estadoDespues.escena_actual, t.estadoDespues.estado_mundo.lugar_actual, t.numero + 1],
      });
    }
    await escribirEstado(tx, t.campanaId, t.estadoDespues, t.numero);
    await tx.commit();
  } catch (e) {
    await tx.rollback();
    throw e;
  }
}

/** Deshace el último turno: restaura el estado anterior y borra lo que creó. */
export async function deshacerUltimoTurno(campanaId: string): Promise<boolean> {
  const c = await obtenerCampana(campanaId);
  if (!c || c.turno_actual <= c.conversion_turno) return false;
  const n = c.turno_actual;
  const r = await db().execute({ sql: "SELECT estado_antes FROM turnos WHERE campana_id = ? AND numero = ?", args: [campanaId, n] });
  const f = r.rows[0];
  if (!f) return false;
  const antes = json<EstadoPartida>(f.estado_antes);
  const tx = await db().transaction("write");
  try {
    await tx.execute({ sql: "DELETE FROM turnos WHERE campana_id = ? AND numero = ?", args: [campanaId, n] });
    await tx.execute({ sql: "DELETE FROM tiradas WHERE campana_id = ? AND turno = ?", args: [campanaId, n] });
    await tx.execute({ sql: "DELETE FROM lore WHERE campana_id = ? AND turno_origen = ?", args: [campanaId, n] });
    await tx.execute({ sql: "DELETE FROM resumenes WHERE campana_id = ? AND hasta_turno >= ?", args: [campanaId, n] });
    await tx.execute({ sql: "DELETE FROM escenas WHERE campana_id = ? AND numero > ?", args: [campanaId, antes.escena_actual] });
    await tx.execute({ sql: "UPDATE escenas SET turno_fin = NULL WHERE campana_id = ? AND numero = ?", args: [campanaId, antes.escena_actual] });
    await escribirEstado(tx, campanaId, antes, n - 1);
    await tx.commit();
  } catch (e) {
    await tx.rollback();
    throw e;
  }
  return true;
}

// ---------- Lore ----------

export async function listarLore(campanaId: string): Promise<EntradaLore[]> {
  const r = await db().execute({ sql: "SELECT * FROM lore WHERE campana_id = ? ORDER BY id", args: [campanaId] });
  return r.rows.map((f) => aLore(f as Fila));
}

export async function anadirLore(campanaId: string, l: { titulo: string; contenido: string; palabras_clave: string[]; secreto?: boolean }): Promise<void> {
  await db().execute({
    sql: "INSERT INTO lore (campana_id, titulo, contenido, palabras_clave, secreto) VALUES (?, ?, ?, ?, ?)",
    args: [campanaId, l.titulo, l.contenido, JSON.stringify(l.palabras_clave), l.secreto ? 1 : 0],
  });
}

// ---------- Resúmenes ----------

export interface Resumen {
  nivel: "bloque" | "campana";
  desde_turno: number;
  hasta_turno: number;
  texto: string;
}

export async function listarResumenes(campanaId: string): Promise<Resumen[]> {
  const r = await db().execute({ sql: "SELECT * FROM resumenes WHERE campana_id = ? ORDER BY desde_turno", args: [campanaId] });
  return r.rows.map((f) => ({
    nivel: String(f.nivel) as Resumen["nivel"],
    desde_turno: Number(f.desde_turno),
    hasta_turno: Number(f.hasta_turno),
    texto: String(f.texto),
  }));
}

export async function guardarResumen(campanaId: string, r: Resumen): Promise<void> {
  await db().execute({
    sql: `INSERT INTO resumenes (campana_id, nivel, desde_turno, hasta_turno, texto) VALUES (?, ?, ?, ?, ?)
          ON CONFLICT(campana_id, nivel, desde_turno) DO UPDATE SET hasta_turno = excluded.hasta_turno, texto = excluded.texto`,
    args: [campanaId, r.nivel, r.desde_turno, r.hasta_turno, r.texto],
  });
}

// ---------- Uso de la API y coste ----------

export interface RegistroUso {
  campanaId: string | null;
  turno: number | null;
  proposito: string;
  modelo: string;
  input: number;
  cacheWrite: number;
  cacheRead: number;
  output: number;
  costeUsd: number;
}

export async function registrarUso(u: RegistroUso): Promise<void> {
  const args: InValue[] = [u.campanaId, u.turno, u.proposito, u.modelo, u.input, u.cacheWrite, u.cacheRead, u.output, u.costeUsd];
  await db().execute({
    sql: `INSERT INTO uso_api (campana_id, turno, proposito, modelo, input_tokens, cache_write_tokens, cache_read_tokens, output_tokens, coste_usd)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args,
  });
}

export async function costeCampana(campanaId: string): Promise<number> {
  const r = await db().execute({ sql: "SELECT COALESCE(SUM(coste_usd), 0) AS c FROM uso_api WHERE campana_id = ?", args: [campanaId] });
  return Number(r.rows[0]?.c ?? 0);
}

export async function costeMes(): Promise<number> {
  const r = await db().execute("SELECT COALESCE(SUM(coste_usd), 0) AS c FROM uso_api WHERE creado_en >= date('now', 'start of month')");
  return Number(r.rows[0]?.c ?? 0);
}
