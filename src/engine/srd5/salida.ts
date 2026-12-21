import type { Cambio, ContextoSistema, Rng } from "../tipos.js";
import { condicion, CONDICIONES, DIFICULTADES, esCar, esCondicion, esDif, IDS_CAR, IDS_CONDICION, IDS_DIF, NOMBRE_CAR, TIPOS_DANO, type TipoDano } from "./datos/base.js";
import { anadirObjeto, TIPOS_OBJETO, type Ficha5e, type Objeto } from "./ficha.js";
import { Descansante } from "./descansos.js";
import { media, type Mecanica } from "./tiradas.js";

// Lo que el narrador propone que cambie en la ficha. Él propone; aquí se
// comprueba, se limita y se tiran los dados.

const str = { type: "string" };
const bool = { type: "boolean" };
const elige = (ids: readonly string[]) => ({ type: "string", enum: [...ids] });
const lista = (props: Record<string, unknown>) => ({ type: "array", items: { type: "object", properties: props, required: Object.keys(props), additionalProperties: false } });

const RECOMPENSAS = { pequena: 0.1, media: 0.2, grande: 0.35 } as const;
const LOGROS = { ninguno: 0, pequeno: 0.05, grande: 0.15 } as const;

export const esquemaSalida: Record<string, unknown> = {
  objetos: lista({ accion: elige(["gana", "pierde"]), nombre: str, tipo: elige(TIPOS_OBJETO), detalle: str, cantidad: { type: "integer" } }),
  oro: { type: "number" },
  misiones: lista({ accion: elige(["nueva", "avanza", "completa", "falla"]), titulo: str, descripcion: str, objetivo: str, nota: str, recompensa: elige(Object.keys(RECOMPENSAS)) }),
  condiciones: lista({ accion: elige(["pone", "quita"]), condicion: elige(IDS_CONDICION) }),
  dano: str,
  dano_tipo: elige(TIPOS_DANO),
  dano_causa: str,
  curacion: str,
  enemigos_nuevos: lista({ nombre: str, perfil: str }),
  sorpresa: elige(["nadie", "personaje", "enemigos"]),
  enemigos_cambian: lista({ nombre: str, como: elige(["huye", "se_rinde", "muere", "derribado", "asustado", "cegado"]) }),
  peligro: {
    type: "object",
    properties: { caracteristica: elige(["", ...IDS_CAR]), dificultad: elige(["", ...IDS_DIF]), causa: str, dano: str, dano_tipo: elige(TIPOS_DANO), mitad: bool, condicion: elige(["", ...IDS_CONDICION]) },
    required: ["caracteristica", "dificultad", "causa", "dano", "dano_tipo", "mitad", "condicion"],
    additionalProperties: false,
  },
  logro: elige(Object.keys(LOGROS)),
  inspiracion: bool,
};

const igual = (a: string, b: string) => a.trim().toLocaleLowerCase("es") === b.trim().toLocaleLowerCase("es");
const texto = (v: unknown, max: number): string => (typeof v === "string" ? v.trim().slice(0, max) : "");
const filas = (v: unknown, max: number): Record<string, unknown>[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object").slice(0, max) : []);

/** Dados válidos y con un techo razonable para el nivel; "" si no hay. */
export function dadosSensatos(v: unknown, nivel: number): string {
  const d = texto(v, 20).replace(/\s/g, "").toLowerCase();
  if (!/^\d{0,2}d(4|6|8|10|12)([+-]\d{1,2})?$|^\d{1,2}$/.test(d) || d === "0") return "";
  const tope = 6 + 5 * nivel;
  return media(d) <= tope ? d : `${Math.max(1, Math.floor(tope / 3.5))}d6`;
}

export const dinero = (cobre: number): string => {
  const partes = [
    [Math.floor(cobre / 100), "oro"],
    [Math.floor((cobre % 100) / 10), "plata"],
    [cobre % 10, "cobre"],
  ].filter(([n]) => n);
  return partes.length ? partes.map(([n, u]) => `${n} de ${u}`).join(", ") : "0 de oro";
};

export function aplicarSalida(ficha: Ficha5e, s: Record<string, unknown>, ctx: ContextoSistema, rng: Rng, alAnotar: (m: Mecanica) => void): { ficha: Ficha5e; mecanica: Mecanica[]; hechos: string[]; cambios: Cambio[] } {
  const r = new Descansante(ficha, rng, ctx, alAnotar);
  const f = r.f;
  const cambios: Cambio[] = [];
  const cambio = (tipo: string, t: string, tono: Cambio["tono"] = "neutro", datos?: Record<string, unknown>) => cambios.push({ tipo, texto: t, tono, ...(datos ? { datos } : {}) });
  if (f.muerto) return { ficha: f, mecanica: [], hechos: [], cambios };

  for (const o of filas(s.objetos, 8)) {
    const nombre = texto(o.nombre, 80);
    if (!nombre) continue;
    const n = Math.max(1, Math.min(99, Math.round(Number(o.cantidad) || 1)));
    if (o.accion === "gana") {
      const tipo = (TIPOS_OBJETO as readonly string[]).includes(String(o.tipo)) ? (o.tipo as Objeto["tipo"]) : "objeto";
      anadirObjeto(f, nombre, tipo, texto(o.detalle, 160), n);
      cambio("objeto", `Consigues ${nombre}${n > 1 ? ` ×${n}` : ""}`, "bueno", { nombre });
    } else {
      const x = f.inventario.find((y) => igual(y.nombre, nombre)) ?? f.inventario.find((y) => y.nombre.toLocaleLowerCase("es").includes(nombre.toLocaleLowerCase("es")));
      if (!x) continue;
      if (x.cantidad > n) x.cantidad -= n;
      else f.inventario = f.inventario.filter((y) => y !== x);
      cambio("objeto", `Pierdes ${x.nombre}${n > 1 ? ` ×${n}` : ""}`, "malo", { nombre: x.nombre });
    }
  }

  const cobre = Math.round((Number(s.oro) || 0) * 100);
  if (cobre) {
    const real = Math.max(-f.cobre, Math.min(cobre, 50_000));
    f.cobre += real;
    if (real) cambio("dinero", `${real > 0 ? "Ganas" : "Pagas"} ${dinero(Math.abs(real))}`, real > 0 ? "bueno" : "neutro");
  }

  for (const m of filas(s.misiones, 4)) {
    const titulo = texto(m.titulo, 120);
    if (!titulo) continue;
    let q = f.misiones.find((x) => igual(x.titulo, titulo));
    if (!q) {
      if (m.accion !== "nueva" && m.accion !== "avanza") continue;
      const parte = RECOMPENSAS[m.recompensa as keyof typeof RECOMPENSAS] ?? RECOMPENSAS.media;
      q = { id: crypto.randomUUID().slice(0, 8), titulo, descripcion: texto(m.descripcion, 800), objetivo: texto(m.objetivo, 300), estado: "activa", notas: [], xp: r.pxPorParte(parte) };
      f.misiones.push(q);
      if (texto(m.nota, 300)) q.notas.push(texto(m.nota, 300));
      cambio("mision", `Nueva misión: ${titulo}`, "bueno", { titulo });
      continue;
    }
    if (texto(m.objetivo, 300) && q.estado === "activa") q.objetivo = texto(m.objetivo, 300);
    const nota = texto(m.nota, 300);
    if (nota && !q.notas.includes(nota)) {
      q.notas = [...q.notas, nota].slice(-12);
      if (m.accion === "avanza" || m.accion === "nueva") cambio("mision", `${titulo}: ${nota}`, "neutro", { titulo });
    }
    if (q.estado !== "activa") continue;
    if (m.accion === "completa") {
      q.estado = "completada";
      cambio("mision", `Misión cumplida: ${titulo}`, "bueno", { titulo });
      r.ganarPx(q.xp, titulo);
    } else if (m.accion === "falla") {
      q.estado = "fallida";
      cambio("mision", `Misión fallida: ${titulo}`, "malo", { titulo });
    }
  }

  for (const c of filas(s.condiciones, 4)) {
    const id = String(c.condicion);
    if (!esCondicion(id)) continue;
    const nombre = CONDICIONES[id].nombre.toLowerCase();
    if (c.accion === "quita" && f.condiciones.includes(id)) {
      r.quitarCondicion(id);
      cambio("condicion", `Ya no estás ${nombre}`, "bueno");
    } else if (c.accion === "pone" && id !== "inconsciente" && r.ponerCondicion(id)) cambio("condicion", `Estás ${nombre}`, "malo");
  }

  const tipoDano = (v: unknown): TipoDano => ((TIPOS_DANO as readonly unknown[]).includes(v) ? (v as TipoDano) : "contundente");
  const dano = dadosSensatos(s.dano, f.nivel);
  if (dano) r.herir(r.rodar(dano), tipoDano(s.dano_tipo), texto(s.dano_causa, 80) || "Daño");
  const cura = dadosSensatos(s.curacion, f.nivel);
  if (cura && f.pg < f.pgMax && !f.muerte) r.curar(r.rodar(cura), "Curación");

  for (const e of filas(s.enemigos_cambian, 8)) {
    const n = texto(e.nombre, 60);
    const x = r.vivos().find((y) => igual(y.nombre, n)) ?? r.vivos().find((y) => y.nombre.toLocaleLowerCase("es").includes(n.toLocaleLowerCase("es")));
    if (!x || !n) continue;
    if (e.como === "huye") x.estado = "huido";
    else if (e.como === "se_rinde") x.estado = "rendido";
    else if (e.como === "muere") {
      x.estado = "muerto";
      x.pg = 0;
    } else if (esCondicion(e.como)) x.condiciones.push({ id: e.como, breve: true });
    const como = { huye: "huye", se_rinde: "se rinde", muere: "cae" }[String(e.como)] ?? `queda ${condicion(String(e.como))?.nombre.toLowerCase()}`;
    cambio("combate", `${x.nombre} ${como}`, "bueno");
  }
  if (f.combate && !r.vivos().length) r.cerrarCombate("acuerdo");

  const nuevos = filas(s.enemigos_nuevos, 6)
    .map((e) => ({ nombre: texto(e.nombre, 60), perfil: String(e.perfil) }))
    .filter((e) => e.nombre);
  if (nuevos.length && !f.muerte && !f.muerto) {
    const habia = !!f.combate;
    r.empezar(nuevos, s.sorpresa === "personaje" ? "jugador" : s.sorpresa === "enemigos" ? "enemigos" : "");
    cambio("combate", habia ? `Se suman al combate: ${nuevos.map((e) => e.nombre).join(", ")}` : `¡Combate! ${nuevos.map((e) => e.nombre).join(", ")}`, "malo");
  }

  const p = (s.peligro ?? {}) as Record<string, unknown>;
  if (esCar(p.caracteristica) && !f.muerte && !f.muerto) {
    f.salvacion = {
      car: p.caracteristica,
      cd: Math.min(20, DIFICULTADES[esDif(p.dificultad) ? p.dificultad : "media"].cd),
      motivo: texto(p.causa, 120) || "un peligro repentino",
      dano: dadosSensatos(p.dano, f.nivel),
      tipo: tipoDano(p.dano_tipo),
      mitad: p.mitad === true,
      condicion: esCondicion(p.condicion) && p.condicion !== "inconsciente" ? p.condicion : "",
    };
    cambio("peligro", `Peligro: ${f.salvacion.motivo}. Te espera una salvación de ${NOMBRE_CAR[f.salvacion.car]}`, "malo");
  }

  const logro = LOGROS[s.logro as keyof typeof LOGROS] ?? 0;
  if (logro) r.ganarPx(r.pxPorParte(logro), "logro");
  if (s.inspiracion === true && !f.inspiracion) {
    f.inspiracion = true;
    cambio("inspiracion", "Ganas inspiración heroica", "bueno");
  }
  // Con letalidad baja, caer fuera de combate no detiene la historia.
  if (f.muerte?.estable) r.despertarDerrotado();
  return { ficha: f, mecanica: r.mecanica, hechos: r.hechos, cambios };
}
