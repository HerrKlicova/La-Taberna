import { createClient, type Client } from "@libsql/client";
import { env } from "../config/env.js";

const ESQUEMA = [
  `CREATE TABLE IF NOT EXISTS mundos (
    id TEXT PRIMARY KEY,
    nombre TEXT NOT NULL,
    descripcion TEXT NOT NULL,
    sistema_id TEXT NOT NULL,
    datos TEXT NOT NULL,
    origen TEXT NOT NULL DEFAULT 'predefinido',
    creado_en TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS campanas (
    id TEXT PRIMARY KEY,
    mundo_id TEXT NOT NULL,
    titulo TEXT NOT NULL,
    sistema_id TEXT NOT NULL,
    modelo_narrador TEXT NOT NULL,
    sesion_cero TEXT NOT NULL,
    mundo TEXT NOT NULL,
    estado_mundo TEXT NOT NULL,
    escena_actual INTEGER NOT NULL DEFAULT 1,
    turno_actual INTEGER NOT NULL DEFAULT 0,
    creado_en TEXT NOT NULL DEFAULT (datetime('now')),
    actualizado_en TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS personajes (
    id TEXT PRIMARY KEY,
    campana_id TEXT NOT NULL UNIQUE,
    nombre TEXT NOT NULL,
    descripcion TEXT NOT NULL,
    trasfondo TEXT NOT NULL,
    ficha TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS pnjs (
    id TEXT PRIMARY KEY,
    campana_id TEXT NOT NULL,
    nombre TEXT NOT NULL,
    descripcion TEXT NOT NULL DEFAULT '',
    actitud TEXT NOT NULL DEFAULT 'neutral',
    estado TEXT NOT NULL DEFAULT 'vivo',
    ubicacion TEXT NOT NULL DEFAULT '',
    conoce TEXT NOT NULL DEFAULT '[]',
    UNIQUE (campana_id, nombre)
  )`,
  `CREATE TABLE IF NOT EXISTS escenas (
    campana_id TEXT NOT NULL,
    numero INTEGER NOT NULL,
    titulo TEXT NOT NULL DEFAULT '',
    lugar TEXT NOT NULL DEFAULT '',
    turno_inicio INTEGER NOT NULL,
    turno_fin INTEGER,
    PRIMARY KEY (campana_id, numero)
  )`,
  `CREATE TABLE IF NOT EXISTS turnos (
    campana_id TEXT NOT NULL,
    numero INTEGER NOT NULL,
    escena INTEGER NOT NULL,
    accion_jugador TEXT NOT NULL,
    narracion TEXT NOT NULL,
    mecanica TEXT NOT NULL DEFAULT '[]',
    cambios TEXT NOT NULL DEFAULT '[]',
    estado_antes TEXT NOT NULL,
    coste_usd REAL NOT NULL DEFAULT 0,
    creado_en TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (campana_id, numero)
  )`,
  `CREATE TABLE IF NOT EXISTS tiradas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    campana_id TEXT NOT NULL,
    turno INTEGER NOT NULL,
    tipo TEXT NOT NULL,
    datos TEXT NOT NULL,
    semilla TEXT NOT NULL,
    creado_en TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS lore (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    campana_id TEXT NOT NULL,
    titulo TEXT NOT NULL,
    contenido TEXT NOT NULL,
    palabras_clave TEXT NOT NULL DEFAULT '[]',
    constante INTEGER NOT NULL DEFAULT 0,
    prioridad INTEGER NOT NULL DEFAULT 0,
    secreto INTEGER NOT NULL DEFAULT 0,
    turno_origen INTEGER,
    creado_en TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS resumenes (
    campana_id TEXT NOT NULL,
    nivel TEXT NOT NULL,
    desde_turno INTEGER NOT NULL,
    hasta_turno INTEGER NOT NULL,
    texto TEXT NOT NULL,
    creado_en TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (campana_id, nivel, desde_turno)
  )`,
  `CREATE TABLE IF NOT EXISTS uso_api (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    campana_id TEXT,
    turno INTEGER,
    proposito TEXT NOT NULL,
    modelo TEXT NOT NULL,
    input_tokens INTEGER NOT NULL,
    cache_write_tokens INTEGER NOT NULL,
    cache_read_tokens INTEGER NOT NULL,
    output_tokens INTEGER NOT NULL,
    coste_usd REAL NOT NULL,
    creado_en TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE INDEX IF NOT EXISTS idx_uso_campana ON uso_api (campana_id, turno)`,
  `CREATE INDEX IF NOT EXISTS idx_lore_campana ON lore (campana_id)`,
];

let cliente: Client | null = null;

export function db(): Client {
  if (!cliente) {
    cliente = createClient({ url: env.DATABASE_URL, authToken: env.DATABASE_AUTH_TOKEN });
  }
  return cliente;
}

/** Solo para tests: usa una base de datos concreta (p. ej. en memoria). */
export function usarCliente(c: Client): void {
  cliente = c;
}

/** Columnas añadidas después de la primera versión (ALTER idempotente). */
const COLUMNAS_NUEVAS: [tabla: string, columna: string, definicion: string][] = [
  ["pnjs", "confianza", "INTEGER NOT NULL DEFAULT 0"],
  ["pnjs", "conocido", "INTEGER NOT NULL DEFAULT 0"],
  ["pnjs", "recuerdos", "TEXT NOT NULL DEFAULT '[]'"],
  ["turnos", "escenario", "TEXT NOT NULL DEFAULT '{}'"],
  ["turnos", "hechos", "TEXT NOT NULL DEFAULT '[]'"],
  // Último turno jugado con las reglas antiguas: no se puede deshacer más atrás.
  ["campanas", "conversion_turno", "INTEGER NOT NULL DEFAULT 0"],
];

export async function migrar(c: Client = db()): Promise<void> {
  await c.batch(ESQUEMA, "write");
  for (const [tabla, columna, def] of COLUMNAS_NUEVAS) {
    const info = await c.execute(`PRAGMA table_info(${tabla})`);
    if (!info.rows.some((f) => f.name === columna)) await c.execute(`ALTER TABLE ${tabla} ADD COLUMN ${columna} ${def}`);
  }
}
