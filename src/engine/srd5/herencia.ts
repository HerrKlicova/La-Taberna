import { reconocer } from "./datos/equipo.js";
import { anadirObjeto, TIPOS_OBJETO, type Ficha5e, type Mision, type Objeto } from "./ficha.js";

// Partidas empezadas con los reglamentos anteriores (el d20 propio e Ironsworn):
// la ficha se hace de nuevo, pero lo que el personaje llevaba y sus asuntos
// pendientes pasan a la nueva.

const texto = (v: unknown, max: number): string => (typeof v === "string" ? v.trim().slice(0, max) : "");
const filas = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.map((x) => (typeof x === "string" ? { nombre: x } : x)).filter((x) => x && typeof x === "object") : []);

/** Lo que vale cumplir una misión heredada: una quinta parte del camino al nivel 2. */
const PX_HEREDADA = 60;

export function heredar(original: Ficha5e, antigua: unknown): Ficha5e {
  const f = structuredClone(original);
  const v = (antigua ?? {}) as Record<string, unknown>;

  for (const o of filas(v.inventario)) {
    const nombre = texto(o.nombre, 80);
    if (!nombre) continue;
    const r = reconocer(nombre);
    // El equipo que ya da la clase no se duplica.
    if (r && r.tipo !== "consumible" && f.inventario.some((x) => x.ref === r.id)) continue;
    const tipo = (TIPOS_OBJETO as readonly unknown[]).includes(o.tipo) ? (o.tipo as Objeto["tipo"]) : (r?.tipo ?? "objeto");
    anadirObjeto(f, nombre, tipo, texto(o.detalle, 160));
  }
  f.cobre += Math.max(0, Math.round(Number(v.monedas) || 0)) * 100;

  const nuevas: Mision[] = filas(v.misiones).map((m, i) => ({
    id: texto(m.id, 20) || `h${i}`,
    titulo: texto(m.titulo, 120),
    descripcion: texto(m.descripcion, 800),
    objetivo: texto(m.objetivo, 300),
    estado: m.estado === "completada" || m.estado === "fallida" ? m.estado : "activa",
    notas: (Array.isArray(m.notas) ? m.notas : []).map((n) => texto(n, 300)).filter(Boolean),
    xp: PX_HEREDADA,
  }));
  // En Ironsworn, los votos hacían de misiones.
  filas(v.pistas).forEach((p, i) => {
    if (p.tipo === "voto") nuevas.push({ id: `v${i}`, titulo: texto(p.titulo, 120), descripcion: "", objetivo: "", estado: p.terminada ? "completada" : "activa", notas: [], xp: PX_HEREDADA });
  });
  f.misiones.push(...nuevas.filter((m) => m.titulo));
  return f;
}
