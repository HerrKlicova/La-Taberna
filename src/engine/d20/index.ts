import { z } from "zod";
import { bonoConfianza, HABILIDADES_CON_CONFIANZA } from "../../comun/confianza.js";
import type { ContextoTirada, DefHerramienta, ResultadoCambio, ResultadoMecanico, Rng, SistemaReglas } from "../tipos.js";
import {
  ARQUETIPOS,
  DIFICULTADES,
  HABILIDADES,
  IDS_DIFICULTAD,
  IDS_HABILIDAD,
  MOD_MAX,
  NOMBRE_HABILIDAD,
  TIPOS_OBJETO,
  esquemaCreacion,
  esquemaFicha,
  umbralMejora,
  xpParaSubir,
  type Dificultad,
  type FichaD20,
} from "./ficha.js";

export class ErrorTirada extends Error {}

export type GradoD20 = "critico" | "exito" | "parcial" | "fallo" | "pifia";

export const NOMBRE_GRADO_D20: Record<GradoD20, string> = {
  critico: "éxito crítico",
  exito: "éxito",
  parcial: "éxito parcial",
  fallo: "fallo",
  pifia: "pifia",
};

export interface ResultadoD20 extends ResultadoMecanico {
  sistema: "d20";
  grado: GradoD20;
  dados: {
    d20: number;
    modificador: number;
    bonificacion: number;
    /** Lo que suma o resta la confianza del PNJ en tiradas sociales. */
    confianza: number;
    pnj: string | null;
    total: number;
    cd: number;
    dificultad: string;
    motivo: string;
    /** Nuevo modificador si la habilidad acaba de mejorar. */
    mejora: number | null;
  };
}

const clonar = (f: FichaD20): FichaD20 => structuredClone(f);

function crearFicha(entrada: unknown): FichaD20 {
  const e = esquemaCreacion.parse(entrada);
  const arq = ARQUETIPOS.find((a) => a.id === e.arquetipo);
  if (!arq) throw new ErrorTirada(`Arquetipo desconocido: ${e.arquetipo}`);
  const habilidades: FichaD20["habilidades"] = {};
  for (const h of HABILIDADES) habilidades[h.id] = { mod: arq.mods[h.id] ?? 0, usos: 0 };
  const vidaMax = 20 + 2 * (arq.mods.aguante ?? 0);
  const inventario = [
    ...arq.inventario.map((o) => ({ ...o, equipado: o.tipo === "arma" || o.tipo === "armadura" })),
    ...e.inventario.map((nombre) => ({ nombre, tipo: "objeto" as const, detalle: "", equipado: false })),
  ];
  // Solo un arma equipada al empezar.
  let armaVista = false;
  for (const o of inventario) {
    if (o.tipo === "arma") {
      o.equipado = !armaVista;
      armaVista = true;
    }
  }
  return esquemaFicha.parse({
    arquetipo: arq.id,
    nivel: 1,
    xp: 0,
    vida: vidaMax,
    vidaMax,
    monedas: arq.monedas,
    habilidades,
    inventario,
    misiones: [],
    condiciones: [],
  });
}

const entradaTirada = z.object({
  habilidad: z.enum(IDS_HABILIDAD),
  dificultad: z.enum(IDS_DIFICULTAD),
  bonificacion: z.number().int().min(-3).max(3),
  motivo: z.string().max(300),
  pnj: z.string().max(80).nullable().default(null),
});

function grado(d20: number, total: number, cd: number): GradoD20 {
  if (d20 === 20) return "critico";
  if (d20 === 1) return "pifia";
  if (total >= cd) return "exito";
  if (total >= cd - 3) return "parcial";
  return "fallo";
}

const SIGNIFICADO: Record<GradoD20, string> = {
  critico: "Lo consigue de forma brillante y obtiene algo extra.",
  exito: "Lo consigue.",
  parcial: "Lo consigue a medias o con un coste: una complicación, un daño leve, un precio o una elección difícil.",
  fallo: "No lo consigue y la situación empeora. La historia avanza igualmente.",
  pifia: "Fracasa estrepitosamente: algo sale muy mal (daño, pérdida, enemigo alertado).",
};

function resolverHerramienta(entrada: unknown, fichaOriginal: FichaD20, rng: Rng, contexto: ContextoTirada = {}): { ficha: FichaD20; resultado: ResultadoD20 } {
  const p = entradaTirada.safeParse(entrada);
  if (!p.success) throw new ErrorTirada(`Tirada no válida: ${p.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`);
  const { habilidad, dificultad, bonificacion, motivo } = p.data;
  const otro = p.data.pnj && HABILIDADES_CON_CONFIANZA.includes(habilidad) ? (contexto.confianza?.(p.data.pnj) ?? null) : null;
  const confianza = otro ? bonoConfianza(otro.confianza) : 0;
  const ficha = clonar(fichaOriginal);
  const hab = ficha.habilidades[habilidad] ?? { mod: 0, usos: 0 };
  ficha.habilidades[habilidad] = hab;
  const d20 = rng.dado(20);
  const modificador = hab.mod;
  const total = d20 + modificador + bonificacion + confianza;
  const def = DIFICULTADES[dificultad as Dificultad];
  const g = grado(d20, total, def.cd);

  // Aprender con el uso.
  const textos: string[] = [SIGNIFICADO[g]];
  let mejora: number | null = null;
  hab.usos += 1;
  if (hab.usos >= umbralMejora(hab.mod) && hab.mod < MOD_MAX) {
    hab.mod += 1;
    hab.usos = 0;
    mejora = hab.mod;
    textos.push(`${NOMBRE_HABILIDAD[habilidad]} mejora a ${hab.mod >= 0 ? "+" : ""}${hab.mod}.`);
  }

  const signo = (n: number) => (n >= 0 ? `+${n}` : `${n}`);
  const resultado: ResultadoD20 = {
    sistema: "d20",
    tipo: "habilidad",
    movimiento: habilidad,
    nombreMovimiento: NOMBRE_HABILIDAD[habilidad] ?? habilidad,
    atributo: null,
    dados: { d20, modificador, bonificacion, confianza, pnj: otro?.nombre ?? null, total, cd: def.cd, dificultad: def.nombre, motivo, mejora },
    grado: g,
    giro: g === "critico" || g === "pifia",
    efectosAplicados: [],
    consecuenciaExigida: null,
    textoParaNarrador: `Tirada de ${NOMBRE_HABILIDAD[habilidad]} (${motivo}): d20 ${d20} ${signo(modificador)}${bonificacion ? ` ${signo(bonificacion)}` : ""}${confianza ? ` ${signo(confianza)} (confianza de ${otro!.nombre})` : ""} = ${total} contra CD ${def.cd} (${def.nombre}) → ${NOMBRE_GRADO_D20[g].toUpperCase()}. ${textos.join(" ")}`,
  };
  return { ficha, resultado };
}

// ---------- Herramientas de estado ----------

const eVida = z.object({ cantidad: z.number().int().min(-30).max(30), motivo: z.string().max(200) });
const eXp = z.object({ cantidad: z.number().int().min(1).max(200), motivo: z.string().max(200) });
const eMonedas = z.object({ cantidad: z.number().int().min(-1000).max(1000), motivo: z.string().max(200) });
const eObjeto = z.object({
  accion: z.enum(["anadir", "quitar", "equipar", "desequipar"]),
  nombre: z.string().min(1).max(80),
  tipo: z.enum(TIPOS_OBJETO),
  detalle: z.string().max(120),
});
const eMision = z.object({
  accion: z.enum(["crear", "actualizar", "completar", "fallar"]),
  titulo: z.string().min(1).max(120),
  descripcion: z.string().max(800).nullable(),
  objetivo: z.string().max(300).nullable(),
  nota: z.string().max(300).nullable(),
  xp: z.number().int().min(0).max(200).nullable(),
});
const eCondicion = z.object({ accion: z.enum(["anadir", "quitar"]), condicion: z.string().min(1).max(60) });

const igual = (a: string, b: string) => a.trim().toLocaleLowerCase("es") === b.trim().toLocaleLowerCase("es");

function ganarXp(f: FichaD20, cantidad: number): string {
  f.xp += cantidad;
  const subidas: number[] = [];
  while (f.xp >= xpParaSubir(f.nivel)) {
    f.xp -= xpParaSubir(f.nivel);
    f.nivel += 1;
    f.vidaMax += 4;
    f.vida = Math.min(f.vidaMax, f.vida + 4);
    subidas.push(f.nivel);
  }
  return subidas.length ? ` ¡Sube a nivel ${f.nivel}! Vida máxima ${f.vidaMax}.` : "";
}

function aplicarHerramienta(nombre: string, entrada: unknown, original: FichaD20): ResultadoCambio<FichaD20> | null {
  const f = clonar(original);
  const mal = (e: z.ZodError) => ({ ficha: original, ok: false, mensaje: `Datos no válidos: ${e.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}` });
  switch (nombre) {
    case "cambiar_vida": {
      const e = eVida.safeParse(entrada);
      if (!e.success) return mal(e.error);
      const antes = f.vida;
      f.vida = Math.max(0, Math.min(f.vidaMax, f.vida + e.data.cantidad));
      let extra = "";
      if (f.vida === 0 && !f.condiciones.includes("inconsciente")) {
        f.condiciones.push("inconsciente");
        extra = " Cae inconsciente: narra que queda a merced de la situación.";
      }
      if (f.vida > 0) f.condiciones = f.condiciones.filter((c) => c !== "inconsciente");
      return { ficha: f, ok: true, mensaje: `Vida ${antes} → ${f.vida}/${f.vidaMax} (${e.data.motivo}).${extra}` };
    }
    case "ganar_experiencia": {
      const e = eXp.safeParse(entrada);
      if (!e.success) return mal(e.error);
      const sube = ganarXp(f, e.data.cantidad);
      return { ficha: f, ok: true, mensaje: `+${e.data.cantidad} de experiencia (${e.data.motivo}).${sube}` };
    }
    case "cambiar_monedas": {
      const e = eMonedas.safeParse(entrada);
      if (!e.success) return mal(e.error);
      if (f.monedas + e.data.cantidad < 0) return { ficha: original, ok: false, mensaje: `No tiene suficientes monedas (tiene ${f.monedas}).` };
      f.monedas += e.data.cantidad;
      return { ficha: f, ok: true, mensaje: `Monedas ${e.data.cantidad >= 0 ? "+" : ""}${e.data.cantidad} → ${f.monedas} (${e.data.motivo}).` };
    }
    case "gestionar_objeto": {
      const e = eObjeto.safeParse(entrada);
      if (!e.success) return mal(e.error);
      const d = e.data;
      const idx = f.inventario.findIndex((o) => igual(o.nombre, d.nombre));
      if (d.accion === "anadir") {
        f.inventario.push({ nombre: d.nombre, tipo: d.tipo, detalle: d.detalle, equipado: false });
        return { ficha: f, ok: true, mensaje: `Obtiene: ${d.nombre}.` };
      }
      if (idx < 0) return { ficha: original, ok: false, mensaje: `No lleva «${d.nombre}». Inventario: ${f.inventario.map((o) => o.nombre).join(", ") || "vacío"}.` };
      const obj = f.inventario[idx]!;
      if (d.accion === "quitar") {
        f.inventario.splice(idx, 1);
        return { ficha: f, ok: true, mensaje: `Pierde o gasta: ${obj.nombre}.` };
      }
      if (d.accion === "equipar") {
        // Un arma y una armadura equipadas a la vez.
        if (obj.tipo === "arma" || obj.tipo === "armadura") for (const o of f.inventario) if (o.tipo === obj.tipo) o.equipado = false;
        obj.equipado = true;
        return { ficha: f, ok: true, mensaje: `Equipa: ${obj.nombre}.` };
      }
      obj.equipado = false;
      return { ficha: f, ok: true, mensaje: `Guarda: ${obj.nombre}.` };
    }
    case "gestionar_mision": {
      const e = eMision.safeParse(entrada);
      if (!e.success) return mal(e.error);
      const d = e.data;
      let m = f.misiones.find((x) => igual(x.titulo, d.titulo));
      if (d.accion === "crear" || !m) {
        if (d.accion !== "crear" && !m) {
          return { ficha: original, ok: false, mensaje: `No hay misión «${d.titulo}». Misiones: ${f.misiones.map((x) => x.titulo).join(", ") || "ninguna"}.` };
        }
        if (m) return { ficha: original, ok: false, mensaje: `Ya existe la misión «${d.titulo}»; usa actualizar.` };
        m = {
          id: `m${f.misiones.length + 1}`,
          titulo: d.titulo,
          descripcion: d.descripcion ?? "",
          objetivo: d.objetivo ?? "",
          estado: "activa",
          notas: d.nota ? [d.nota] : [],
          xp: d.xp ?? 20,
        };
        f.misiones.push(m);
        return { ficha: f, ok: true, mensaje: `Nueva misión: ${m.titulo}.` };
      }
      if (d.descripcion) m.descripcion = d.descripcion;
      if (d.objetivo) m.objetivo = d.objetivo;
      if (d.nota) m.notas.push(d.nota);
      if (d.xp !== null) m.xp = d.xp;
      if (d.accion === "completar" && m.estado === "activa") {
        m.estado = "completada";
        const sube = ganarXp(f, m.xp);
        return { ficha: f, ok: true, mensaje: `Misión completada: ${m.titulo}. +${m.xp} de experiencia.${sube}` };
      }
      if (d.accion === "fallar") m.estado = "fallida";
      return { ficha: f, ok: true, mensaje: `Misión «${m.titulo}»: ${m.estado}.` };
    }
    case "gestionar_condicion": {
      const e = eCondicion.safeParse(entrada);
      if (!e.success) return mal(e.error);
      if (e.data.accion === "anadir") {
        if (!f.condiciones.some((c) => igual(c, e.data.condicion))) f.condiciones.push(e.data.condicion);
      } else f.condiciones = f.condiciones.filter((c) => !igual(c, e.data.condicion));
      return { ficha: f, ok: true, mensaje: `Condiciones: ${f.condiciones.join(", ") || "ninguna"}.` };
    }
    default:
      return null;
  }
}

const str = { type: "string" };
const strNull = { anyOf: [{ type: "string" }, { type: "null" }] };
const intNull = { anyOf: [{ type: "integer" }, { type: "null" }] };

function objeto(props: Record<string, unknown>): Record<string, unknown> {
  return { type: "object", properties: props, required: Object.keys(props), additionalProperties: false };
}

function herramientas(): DefHerramienta[] {
  return [
    {
      name: "tirar_habilidad",
      description:
        "Pide una tirada de habilidad: d20 + modificador del personaje contra la dificultad. Úsala ANTES de narrar el desenlace de cualquier acción con riesgo, oposición o resultado incierto. El motor tira y te devuelve el resultado, que es definitivo. Ejemplo: forzar una cerradura oxidada → {habilidad: 'cerraduras', dificultad: 'normal', bonificacion: 0, motivo: 'forzar la cerradura del almacén'}. bonificacion entre -3 y 3 solo por circunstancias claras (buena herramienta, ventaja preparada, herida). pnj: nombre de la persona a la que intenta convencer, engañar, intimidar o calar; null si no va dirigida a nadie. Su confianza ya suma o resta sola: no la incluyas en bonificacion.",
      input_schema: objeto({
        habilidad: { type: "string", enum: IDS_HABILIDAD },
        dificultad: { type: "string", enum: IDS_DIFICULTAD },
        bonificacion: { type: "integer", enum: [-3, -2, -1, 0, 1, 2, 3] },
        motivo: str,
        pnj: strNull,
      }),
    },
    {
      name: "cambiar_vida",
      description: "Daño (negativo) o curación (positivo) al personaje jugador. Daño orientativo: golpe leve -2, arma -4 a -6, golpe brutal -8 o más.",
      input_schema: objeto({ cantidad: { type: "integer" }, motivo: str }),
    },
    {
      name: "ganar_experiencia",
      description: "Da experiencia por logros importantes fuera de misiones (superar un peligro serio, un descubrimiento clave). Normalmente 5-15.",
      input_schema: objeto({ cantidad: { type: "integer" }, motivo: str }),
    },
    {
      name: "cambiar_monedas",
      description: "Gana (positivo) o gasta (negativo) monedas (coronas).",
      input_schema: objeto({ cantidad: { type: "integer" }, motivo: str }),
    },
    {
      name: "gestionar_objeto",
      description: "Añade, quita, equipa o guarda un objeto del inventario del personaje.",
      input_schema: objeto({
        accion: { type: "string", enum: ["anadir", "quitar", "equipar", "desequipar"] },
        nombre: str,
        tipo: { type: "string", enum: [...TIPOS_OBJETO] },
        detalle: { type: "string", description: "Una frase corta: para qué sirve o cómo es." },
      }),
    },
    {
      name: "gestionar_mision",
      description:
        "Crea o actualiza una misión del diario del personaje. Crea una en cuanto acepte un encargo o se comprometa con un objetivo. Usa null en los campos que no cambian. Al completarla gana su xp (por defecto 20; 10-50 según dificultad).",
      input_schema: objeto({
        accion: { type: "string", enum: ["crear", "actualizar", "completar", "fallar"] },
        titulo: str,
        descripcion: strNull,
        objetivo: strNull,
        nota: { ...strNull, description: "Pista o hecho nuevo relacionado con la misión." },
        xp: intNull,
      }),
    },
    {
      name: "gestionar_condicion",
      description: "Añade o quita una condición temporal del personaje (envenenado, agotado, asustado…).",
      input_schema: objeto({ accion: { type: "string", enum: ["anadir", "quitar"] }, condicion: str }),
    },
  ];
}

function textoReglasParaPrompt(): string {
  const habs = HABILIDADES.map((h) => `${h.id} (${h.nombre})`).join(", ");
  const difs = IDS_DIFICULTAD.map((d) => `${d} = CD ${DIFICULTADES[d].cd}`).join(", ");
  return [
    "Sistema d20: el personaje tira d20 + modificador de habilidad (+ bonificación) contra una CD.",
    `Habilidades: ${habs}.`,
    `Dificultades: ${difs}. Elige la CD según la ficción, no según lo que le convenga al personaje.`,
    "Resultados: 20 natural = crítico; 1 natural = pifia; total ≥ CD = éxito; hasta 3 por debajo = éxito parcial (con coste); menos = fallo.",
    "En Persuasión y Engaño, la confianza del PNJ suma o resta sola (de -3 si es enemigo a +3 si es leal).",
    "Las habilidades mejoran con el uso (lo gestiona el motor). La vida llega a 0 → inconsciente.",
    "Usa las herramientas para vida, experiencia, monedas, objetos, misiones y condiciones.",
  ].join("\n");
}

function signo(n: number): string {
  return n >= 0 ? `+${n}` : `${n}`;
}

function fichaParaPrompt(f: FichaD20): string {
  const habs = HABILIDADES.map((h) => `${h.nombre} ${signo(f.habilidades[h.id]?.mod ?? 0)}`).join(", ");
  const inv = f.inventario.map((o) => `${o.nombre}${o.equipado ? " (equipado)" : ""}`).join(", ") || "nada";
  const mis = f.misiones.filter((m) => m.estado === "activa").map((m) => `«${m.titulo}»: ${m.objetivo}`).join(" | ") || "ninguna";
  const arq = ARQUETIPOS.find((a) => a.id === f.arquetipo)?.nombre ?? f.arquetipo;
  return [
    `${arq}, nivel ${f.nivel} (${f.xp}/${xpParaSubir(f.nivel)} xp). Vida ${f.vida}/${f.vidaMax}. Monedas ${f.monedas}.`,
    `Condiciones: ${f.condiciones.join(", ") || "ninguna"}.`,
    `Habilidades: ${habs}.`,
    `Inventario: ${inv}.`,
    `Misiones activas: ${mis}.`,
  ].join("\n");
}

export const d20: SistemaReglas<FichaD20> = {
  id: "d20",
  nombre: "d20 con habilidades",
  validarFicha: (d) => esquemaFicha.parse(d),
  crearFicha,
  movimientos: HABILIDADES.map((h) => ({ id: h.id, nombre: h.nombre, tipo: "accion" as const, atributos: [], cuando: h.grupo })),
  herramientaTirada: "tirar_habilidad",
  resolverHerramienta,
  respetarAnuncio(entrada, a) {
    if (!IDS_HABILIDAD.includes(a.habilidad)) return entrada;
    const e = (entrada ?? {}) as Record<string, unknown>;
    // Lo que se prometió en el botón es lo que se tira: sin bonificaciones de última hora.
    return {
      ...e,
      habilidad: a.habilidad,
      dificultad: a.dificultad && a.dificultad in DIFICULTADES ? a.dificultad : e.dificultad,
      bonificacion: 0,
      pnj: a.pnj,
    };
  },
  aplicarHerramienta,
  herramientas,
  textoReglasParaPrompt,
  fichaParaPrompt,
};
