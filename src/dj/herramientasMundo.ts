import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { DefHerramienta, Rng } from "../engine/tipos.js";
import { oraculoAccionTema, oraculoSiNo, oraculoTabla, PROBABILIDADES, type Probabilidad } from "../engine/oraculos.js";
import { buscarPnj } from "../comun/confianza.js";
import { ESCENAS, esEscena, escenaDeLugar } from "../comun/escenas.js";
import type { EstadoPartida } from "../db/repos.js";
import { nivelConfianza, type Mundo } from "./mundo.js";

// Herramientas del narrador que no dependen del sistema de reglas:
// lugar, PNJ, relojes de facción, lore, escenas y oráculos.

export interface EfectosTurno {
  turno: number;
  estado: EstadoPartida;
  loreNuevo: { titulo: string; contenido: string; palabras_clave: string[]; secreto: boolean }[];
  escenaCerrada: { titulo: string } | null;
  tiradas: { tipo: string; datos: unknown; semilla: string }[];
}

export interface ResultadoHerramienta {
  ok: boolean;
  mensaje: string;
  /** Datos para que la web muestre el cambio (los que no se deducen de la entrada). */
  datos?: Record<string, unknown>;
}

const nul = <T extends z.ZodTypeAny>(t: T) => t.nullable();

const eMover = z.object({ lugar: z.string().min(1).max(120), momento: z.string().max(40).nullable(), escena: z.string().max(40).nullable().default(null) });
const ePnj = z.object({
  nombre: z.string().min(1).max(80),
  descripcion: nul(z.string().max(400)),
  actitud: nul(z.string().max(80)),
  estado: nul(z.string().max(80)),
  ubicacion: nul(z.string().max(120)),
  nuevo_conocimiento: nul(z.string().max(300)),
  cambio_confianza: nul(z.number().int().min(-40).max(40)),
  motivo_confianza: nul(z.string().max(160)).default(null),
});
const eReloj = z.object({ nombre: z.string().min(1).max(80), segmentos: z.number().int().min(1).max(3), total: nul(z.number().int().min(4).max(12)) });
const eLore = z.object({
  titulo: z.string().min(1).max(100),
  contenido: z.string().min(1).max(600),
  palabras_clave: z.array(z.string().max(40)).max(6),
  secreto: z.boolean(),
});
const eEscena = z.object({ titulo: z.string().min(1).max(100) });
const eOraculo = z.object({
  tipo: z.enum(["si_no", "accion_tema", "nombre", "lugar", "complicacion"]),
  pregunta: nul(z.string().max(200)),
  probabilidad: nul(z.enum(Object.keys(PROBABILIDADES) as [Probabilidad, ...Probabilidad[]])),
});

const str = { type: "string" };
const strNull = { type: ["string", "null"] };

export function herramientasMundo(): DefHerramienta[] {
  return [
    {
      name: "mover_a",
      description:
        "Cambia el lugar y/o el momento del día. Úsala cuando el personaje cambie de ubicación o pase el tiempo. lugar: nombre corto del sitio concreto (p. ej. 'El Tejón Mojado, junto al fuego'). momento: amanecer, mañana, mediodía, tarde, anochecer, noche o madrugada; null si no cambia. escena: el tipo de sitio que más se parece (elige la ilustración que ve el jugador); null si solo cambia el momento.",
      input_schema: {
        type: "object",
        properties: { lugar: str, momento: strNull, escena: { anyOf: [{ type: "string", enum: [...ESCENAS] }, { type: "null" }] } },
        required: ["lugar", "momento", "escena"],
        additionalProperties: false,
      },
    },
    {
      name: "actualizar_pnj",
      description:
        "Crea o actualiza un personaje no jugador (por nombre). Llámala SIEMPRE que el personaje jugador conozca o hable por primera vez con un PNJ (así aparece en sus relaciones) y cuando cambie su relación. Usa null en los campos que no cambian. nuevo_conocimiento añade algo que este PNJ sabe a partir de ahora. cambio_confianza (entre -40 y 40) sube o baja su confianza en el personaje jugador: un favor o una buena conversación +5 a +15, una gran ayuda +20 o más, una mentira descubierta, una amenaza o una ofensa -10 a -30. motivo_confianza: por qué ha cambiado, contado como un recuerdo de esa persona en una frase corta de hasta 12 palabras ('Le pagó la ronda sin preguntar quién era'); null si no cambia.",
      input_schema: {
        type: "object",
        properties: {
          nombre: str,
          descripcion: strNull,
          actitud: strNull,
          estado: strNull,
          ubicacion: strNull,
          nuevo_conocimiento: strNull,
          cambio_confianza: { type: ["integer", "null"] },
          motivo_confianza: strNull,
        },
        required: ["nombre", "descripcion", "actitud", "estado", "ubicacion", "nuevo_conocimiento", "cambio_confianza", "motivo_confianza"],
        additionalProperties: false,
      },
    },
    {
      name: "avanzar_reloj",
      description:
        "Avanza un reloj de amenaza o de facción (segmentos 1-3). Si el reloj no existe, se crea con el total indicado (4, 6 u 8). Úsala tras fallos, por el paso del tiempo o cuando una facción actúa. Un reloj lleno significa que la amenaza se cumple.",
      input_schema: {
        type: "object",
        properties: {
          nombre: str,
          segmentos: { type: "integer", enum: [1, 2, 3] },
          total: { anyOf: [{ type: "integer", enum: [4, 6, 8] }, { type: "null" }] },
        },
        required: ["nombre", "segmentos", "total"],
        additionalProperties: false,
      },
    },
    {
      name: "nuevo_lore",
      description:
        "Guarda un hecho importante y duradero del mundo (un lugar, una persona, una verdad revelada, una promesa). palabras_clave: 1-6 palabras que, si aparecen más tarde, harán que recuerdes este hecho. secreto: true si el personaje jugador no lo sabe.",
      input_schema: {
        type: "object",
        properties: { titulo: str, contenido: str, palabras_clave: { type: "array", items: str }, secreto: { type: "boolean" } },
        required: ["titulo", "contenido", "palabras_clave", "secreto"],
        additionalProperties: false,
      },
    },
    {
      name: "cerrar_escena",
      description: "Cierra la escena actual con un título breve y empieza una nueva. Úsala cuando cambie claramente el lugar o la situación.",
      input_schema: { type: "object", properties: { titulo: str }, required: ["titulo"], additionalProperties: false },
    },
    {
      name: "consultar_oraculo",
      description:
        "Consulta un oráculo aleatorio cuando no sepas qué ocurre o quieras sorprenderte. si_no: pregunta con probabilidad (casi_seguro, probable, igualado, improbable, remoto). accion_tema: dos palabras de inspiración. nombre / lugar / complicacion: tablas del mundo.",
      input_schema: {
        type: "object",
        properties: {
          tipo: { type: "string", enum: ["si_no", "accion_tema", "nombre", "lugar", "complicacion"] },
          pregunta: strNull,
          probabilidad: { anyOf: [{ type: "string", enum: Object.keys(PROBABILIDADES) }, { type: "null" }] },
        },
        required: ["tipo", "pregunta", "probabilidad"],
        additionalProperties: false,
      },
    },
  ];
}

const NOMBRES = new Set(herramientasMundo().map((h) => h.name));

export function esHerramientaMundo(nombre: string): boolean {
  return NOMBRES.has(nombre);
}

function invalida(e: z.ZodError): ResultadoHerramienta {
  return { ok: false, mensaje: `Entrada no válida: ${e.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}` };
}

export function aplicarHerramientaMundo(nombre: string, entrada: unknown, ef: EfectosTurno, mundo: Mundo, rng: Rng): ResultadoHerramienta {
  const est = ef.estado;
  switch (nombre) {
    case "mover_a": {
      const e = eMover.safeParse(entrada);
      if (!e.success) return invalida(e.error);
      if (esEscena(e.data.escena)) est.estado_mundo.escena = e.data.escena;
      else if (e.data.lugar !== est.estado_mundo.lugar_actual || !est.estado_mundo.escena) est.estado_mundo.escena = escenaDeLugar(e.data.lugar, mundo.lugares);
      if (e.data.momento) est.estado_mundo.momento = e.data.momento;
      est.estado_mundo.lugar_actual = e.data.lugar;
      if (!est.estado_mundo.lugares_visitados.includes(e.data.lugar)) est.estado_mundo.lugares_visitados.push(e.data.lugar);
      return { ok: true, mensaje: `Ahora en: ${e.data.lugar}.` };
    }
    case "actualizar_pnj": {
      const e = ePnj.safeParse(entrada);
      if (!e.success) return invalida(e.error);
      const d = e.data;
      let p = buscarPnj(est.pnjs, d.nombre);
      const nuevo = !p?.conocido;
      if (!p) {
        p = {
          id: randomUUID(),
          nombre: d.nombre,
          descripcion: "",
          actitud: "neutral",
          estado: "vivo",
          ubicacion: est.estado_mundo.lugar_actual,
          conoce: [],
          confianza: 0,
          conocido: true,
          recuerdos: [],
        };
        est.pnjs.push(p);
      }
      if (d.descripcion) p.descripcion = d.descripcion;
      if (d.actitud) p.actitud = d.actitud;
      if (d.estado) p.estado = d.estado;
      if (d.ubicacion) p.ubicacion = d.ubicacion;
      if (d.nuevo_conocimiento) p.conoce.push(d.nuevo_conocimiento);
      p.conocido = true;
      if (d.cambio_confianza) {
        p.confianza = Math.max(-100, Math.min(100, (p.confianza ?? 0) + d.cambio_confianza));
        if (d.motivo_confianza) p.recuerdos = [...(p.recuerdos ?? []), { turno: ef.turno, cambio: d.cambio_confianza, motivo: d.motivo_confianza }].slice(-12);
      }
      return {
        ok: true,
        mensaje: `PNJ actualizado: ${p.nombre} (${p.actitud}, ${p.estado}, en ${p.ubicacion}; confianza ${p.confianza}, ${nivelConfianza(p.confianza)}).`,
        datos: { nombre: p.nombre, nuevo, confianza: p.confianza, relacion: nivelConfianza(p.confianza) },
      };
    }
    case "avanzar_reloj": {
      const e = eReloj.safeParse(entrada);
      if (!e.success) return invalida(e.error);
      let r = est.estado_mundo.relojes.find((x) => x.nombre.toLocaleLowerCase("es") === e.data.nombre.toLocaleLowerCase("es"));
      if (!r) {
        r = { nombre: e.data.nombre, segmentos: 0, total: e.data.total ?? 6 };
        est.estado_mundo.relojes.push(r);
      }
      r.segmentos = Math.min(r.total, r.segmentos + e.data.segmentos);
      const lleno = r.segmentos >= r.total;
      return { ok: true, mensaje: `Reloj «${r.nombre}»: ${r.segmentos}/${r.total}.${lleno ? " ¡LLENO! La amenaza se cumple: muéstralo en la ficción." : ""}` };
    }
    case "nuevo_lore": {
      const e = eLore.safeParse(entrada);
      if (!e.success) return invalida(e.error);
      ef.loreNuevo.push(e.data);
      return { ok: true, mensaje: `Lore guardado: ${e.data.titulo}.` };
    }
    case "cerrar_escena": {
      const e = eEscena.safeParse(entrada);
      if (!e.success) return invalida(e.error);
      if (ef.escenaCerrada) return { ok: false, mensaje: "La escena ya se ha cerrado en este turno." };
      ef.escenaCerrada = { titulo: e.data.titulo };
      est.escena_actual += 1;
      return { ok: true, mensaje: `Escena cerrada: «${e.data.titulo}». Empieza la escena ${est.escena_actual}.` };
    }
    case "consultar_oraculo": {
      const e = eOraculo.safeParse(entrada);
      if (!e.success) return invalida(e.error);
      let texto: string;
      let datos: unknown;
      if (e.data.tipo === "si_no") {
        const r = oraculoSiNo(e.data.pregunta ?? "¿?", e.data.probabilidad ?? "igualado", rng);
        datos = r;
        texto = `Oráculo (${r.pregunta}, ${r.probabilidad}): d100 = ${r.tirada} → ${r.texto}`;
      } else if (e.data.tipo === "accion_tema") {
        const r = oraculoAccionTema(rng);
        datos = r;
        texto = `Oráculo: ${r.texto}`;
      } else {
        const tabla = e.data.tipo === "nombre" ? mundo.oraculos.nombres : e.data.tipo === "lugar" ? mundo.oraculos.lugares : mundo.oraculos.complicaciones;
        const r = oraculoTabla(tabla, rng);
        datos = { tipo: e.data.tipo, resultado: r };
        texto = `Oráculo (${e.data.tipo}): ${r ?? "sin resultados"}.`;
      }
      ef.tiradas.push({ tipo: "oraculo", datos, semilla: rng.semilla });
      return { ok: true, mensaje: texto };
    }
    default:
      return { ok: false, mensaje: `Herramienta desconocida: ${nombre}` };
  }
}
