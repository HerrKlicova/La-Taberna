import { z } from "zod";
import type {
  CambioRecurso,
  ConsecuenciaExigida,
  DefHerramienta,
  GradoResultado,
  PeticionMovimiento,
  RecursoIronsworn,
  ResultadoCambio,
  ResultadoMecanico,
  Rng,
  SistemaReglas,
} from "../tipos.js";
import {
  ATRIBUTOS,
  esquemaCreacion,
  esquemaFicha,
  LIMITES,
  NOMBRE_ATRIBUTO,
  NOMBRE_RANGO,
  puntuacionProgreso,
  RANGOS,
  repartoValido,
  TICKS_POR_MARCA,
  TIPOS_PISTA,
  type Atributo,
  type FichaIronsworn,
  type Pista,
  type Rango,
} from "./ficha.js";
import { buscarMovimiento, MOVIMIENTOS } from "./movimientos.js";

export type { FichaIronsworn } from "./ficha.js";

const EXPERIENCIA_POR_RANGO: Record<Rango, number> = {
  problematico: 1,
  peligroso: 2,
  formidable: 3,
  extremo: 4,
  epico: 5,
};

function clonar<T>(x: T): T {
  return structuredClone(x);
}

/** Aplica un cambio de recurso respetando los límites. Devuelve la cantidad realmente aplicada. */
export function cambiarRecurso(ficha: FichaIronsworn, recurso: RecursoIronsworn, cantidad: number): number {
  if (recurso === "impulso") {
    const antes = ficha.impulso;
    ficha.impulso = Math.max(-6, Math.min(ficha.impulsoMax, ficha.impulso + cantidad));
    return ficha.impulso - antes;
  }
  const [min, max] = LIMITES[recurso];
  const antes = ficha[recurso];
  ficha[recurso] = Math.max(min, Math.min(max, ficha[recurso] + cantidad));
  const aplicado = ficha[recurso] - antes;
  if (recurso === "salud" && ficha.salud === 0 && !ficha.condiciones.includes("herido de gravedad")) {
    ficha.condiciones.push("herido de gravedad");
  }
  if (recurso === "salud" && ficha.salud > 0) {
    ficha.condiciones = ficha.condiciones.filter((c) => c !== "herido de gravedad");
  }
  if (recurso === "espiritu" && ficha.espiritu === 0 && !ficha.condiciones.includes("desesperado")) {
    ficha.condiciones.push("desesperado");
  }
  if (recurso === "espiritu" && ficha.espiritu > 0) {
    ficha.condiciones = ficha.condiciones.filter((c) => c !== "desesperado");
  }
  return aplicado;
}

function marcarProgreso(pista: Pista, marcas: number): void {
  pista.ticks = Math.min(40, pista.ticks + TICKS_POR_MARCA[pista.rango] * marcas);
}

function grado(puntuacion: number, d1: number, d2: number): GradoResultado {
  const supera = (puntuacion > d1 ? 1 : 0) + (puntuacion > d2 ? 1 : 0);
  return supera === 2 ? "exito_fuerte" : supera === 1 ? "exito_debil" : "fallo";
}

const NOMBRE_GRADO: Record<GradoResultado, string> = {
  exito_fuerte: "éxito fuerte",
  exito_debil: "éxito débil",
  fallo: "fallo",
};

export class ErrorMovimiento extends Error {}

function resolver(
  peticion: PeticionMovimiento,
  fichaOriginal: FichaIronsworn,
  rng: Rng,
): { ficha: FichaIronsworn; resultado: ResultadoIronsworn } {
  const def = buscarMovimiento(peticion.movimiento);
  if (!def) throw new ErrorMovimiento(`Movimiento desconocido: ${peticion.movimiento}`);
  const ficha = clonar(fichaOriginal);

  let pista: Pista | undefined;
  if (def.pista) {
    pista = peticion.pistaId
      ? ficha.pistas.find((p) => p.id === peticion.pistaId && !p.terminada)
      : ficha.pistas.find((p) => p.tipo === def.pista && !p.terminada);
    if (!pista && def.tipo === "progreso") {
      throw new ErrorMovimiento(`"${def.nombre}" necesita una pista de ${def.pista} abierta. Créala antes con crear_pista.`);
    }
    if (pista && pista.tipo !== def.pista) {
      throw new ErrorMovimiento(`La pista "${pista.titulo}" es de tipo ${pista.tipo}, no ${def.pista}.`);
    }
  }

  let atributo: Atributo | null = null;
  let puntuacion: number;
  let accion: number | undefined;
  let impulsoCancela = false;

  if (def.tipo === "accion") {
    const pedido = peticion.atributo as Atributo | null;
    if (!pedido || !def.atributos.includes(pedido)) {
      throw new ErrorMovimiento(
        `"${def.nombre}" requiere uno de estos atributos: ${def.atributos.map((a) => NOMBRE_ATRIBUTO[a as Atributo]).join(", ")}.`,
      );
    }
    atributo = pedido;
    accion = rng.dado(6);
    const bonif = Math.max(0, Math.min(3, Math.trunc(peticion.bonificacion)));
    // Impulso negativo: si coincide con el dado de acción, lo anula.
    let dadoEfectivo = accion;
    if (ficha.impulso < 0 && Math.abs(ficha.impulso) === accion) {
      dadoEfectivo = 0;
      impulsoCancela = true;
    }
    puntuacion = Math.min(10, dadoEfectivo + ficha.atributos[atributo] + bonif);
  } else {
    puntuacion = puntuacionProgreso(pista!);
  }

  const d1 = rng.dado(10);
  const d2 = rng.dado(10);
  const g = grado(puntuacion, d1, d2);
  const giro = d1 === d2;
  const rama = g === "exito_fuerte" ? def.fuerte : g === "exito_debil" ? def.debil : def.fallo;

  const efectosAplicados: CambioRecurso[] = [];
  for (const e of rama.efectos ?? []) {
    const aplicado = cambiarRecurso(ficha, e.recurso, e.cantidad);
    efectosAplicados.push({ recurso: e.recurso, cantidad: aplicado, motivo: def.nombre });
  }
  const textos: string[] = [rama.texto];
  const marcas = rama.marcas;
  if (marcas && pista) {
    marcarProgreso(pista, marcas);
    textos.push(`Progreso en "${pista.titulo}": ${puntuacionProgreso(pista)}/10.`);
  } else if (marcas && !pista) {
    textos.push(`(No hay pista de ${def.pista} abierta: no se marca progreso. Puedes crearla con crear_pista.)`);
  }

  // Movimientos de progreso: cerrar la pista si hay éxito.
  if (def.tipo === "progreso" && pista && g !== "fallo") {
    pista.terminada = true;
    if (pista.tipo === "voto") {
      const rangoIdx = RANGOS.indexOf(pista.rango);
      const xp = g === "exito_fuerte" ? EXPERIENCIA_POR_RANGO[pista.rango] : rangoIdx > 0 ? EXPERIENCIA_POR_RANGO[RANGOS[rangoIdx - 1]!] : 0;
      ficha.experiencia += xp;
      if (xp > 0) textos.push(`Gana ${xp} de experiencia.`);
    }
    if (pista.tipo === "combate") {
      // Tras el combate el impulso no cambia; se cierra la pista.
    }
  }

  let consecuenciaExigida: ConsecuenciaExigida | null = null;
  if (rama.coste) {
    consecuenciaExigida = {
      opciones: rama.coste.opciones,
      cantidad: rama.coste.cantidad,
      porDefecto: { recurso: rama.coste.opciones.includes("impulso") ? "impulso" : rama.coste.opciones[0]!, cantidad: rama.coste.cantidad },
    };
    textos.push(
      `CONSECUENCIA OBLIGATORIA: aplica con aplicar_cambio una pérdida total de ${rama.coste.cantidad} en ${rama.coste.opciones.join(" / ")}, la que mejor encaje con la ficción, y nárrala.`,
    );
  }
  if (giro) textos.push("GIRO: los dados de desafío son dobles. Introduce algo inesperado (bueno o malo) ligado a la escena.");
  if (impulsoCancela) textos.push("(El impulso negativo ha anulado el dado de acción.)");

  const resultado: ResultadoIronsworn = {
    sistema: "ironsworn",
    tipo: def.tipo,
    movimiento: def.id,
    nombreMovimiento: def.nombre,
    atributo,
    dados: { accion, puntuacion, desafio: [d1, d2], impulsoCancela },
    grado: g,
    giro,
    efectosAplicados,
    consecuenciaExigida,
    textoParaNarrador: `${def.nombre}${atributo ? ` + ${NOMBRE_ATRIBUTO[atributo]}` : ""}: ${puntuacion} contra ${d1} y ${d2} → ${NOMBRE_GRADO[g]}${giro ? " con giro" : ""}. ${textos.join(" ")}`,
  };
  return { ficha, resultado };
}

// ---------- Herramientas que el narrador puede usar ----------

const entradaAplicarCambio = z.object({
  recurso: z.enum(["salud", "espiritu", "suministros", "impulso"]),
  cantidad: z.number().int().min(-5).max(5),
  motivo: z.string(),
});
const entradaCrearPista = z.object({
  tipo: z.enum(TIPOS_PISTA),
  titulo: z.string().min(1).max(120),
  rango: z.enum(RANGOS),
});
const entradaMarcarProgreso = z.object({
  pista_id: z.string(),
  marcas: z.number().int().min(1).max(3),
});
const entradaObjeto = z.object({
  accion: z.enum(["anadir", "quitar"]),
  objeto: z.string().min(1).max(80),
});

function nuevoIdPista(ficha: FichaIronsworn): string {
  let n = ficha.pistas.length + 1;
  while (ficha.pistas.some((p) => p.id === `p${n}`)) n++;
  return `p${n}`;
}

function aplicarHerramienta(nombre: string, entrada: unknown, fichaOriginal: FichaIronsworn): ResultadoCambio<FichaIronsworn> | null {
  const ficha = clonar(fichaOriginal);
  switch (nombre) {
    case "aplicar_cambio": {
      const e = entradaAplicarCambio.safeParse(entrada);
      if (!e.success) return { ficha: fichaOriginal, ok: false, mensaje: `Entrada no válida: ${e.error.message}` };
      const aplicado = cambiarRecurso(ficha, e.data.recurso, e.data.cantidad);
      return { ficha, ok: true, mensaje: `${e.data.recurso} ${aplicado >= 0 ? "+" : ""}${aplicado} (${e.data.motivo}).` };
    }
    case "crear_pista": {
      const e = entradaCrearPista.safeParse(entrada);
      if (!e.success) return { ficha: fichaOriginal, ok: false, mensaje: `Entrada no válida: ${e.error.message}` };
      const id = nuevoIdPista(ficha);
      ficha.pistas.push({ id, tipo: e.data.tipo, titulo: e.data.titulo, rango: e.data.rango, ticks: 0, terminada: false });
      return { ficha, ok: true, mensaje: `Pista creada: ${id} «${e.data.titulo}» (${e.data.tipo}, ${NOMBRE_RANGO[e.data.rango]}).` };
    }
    case "marcar_progreso": {
      const e = entradaMarcarProgreso.safeParse(entrada);
      if (!e.success) return { ficha: fichaOriginal, ok: false, mensaje: `Entrada no válida: ${e.error.message}` };
      const pista = ficha.pistas.find((p) => p.id === e.data.pista_id && !p.terminada);
      if (!pista) return { ficha: fichaOriginal, ok: false, mensaje: `No hay una pista abierta con id ${e.data.pista_id}.` };
      marcarProgreso(pista, e.data.marcas);
      return { ficha, ok: true, mensaje: `Progreso en «${pista.titulo}»: ${puntuacionProgreso(pista)}/10.` };
    }
    case "gestionar_objeto": {
      const e = entradaObjeto.safeParse(entrada);
      if (!e.success) return { ficha: fichaOriginal, ok: false, mensaje: `Entrada no válida: ${e.error.message}` };
      if (e.data.accion === "anadir") {
        ficha.inventario.push(e.data.objeto);
        return { ficha, ok: true, mensaje: `Añadido al inventario: ${e.data.objeto}.` };
      }
      const norm = (s: string) => s.toLocaleLowerCase("es").trim();
      const idx = ficha.inventario.findIndex((o) => norm(o) === norm(e.data.objeto));
      const idxParcial = idx >= 0 ? idx : ficha.inventario.findIndex((o) => norm(o).includes(norm(e.data.objeto)));
      if (idxParcial < 0) return { ficha: fichaOriginal, ok: false, mensaje: `El personaje no tiene «${e.data.objeto}». Inventario: ${ficha.inventario.join(", ") || "vacío"}.` };
      const [quitado] = ficha.inventario.splice(idxParcial, 1);
      return { ficha, ok: true, mensaje: `Quitado del inventario: ${quitado}.` };
    }
    default:
      return null;
  }
}

function herramientas(): DefHerramienta[] {
  const ids = MOVIMIENTOS.map((m) => m.id);
  return [
    {
      name: "hacer_movimiento",
      description:
        "Pide al motor del juego que resuelva un movimiento con dados. Úsala ANTES de narrar el desenlace de cualquier acción arriesgada o incierta. El motor tira los dados y te devuelve el resultado, que es definitivo. Ejemplo: el personaje intenta cruzar un puente podrido corriendo → {movimiento: 'enfrentar_peligro', atributo: 'agilidad', pista_id: null, bonificacion: 0}. Para movimientos de progreso (cumplir_voto, terminar_combate, llegar_a_destino) atributo es null y pista_id es la pista. Como mucho un movimiento por turno, salvo reacción a un fallo.",
      input_schema: {
        type: "object",
        properties: {
          movimiento: { type: "string", enum: ids },
          atributo: { anyOf: [{ type: "string", enum: [...ATRIBUTOS] }, { type: "null" }] },
          pista_id: { type: ["string", "null"], description: "Id de la pista (p1, p2…) si el movimiento usa una." },
          bonificacion: { type: "integer", enum: [0, 1, 2], description: "+1 o +2 solo si la ficción lo justifica claramente (ventaja preparada, herramienta adecuada)." },
          motivo: { type: "string", description: "Qué intenta el personaje, en una frase." },
        },
        required: ["movimiento", "atributo", "pista_id", "bonificacion", "motivo"],
        additionalProperties: false,
      },
    },
    {
      name: "aplicar_cambio",
      description:
        "Cambia un recurso del personaje: salud (heridas), espiritu (ánimo, miedo), suministros (comida, equipo consumible) o impulso. Úsala para aplicar consecuencias (cantidad negativa) o recompensas narrativas. Ejemplo: un golpe de garra → {recurso: 'salud', cantidad: -1, motivo: 'zarpazo del lobo'}.",
      input_schema: {
        type: "object",
        properties: {
          recurso: { type: "string", enum: ["salud", "espiritu", "suministros", "impulso"] },
          cantidad: { type: "integer", enum: [-3, -2, -1, 1, 2, 3] },
          motivo: { type: "string" },
        },
        required: ["recurso", "cantidad", "motivo"],
        additionalProperties: false,
      },
    },
    {
      name: "crear_pista",
      description:
        "Crea una pista de progreso: un voto (misión jurada), un combate contra un enemigo o un viaje peligroso. El rango marca la dificultad: problematico (rápido), peligroso, formidable, extremo, epico (una campaña entera).",
      input_schema: {
        type: "object",
        properties: {
          tipo: { type: "string", enum: [...TIPOS_PISTA] },
          titulo: { type: "string" },
          rango: { type: "string", enum: [...RANGOS] },
        },
        required: ["tipo", "titulo", "rango"],
        additionalProperties: false,
      },
    },
    {
      name: "marcar_progreso",
      description: "Marca progreso en una pista cuando el personaje avanza claramente hacia su objetivo (un hito del voto, un enemigo herido fuera de tirada).",
      input_schema: {
        type: "object",
        properties: {
          pista_id: { type: "string" },
          marcas: { type: "integer", enum: [1, 2, 3] },
        },
        required: ["pista_id", "marcas"],
        additionalProperties: false,
      },
    },
    {
      name: "gestionar_objeto",
      description: "Añade o quita un objeto del inventario del personaje. Todo objeto que gane, pierda, gaste o entregue debe pasar por aquí.",
      input_schema: {
        type: "object",
        properties: {
          accion: { type: "string", enum: ["anadir", "quitar"] },
          objeto: { type: "string" },
        },
        required: ["accion", "objeto"],
        additionalProperties: false,
      },
    },
  ];
}

function textoReglasParaPrompt(): string {
  const lineas = MOVIMIENTOS.map(
    (m) =>
      `- ${m.id} (${m.nombre})${m.atributos.length ? ` [${m.atributos.join(", ")}]` : " [progreso]"}: ${m.cuando}`,
  );
  return [
    "Sistema: Ironsworn (versión reducida). Tirada de acción: 1d6 + atributo (+ bonificación) contra 2d10.",
    "Supera los dos d10 = éxito fuerte; supera uno = éxito débil; ninguno = fallo. Dobles en los d10 = giro.",
    "Tirada de progreso: la puntuación de la pista (0-10) contra 2d10.",
    "Recursos: salud, espíritu y suministros (0-5), impulso (-6 a +10).",
    "Movimientos disponibles:",
    ...lineas,
  ].join("\n");
}

function fichaParaPrompt(f: FichaIronsworn): string {
  const atr = ATRIBUTOS.map((a) => `${NOMBRE_ATRIBUTO[a]} ${f.atributos[a]}`).join(", ");
  const pistas = f.pistas.filter((p) => !p.terminada);
  return [
    `Atributos: ${atr}.`,
    `Salud ${f.salud}/5 · Espíritu ${f.espiritu}/5 · Suministros ${f.suministros}/5 · Impulso ${f.impulso >= 0 ? "+" : ""}${f.impulso} · Experiencia ${f.experiencia}.`,
    `Condiciones: ${f.condiciones.join(", ") || "ninguna"}.`,
    `Inventario: ${f.inventario.join(", ") || "vacío"}.`,
    `Pistas abiertas: ${pistas.length ? pistas.map((p) => `${p.id} «${p.titulo}» (${p.tipo}, ${NOMBRE_RANGO[p.rango]}, ${puntuacionProgreso(p)}/10)`).join("; ") : "ninguna"}.`,
  ].join("\n");
}

function crearFicha(entrada: unknown): FichaIronsworn {
  const e = esquemaCreacion.parse(entrada);
  if (!repartoValido(e.atributos)) throw new ErrorMovimiento("Los atributos deben repartirse como 3, 2, 2, 1 y 1.");
  return esquemaFicha.parse({
    atributos: e.atributos,
    salud: 5,
    espiritu: 5,
    suministros: 5,
    impulso: 2,
    impulsoMax: 10,
    impulsoReinicio: 2,
    experiencia: 0,
    pistas: [{ id: "p1", tipo: "voto", titulo: e.votoInicial, rango: "extremo", ticks: 0, terminada: false }],
    inventario: e.inventario,
    condiciones: [],
  });
}

export interface ResultadoIronsworn extends ResultadoMecanico {
  dados: { accion?: number; puntuacion: number; desafio: [number, number]; impulsoCancela?: boolean };
  grado: GradoResultado;
}

function resolverHerramienta(entrada: unknown, ficha: FichaIronsworn, rng: Rng) {
  const e = (entrada ?? {}) as { movimiento?: string; atributo?: string | null; pista_id?: string | null; bonificacion?: number };
  return resolver(
    { movimiento: String(e.movimiento ?? ""), atributo: e.atributo ?? null, pistaId: e.pista_id ?? null, bonificacion: Number(e.bonificacion ?? 0) },
    ficha,
    rng,
  );
}

export const ironsworn: SistemaReglas<FichaIronsworn> & { resolver: typeof resolver } = {
  id: "ironsworn",
  nombre: "Ironsworn (reducido)",
  validarFicha: (d) => esquemaFicha.parse(d),
  crearFicha,
  movimientos: MOVIMIENTOS,
  herramientaTirada: "hacer_movimiento",
  resolverHerramienta,
  resolver,
  aplicarHerramienta,
  herramientas,
  textoReglasParaPrompt,
  fichaParaPrompt,
};
