import { z } from "zod";
import { costeUsd } from "../config/precios.js";
import { anadirLore, guardarResumen, listarResumenes, listarTurnos, registrarUso } from "../db/repos.js";
import { clienteLLM, textoDe } from "./claude.js";
import { limpiarNarracion } from "../comun/limpieza.js";
import { inicioVentana, mensajeJugador, hechosDe } from "./contexto.js";

// Memoria jerárquica: los turnos que salen de la ventana literal se resumen en
// bloques de 10 con Haiku; cuando hay más de 3 bloques, los antiguos se funden
// en un resumen de campaña.

const MODELO_MEMORIA = "claude-haiku-5-5";
const BLOQUES_SUELTOS = 3;

const esquemaSalida = z.object({
  resumen: z.string(),
  hechos: z.array(z.object({ titulo: z.string(), contenido: z.string(), palabras_clave: z.array(z.string()), secreto: z.boolean() })),
});

const SCHEMA_BLOQUE = {
  type: "object",
  properties: {
    resumen: { type: "string" },
    hechos: {
      type: "array",
      items: {
        type: "object",
        properties: {
          titulo: { type: "string" },
          contenido: { type: "string" },
          palabras_clave: { type: "array", items: { type: "string" } },
          secreto: { type: "boolean" },
        },
        required: ["titulo", "contenido", "palabras_clave", "secreto"],
        additionalProperties: false,
      },
    },
  },
  required: ["resumen", "hechos"],
  additionalProperties: false,
};

const SCHEMA_CAMPANA = {
  type: "object",
  properties: { resumen: { type: "string" } },
  required: ["resumen"],
  additionalProperties: false,
};

const enCurso = new Map<string, Promise<void>>();

async function llamar(campanaId: string, proposito: string, system: string, usuario: string, schema: Record<string, unknown>): Promise<unknown> {
  const m = await clienteLLM().crear({
    modelo: MODELO_MEMORIA,
    system: [{ type: "text", text: system }],
    messages: [{ role: "user", content: usuario }],
    maxTokens: 2000,
    formatoJson: schema,
  });
  await registrarUso({
    campanaId,
    turno: null,
    proposito,
    modelo: MODELO_MEMORIA,
    input: m.usage.input_tokens,
    cacheWrite: m.usage.cache_creation_input_tokens ?? 0,
    cacheRead: m.usage.cache_read_input_tokens ?? 0,
    output: m.usage.output_tokens,
    costeUsd: costeUsd(MODELO_MEMORIA, m.usage),
  });
  return JSON.parse(textoDe(m));
}

async function resumirBloque(campanaId: string, desde: number, hasta: number): Promise<void> {
  const turnos = await listarTurnos(campanaId, desde, hasta);
  if (turnos.length === 0) return;
  const transcripcion = turnos
    .map((t) => `Turno ${t.numero}\nJugador: ${mensajeJugador(t.accion_jugador, hechosDe(t))}\nHistoria: ${limpiarNarracion(t.narracion)}`)
    .join("\n\n");
  const salida = esquemaSalida.parse(
    await llamar(
      campanaId,
      "resumen",
      "Eres el cronista de una partida de rol. Resume en español los turnos que te pasan en 5-10 frases, en pasado y en tercera persona: hechos, decisiones del personaje, consecuencias, personas implicadas, pistas encontradas y asuntos pendientes. No inventes nada. Extrae además de 0 a 4 hechos duraderos nuevos (lugares, personas, verdades reveladas, promesas o deudas) que merezca la pena recordar, con 1-4 palabras clave cada uno. Marca secreto: true si el personaje jugador no los conoce.",
      transcripcion,
      SCHEMA_BLOQUE,
    ),
  );
  await guardarResumen(campanaId, { nivel: "bloque", desde_turno: desde, hasta_turno: hasta, texto: salida.resumen });
  for (const h of salida.hechos) await anadirLore(campanaId, h);
}

async function compactarCampana(campanaId: string): Promise<void> {
  const res = await listarResumenes(campanaId);
  const camp = res.filter((r) => r.nivel === "campana").sort((a, b) => b.hasta_turno - a.hasta_turno)[0];
  const desde = camp ? camp.hasta_turno + 1 : 1;
  const sueltos = res.filter((r) => r.nivel === "bloque" && r.desde_turno >= desde).sort((a, b) => a.desde_turno - b.desde_turno);
  if (sueltos.length <= BLOQUES_SUELTOS) return;
  const aFundir = sueltos.slice(0, sueltos.length - BLOQUES_SUELTOS);
  const hasta = aFundir[aFundir.length - 1]!.hasta_turno;
  const entrada = [camp ? `Resumen previo:\n${camp.texto}` : "", ...aFundir.map((b) => `Turnos ${b.desde_turno}-${b.hasta_turno}:\n${b.texto}`)]
    .filter(Boolean)
    .join("\n\n");
  const salida = z.object({ resumen: z.string() }).parse(
    await llamar(
      campanaId,
      "resumen_campana",
      "Eres el cronista de una campaña de rol. Funde los resúmenes que recibes en un único resumen de la campaña en español, de 300 palabras como máximo: arco principal, misiones y objetivos, personas importantes y su relación con el personaje, hechos clave y asuntos pendientes. No inventes nada.",
      entrada,
      SCHEMA_CAMPANA,
    ),
  );
  await guardarResumen(campanaId, { nivel: "campana", desde_turno: 1, hasta_turno: hasta, texto: salida.resumen });
}

/** Garantiza que todos los turnos fuera de la ventana estén resumidos. */
export async function asegurarResumenes(campanaId: string, turnosCompletados: number): Promise<void> {
  const previo = enCurso.get(campanaId);
  if (previo) return previo;
  const trabajo = (async () => {
    const inicio = inicioVentana(turnosCompletados);
    const existentes = await listarResumenes(campanaId);
    const camp = existentes.filter((r) => r.nivel === "campana").sort((a, b) => b.hasta_turno - a.hasta_turno)[0];
    for (let desde = 1; desde + 9 < inicio; desde += 10) {
      const hasta = desde + 9;
      if (camp && hasta <= camp.hasta_turno) continue;
      if (existentes.some((r) => r.nivel === "bloque" && r.desde_turno === desde)) continue;
      await resumirBloque(campanaId, desde, hasta);
    }
    await compactarCampana(campanaId);
  })().finally(() => enCurso.delete(campanaId));
  enCurso.set(campanaId, trabajo);
  return trabajo;
}
