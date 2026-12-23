import { randomUUID } from "node:crypto";
import { buscarPnj, nivelConfianza, sale } from "../comun/confianza.js";
import { sinDialogos } from "../comun/limpieza.js";
import { esEscena, escenaDeLugar } from "../comun/escenas.js";
import type { EstadoPartida } from "../db/repos.js";
import type { Cambio, SistemaReglas } from "../engine/tipos.js";
import type { Mundo, Opcion } from "./mundo.js";
import { soloAverigua } from "./ritmo.js";
import { MOMENTOS } from "./salida.js";

// Lo que el narrador propone sobre el mundo, sea cual sea el reglamento:
// lugar, hora, personas, relojes de facción, hechos y escenas.

export interface EfectosTurno {
  turno: number;
  estado: EstadoPartida;
  loreNuevo: { titulo: string; contenido: string; palabras_clave: string[]; secreto: boolean }[];
  escenaCerrada: { titulo: string } | null;
}

const texto = (v: unknown, max: number): string => (typeof v === "string" ? v.trim().slice(0, max) : "");
const filas = (v: unknown, max: number): Record<string, unknown>[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object").slice(0, max) : []);

/** Nombres que no son de nadie en concreto y no merecen ficha en el cuaderno. */
const ANONIMOS = /^(un|una|unos|unas|el|la|los|las|alguien|nadie|vecinos?|gente|hombre|mujer|guardias?|bandidos?|desconocid[oa])\b(?!.*\b[A-ZÁÉÍÓÚÑ])/;

export function aplicarMundo(s: Record<string, unknown>, ef: EfectosTurno, mundo: Mundo, protagonista: string): Cambio[] {
  const est = ef.estado;
  const w = est.estado_mundo;
  const cambios: Cambio[] = [];

  const lugar = texto(s.lugar, 120);
  const nuevoLugar = lugar && lugar !== w.lugar_actual;
  if (lugar) w.lugar_actual = lugar;
  if (nuevoLugar) {
    if (!w.lugares_visitados.includes(lugar)) w.lugares_visitados.push(lugar);
    cambios.push({ tipo: "lugar", texto: lugar, tono: "neutro" });
  }
  if (esEscena(s.escena)) w.escena = s.escena;
  else if (nuevoLugar || !w.escena) w.escena = escenaDeLugar(w.lugar_actual, mundo.lugares);
  if ((MOMENTOS as readonly unknown[]).includes(s.momento)) w.momento = s.momento as string;

  // Quien sale en la narración, y no solo en boca de otro, está aquí. El narrador
  // olvida anotarlo, y entonces los acompañantes se quedarían en el sitio anterior.
  if (!nuevoLugar) {
    const contado = sinDialogos(texto(s.narracion, 5000));
    for (const p of est.pnjs) if (p.conocido && sale(p, contado)) p.ubicacion = w.lugar_actual;
  }

  for (const d of filas(s.personas, 6)) {
    const nombre = texto(d.nombre, 80);
    if (!nombre || nombre.toLocaleLowerCase("es") === protagonista.toLocaleLowerCase("es") || ANONIMOS.test(nombre)) continue;
    let p = buscarPnj(est.pnjs, nombre);
    const nuevo = !p?.conocido;
    if (!p) {
      p = { id: randomUUID(), nombre, descripcion: "", actitud: "neutral", estado: "vivo", ubicacion: w.lugar_actual, conoce: [], confianza: 0, conocido: true, recuerdos: [] };
      est.pnjs.push(p);
    }
    p.conocido = true;
    p.descripcion = texto(d.descripcion, 400) || p.descripcion;
    p.actitud = texto(d.actitud, 80) || p.actitud;
    p.estado = texto(d.estado, 80) || p.estado;
    p.ubicacion = texto(d.ubicacion, 120) || w.lugar_actual;
    const sabe = texto(d.aprende, 300);
    if (sabe && !p.conoce.includes(sabe)) p.conoce = [...p.conoce, sabe].slice(-20);
    const delta = Math.max(-40, Math.min(40, Math.round(Number(d.confianza) || 0)));
    const recuerdo = texto(d.recuerdo, 160);
    if (delta) {
      p.confianza = Math.max(-100, Math.min(100, (p.confianza ?? 0) + delta));
      if (recuerdo) p.recuerdos = [...(p.recuerdos ?? []), { turno: ef.turno, cambio: delta, motivo: recuerdo }].slice(-12);
    }
    if (nuevo || delta) {
      cambios.push({
        tipo: "persona",
        texto: nuevo ? `Conoces a ${p.nombre}` : `${p.nombre} ${delta > 0 ? "confía más en ti" : "se fía menos de ti"}`,
        tono: delta < 0 ? "malo" : delta > 0 ? "bueno" : "neutro",
        datos: { nombre: p.nombre, nuevo, cambio: delta, confianza: p.confianza, relacion: nivelConfianza(p.confianza), motivo: delta ? recuerdo : "" },
      });
    }
  }

  for (const d of filas(s.relojes, 3)) {
    const nombre = texto(d.nombre, 80);
    if (!nombre) continue;
    let r = w.relojes.find((x) => x.nombre.toLocaleLowerCase("es") === nombre.toLocaleLowerCase("es"));
    if (!r) {
      if (w.relojes.length >= 8) continue;
      r = { nombre, segmentos: 0, total: 6 };
      w.relojes.push(r);
    }
    r.segmentos = Math.min(r.total, r.segmentos + Math.max(1, Math.min(3, Math.round(Number(d.avance) || 1))));
    cambios.push({ tipo: "reloj", texto: r.segmentos >= r.total ? `${r.nombre}: se ha cumplido` : `${r.nombre} avanza`, tono: "malo", datos: { segmentos: r.segmentos, total: r.total } });
  }

  for (const d of filas(s.hechos, 4)) {
    const titulo = texto(d.titulo, 100);
    const contenido = texto(d.contenido, 600);
    if (!titulo || !contenido) continue;
    const palabras = Array.isArray(d.palabras_clave) ? d.palabras_clave.filter((x): x is string => typeof x === "string" && x.trim() !== "").slice(0, 6) : [];
    ef.loreNuevo.push({ titulo, contenido, palabras_clave: palabras.length ? palabras : [titulo], secreto: d.secreto === true });
  }

  const cierre = texto(s.escena_cerrada, 100);
  if (cierre) {
    ef.escenaCerrada = { titulo: cierre };
    est.escena_actual += 1;
  }
  return cambios;
}

const HABLAR_O_IRSE = /^(preguntar|decir|pedir|contar|responder|contestar|explicar|hablar|convencer|proponer|ofrecer|avisar|confesar|mentir|insistir|exigir|sonsacar|ir|irte|volver|salir|marchar|regresar|bajar|subir|acompañar|seguir|recordar|pensar|imaginar)/i;
const palabras = (t: string) => new Set((t.toLocaleLowerCase("es").match(/\p{L}{3,}/gu) ?? []).map((x) => x.replace(/e?s$/, "")));

/**
 * ¿Toca algo de lo que solo se ha hablado? «Revisar el baúl» no vale si el baúl
 * únicamente ha salido en boca de alguien, porque puede estar en otra parte.
 */
export function soloMencionado(opcion: string, narracion: string, visto: string): boolean {
  if (HABLAR_O_IRSE.test(opcion.trim())) return false;
  const cosa = /(?<!\p{L})(?:el|la|los|las|un|una|unos|unas|su|sus|al|del)\s+(\p{L}{4,})/iu.exec(opcion)?.[1];
  if (!cosa) return false;
  const [clave] = palabras(cosa);
  return !!clave && palabras(narracion).has(clave) && !palabras(`${sinDialogos(narracion)}\n${visto}`).has(clave);
}

/**
 * Opciones listas para enseñar: posibles aquí, con habilidades que existen y
 * personas conocidas. Solo una puede limitarse a preguntar o mirar, para que las
 * demás hagan avanzar la escena; `libre` quita ese límite.
 */
export function leerOpciones(v: unknown, sistema: SistemaReglas<any, any, any>, estado: EstadoPartida, escena: { narracion: string; visto: string }, libre = false): Opcion[] {
  const habs = new Set([...sistema.habilidades.map((h) => h.id), "ataque"]);
  const difs = new Set(sistema.dificultades.map((d) => d.id));
  let averiguan = 0;
  return filas(v, 8)
    .filter((o) => o.donde !== "otro_sitio")
    .filter((o) => libre || !(o.efecto === "averigua" || soloAverigua(texto(o.texto, 300))) || ++averiguan <= 1)
    .map((o) => {
      const habilidad = habs.has(String(o.habilidad)) ? String(o.habilidad) : null;
      return {
        texto: texto(o.texto, 300).replace(/^[-*•\d.)\s]+(?=\p{L})/u, ""),
        habilidad,
        dificultad: habilidad && habilidad !== "ataque" ? (difs.has(String(o.dificultad)) ? String(o.dificultad) : "media") : null,
        pnj: buscarPnj(estado.pnjs.filter((p) => p.conocido), texto(o.persona, 80))?.nombre ?? null,
      };
    })
    .filter((o, i, todas) => o.texto && !soloMencionado(o.texto, escena.narracion, escena.visto) && todas.findIndex((x) => x.texto === o.texto) === i)
    .slice(0, 4);
}
