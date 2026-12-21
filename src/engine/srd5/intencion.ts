import { z } from "zod";
import { DIFICULTADES, esCar, esDif, esHab, HABILIDADES, IDS_CAR, IDS_DIF, IDS_HAB, type Car, type Hab } from "./datos/base.js";
import { conjuro } from "./datos/conjuros.js";
import { MONSTRUOS } from "./datos/monstruos.js";
import { ataques, conjurosListos, ErrorReglas, tieneRasgo, usosQuedan, type Ficha5e } from "./ficha.js";
import type { Accion, Maniobra, TipoAccion, TipoAdicional } from "./combate.js";
import type { OpcionElegida } from "../tipos.js";

// Qué intenta el personaje en el turno. Llega ya estructurado desde la web
// (botones) o lo deduce un modelo barato de lo que ha escrito el jugador.

const TIPOS_ACCION = ["ataque", "conjuro", "prueba", "esquivar", "esconderse", "huir", "pocion", "aliento", "chispa_danar", "chispa_curar", "expulsar", "preservar_vida", "ayuda_tierra", "nada"] as const satisfies readonly TipoAccion[];
const TIPOS_ADICIONAL = ["conjuro", "segunda_arma", "golpe_marcial", "rafaga", "defensa_paciente", "furia", "tomar_aliento", "imponer_manos", "hechiceria", "forma_salvaje", "esconderse", "punteria", "pocion", "subidon"] as const satisfies readonly TipoAdicional[];

const comun = { ref: z.string().max(60).nullable().default(null), objetivo: z.string().max(80).nullable().default(null), nivel: z.number().int().min(0).max(30).nullable().default(null), cd: z.number().int().min(1).max(30).optional() };
const esquemaManiobra = z.object({
  accion: z.object({ tipo: z.enum(TIPOS_ACCION), ...comun }).nullable().default(null),
  adicional: z.object({ tipo: z.enum(TIPOS_ADICIONAL), ...comun }).nullable().default(null),
  libres: z.array(z.string().max(30)).max(10).default([]),
});
const esquemaPrueba = z.object({
  que: z.string().refine((x) => esHab(x) || esCar(x)),
  cd: z.number().int().min(5).max(30),
  motivo: z.string().max(160).default(""),
  persona: z.string().max(80).nullable().default(null),
  ventaja: z.union([z.literal(-1), z.literal(0), z.literal(1)]).default(0),
  razon: z.string().max(120).default(""),
});

export const esquemaIntencion = z.discriminatedUnion("tipo", [
  z.object({ tipo: z.literal("narrar") }),
  z.object({ tipo: z.literal("prueba"), prueba: esquemaPrueba }),
  z.object({
    tipo: z.literal("maniobra"),
    maniobra: esquemaManiobra,
    enemigos: z.array(z.object({ nombre: z.string().min(1).max(60), perfil: z.string() })).max(8).default([]),
    sorpresa: z.boolean().default(false),
  }),
  z.object({ tipo: z.literal("descanso"), largo: z.boolean() }),
  z.object({ tipo: z.literal("salvacion") }),
  z.object({ tipo: z.literal("muerte") }),
  z.object({ tipo: z.literal("volver_forma") }),
]);
export type Intencion = z.infer<typeof esquemaIntencion>;

export function leerIntencion(datos: unknown): Intencion | null {
  if (!datos) return null;
  const r = esquemaIntencion.safeParse(datos);
  if (!r.success) throw new ErrorReglas("Esa acción no se entiende.");
  // Salvaciones y muerte las decide la ficha, no la web.
  return r.data.tipo === "salvacion" || r.data.tipo === "muerte" ? null : r.data;
}

export function forzada(f: Ficha5e): Intencion | null {
  if (f.muerto) throw new ErrorReglas("La historia de este personaje ha terminado. Puedes deshacer el último turno o empezar otra partida.");
  if (f.muerte && !f.muerte.estable) return { tipo: "muerte" };
  if (f.salvacion) return { tipo: "salvacion" };
  return null;
}

export function intencionDeOpcion(o: OpcionElegida, texto: string, f: Ficha5e): Intencion | null {
  if (!o.habilidad) return f.combate ? null : { tipo: "narrar" };
  const que = o.habilidad;
  if (!esHab(que) && !esCar(que)) return null;
  const cd = DIFICULTADES[esDif(o.dificultad) ? o.dificultad : "media"].cd;
  if (f.combate) return { tipo: "maniobra", maniobra: { accion: { tipo: "prueba", ref: que, objetivo: null, nivel: null, cd }, adicional: null, libres: [] }, enemigos: [], sorpresa: false };
  return { tipo: "prueba", prueba: { que, cd, motivo: texto.slice(0, 160), persona: o.pnj, ventaja: 0, razon: "" } };
}

// ---------- Intérprete ----------

const TIPOS_TEXTO = ["narrar", "prueba", "atacar", "conjuro", "esquivar", "esconderse", "huir", "pocion", "curarse", "descanso_corto", "descanso_largo"] as const;

export function interprete(f: Ficha5e): { esquema: Record<string, unknown>; guia: string } {
  const armas = ataques(f);
  const hechizos = conjurosListos(f).filter((id) => conjuro(id)?.tiempo !== "reaccion");
  const str = { type: "string" };
  const opc = (ids: readonly string[]) => ({ type: "string", enum: ["", ...ids] });
  // El esquema es igual para todos los personajes: así la API lo compila una sola vez.
  return {
    esquema: {
      tipo: { type: "string", enum: [...TIPOS_TEXTO] },
      habilidad: opc([...IDS_HAB, ...IDS_CAR]),
      dificultad: opc(IDS_DIF),
      persona: str,
      ventaja: { type: "string", enum: ["ninguna", "ventaja", "desventaja"] },
      razon_ventaja: str,
      arma: str,
      conjuro: str,
      objetivo: str,
      enemigos: { type: "array", items: { type: "object", properties: { nombre: str, perfil: str }, required: ["nombre", "perfil"], additionalProperties: false } },
      sorpresa: { type: "boolean" },
    },
    guia: [
      "Traduces lo que escribe el jugador de una partida de rol de quinta edición a la acción de reglas que corresponde. No narres.",
      "tipo:",
      "- narrar: hablar, moverse, mirar o hacer algo sin riesgo ni oposición. También preguntar algo que cualquiera contestaría.",
      "- prueba: el resultado es incierto y fallar tendría consecuencias o alguien se opone (convencer, mentir, amenazar, buscar algo oculto, trepar, colarse, forzar, recordar un saber difícil, calar a alguien…).",
      "- atacar: golpear o disparar a alguien. conjuro: lanzar uno de su lista. esquivar, esconderse, huir: solo en combate. pocion: beberse una poción de curación. curarse: usar un rasgo que cura.",
      "- descanso_corto (una hora) y descanso_largo (dormir la noche).",
      "habilidad y dificultad: solo si es una prueba; si no, \"\". Dificultad: muy_facil 5, facil 10, media 15, dificil 20, muy_dificil 25, casi_imposible 30. Lo normal es media; facil si tiene la situación a favor; dificil si hay oposición seria.",
      `Habilidades: ${HABILIDADES.map((h) => `${h.id} (${h.para})`).join("; ")}. Usa fue, des, con, int, sab o car si ninguna encaja.`,
      "persona: a quién va dirigida si es social; \"\" si a nadie. ventaja: solo si la escena la justifica con claridad (buena herramienta, ayuda, preparación, o lo contrario), con la razon_ventaja en pocas palabras.",
      `arma: ${armas.map((a) => `${a.id} = ${a.nombre}`).join(", ")}. "" para la que lleva en la mano.`,
      hechizos.length ? `conjuro: ${hechizos.map((id) => `${id} = ${conjuro(id)!.nombre}`).join(", ")}.` : "No sabe lanzar conjuros.",
      f.combate
        ? `Está en combate. objetivo: el id del enemigo: ${f.combate.enemigos.filter((e) => e.estado === "vivo").map((e) => `${e.id} = ${e.nombre}`).join(", ")}. enemigos: siempre [].`
        : "No está en combate. Si ataca o lanza un conjuro dañino contra alguien, pon en enemigos a todos los que pelearían contra el personaje, con el perfil que mejor encaja, y en objetivo el nombre del primero. sorpresa: true solo si no se lo esperan. En los demás casos, enemigos [].",
      `Perfiles: ${MONSTRUOS.map((m) => `${m.id} (${m.nombre})`).join(", ")}.`,
    ].join("\n"),
  };
}

export function leerInterprete(datos: unknown, f: Ficha5e): Intencion {
  const d = (datos ?? {}) as Record<string, unknown>;
  const s = (k: string) => (typeof d[k] === "string" ? (d[k] as string).trim() : "");
  const enemigos = (Array.isArray(d.enemigos) ? d.enemigos : [])
    .filter((e): e is { nombre: string; perfil: string } => typeof e?.nombre === "string" && e.nombre.trim() !== "" && typeof e?.perfil === "string")
    .slice(0, 6)
    .map((e) => ({ nombre: e.nombre.trim().slice(0, 60), perfil: e.perfil }));
  const accion = (tipo: TipoAccion, extra: Partial<Accion<TipoAccion>> = {}): Accion<TipoAccion> => ({ tipo, ref: null, objetivo: null, nivel: null, ...extra });
  const maniobra = (a: Accion<TipoAccion> | null, b: Accion<TipoAdicional> | null = null, conEnemigos = false): Intencion => ({
    tipo: "maniobra",
    maniobra: { accion: a, adicional: b, libres: [] } as Maniobra as Extract<Intencion, { tipo: "maniobra" }>["maniobra"],
    enemigos: conEnemigos && !f.combate ? enemigos : [],
    sorpresa: d.sorpresa === true,
  });
  const nada = (): Intencion => (f.combate ? maniobra(accion("nada")) : { tipo: "narrar" });
  const objetivo = f.combate?.enemigos.some((e) => e.id === s("objetivo")) ? s("objetivo") : s("objetivo") || null;

  switch (s("tipo")) {
    case "prueba": {
      const que = s("habilidad");
      if (!esHab(que) && !esCar(que)) return nada();
      const dif = s("dificultad");
      const cd = DIFICULTADES[esDif(dif) ? dif : "media"].cd;
      if (f.combate) return maniobra(accion("prueba", { ref: que, cd }));
      const ventaja = s("ventaja") === "ventaja" ? 1 : s("ventaja") === "desventaja" ? -1 : 0;
      return { tipo: "prueba", prueba: { que: que as Hab | Car, cd, motivo: "", persona: s("persona") || null, ventaja, razon: s("razon_ventaja").slice(0, 120) } };
    }
    case "atacar":
      if (!f.combate && !enemigos.length) return { tipo: "narrar" };
      return maniobra(accion("ataque", { ref: s("arma") || null, objetivo }), null, true);
    case "conjuro": {
      const c = conjuro(s("conjuro"));
      if (!c || !conjurosListos(f).includes(c.id)) return nada();
      const x = { ref: c.id, objetivo, nivel: null };
      return c.tiempo === "adicional" ? maniobra(null, { tipo: "conjuro", ...x }, true) : maniobra(accion("conjuro", x), null, true);
    }
    case "esquivar":
    case "esconderse":
    case "huir":
      return f.combate ? maniobra(accion(s("tipo") as TipoAccion)) : s("tipo") === "esconderse" ? { tipo: "prueba", prueba: { que: "sigilo", cd: 15, motivo: "", persona: null, ventaja: 0, razon: "" } } : { tipo: "narrar" };
    case "pocion":
      return maniobra(null, { tipo: "pocion", ref: null, objetivo: null, nivel: null });
    case "curarse":
      if (tieneRasgo(f, "tomar_aliento") && usosQuedan(f, "tomar_aliento")) return maniobra(null, { tipo: "tomar_aliento", ref: null, objetivo: null, nivel: null });
      if (tieneRasgo(f, "imponer_manos") && usosQuedan(f, "imponer_manos")) return maniobra(null, { tipo: "imponer_manos", ref: null, objetivo: null, nivel: null });
      if (tieneRasgo(f, "canalizar") && usosQuedan(f, "canalizar") && f.clase === "clerigo") return maniobra(accion("chispa_curar"));
      return nada();
    case "descanso_corto":
    case "descanso_largo":
      return { tipo: "descanso", largo: s("tipo") === "descanso_largo" };
    default:
      return nada();
  }
}
