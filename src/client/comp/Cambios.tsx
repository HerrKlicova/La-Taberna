import { nivelConfianza } from "../../comun/confianza";
import { sig } from "../formato";
import type { CambioTurno } from "../tipos";
import { Emblema } from "../arte/Emblema";
import { Icono } from "./Iconos";

interface Nota {
  icono?: string;
  persona?: string;
  texto: string;
  detalle?: string;
  tono?: "bien" | "mal" | "oro";
}

const limpiar = (s: string) => s.replace(/\s*\[aplicado automáticamente\]|\s*\(consecuencia aplicada automáticamente\)/, "");

/** Traduce una herramienta aplicada a una nota corta para el jugador (o nada, si es interna). */
function nota(c: CambioTurno): Nota | null {
  if (!c.ok) return null;
  const e = (c.entrada ?? {}) as Record<string, string | number | null>;
  const n = Number(e.cantidad ?? 0);
  switch (c.herramienta) {
    case "cambiar_vida":
      return n ? { icono: "vida", texto: `${sig(n)} de vida`, detalle: String(e.motivo ?? ""), tono: n < 0 ? "mal" : "bien" } : null;
    case "cambiar_monedas":
      return n ? { icono: "moneda", texto: `${sig(n)} coronas`, detalle: String(e.motivo ?? ""), tono: n < 0 ? undefined : "oro" } : null;
    case "ganar_experiencia":
      return { icono: "xp", texto: `${sig(n)} de experiencia`, detalle: /nivel (\d+)/.test(c.mensaje) ? `Subes al nivel ${/nivel (\d+)/.exec(c.mensaje)![1]}` : String(e.motivo ?? ""), tono: "oro" };
    case "gestionar_objeto": {
      const v = { anadir: "Consigues", quitar: "Ya no tienes", equipar: "Te equipas", desequipar: "Guardas" }[String(e.accion)];
      return v ? { icono: "mochila", texto: `${v}: ${e.nombre}`, tono: e.accion === "anadir" ? "bien" : undefined } : { icono: "mochila", texto: c.mensaje };
    }
    case "gestionar_mision": {
      const v = { crear: "Misión nueva", actualizar: "Misión al día", completar: "Misión cumplida", fallar: "Misión perdida" }[String(e.accion)] ?? "Misión";
      return { icono: "misiones", texto: `${v}: ${e.titulo}`, detalle: String(e.nota ?? "") || undefined, tono: e.accion === "completar" ? "oro" : e.accion === "fallar" ? "mal" : undefined };
    }
    case "gestionar_condicion":
      return { icono: "condicion", texto: e.accion === "anadir" ? `Estás ${e.condicion}` : `Se te pasa: ${e.condicion}`, tono: e.accion === "anadir" ? "mal" : "bien" };
    case "actualizar_pnj": {
      const cambio = Number(e.cambio_confianza ?? 0);
      const d = (c.datos ?? {}) as { nombre?: string; nuevo?: boolean; confianza?: number };
      const nombre = d.nombre ?? String(e.nombre ?? "");
      if (!cambio && !d.nuevo) return null;
      const rel = d.confianza !== undefined ? nivelConfianza(d.confianza) : /, (\w+)\)\.$/.exec(c.mensaje)?.[1];
      return {
        persona: nombre,
        texto: d.nuevo ? `Conoces a ${nombre}` : cambio > 0 ? `${nombre} confía más en ti` : `${nombre} confía menos en ti`,
        detalle: [cambio ? sig(cambio) : "", rel].filter(Boolean).join(", "),
        tono: cambio < 0 ? "mal" : cambio > 0 ? "bien" : undefined,
      };
    }
    case "aplicar_cambio":
    case "gestionar_pista":
      return { texto: limpiar(c.mensaje) };
    case "actualizar_lore":
    case "nuevo_lore":
    case "consultar_oraculo":
    case "cerrar_escena":
    case "avanzar_reloj":
    case "mover_a":
      return null;
    default:
      return { texto: limpiar(c.mensaje) };
  }
}

export function Cambios({ cambios }: { cambios: CambioTurno[] }) {
  const notas = cambios.map(nota).filter((n): n is Nota => n !== null);
  if (!notas.length) return null;
  return (
    <ul className="cambios">
      {notas.map((n, i) => (
        <li key={i} className={n.tono ? `t-${n.tono}` : ""}>
          {n.persona ? <Emblema nombre={n.persona} /> : n.icono ? <Icono n={n.icono} /> : null}
          <span>
            <b>{n.texto}</b>
            {n.detalle && <small>{n.detalle}</small>}
          </span>
        </li>
      ))}
    </ul>
  );
}
