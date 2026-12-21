import type { Cambio } from "../../engine/tipos";
import { Emblema } from "../arte/Emblema";
import { sig } from "../formato";
import type { Turno } from "../tipos";
import { Icono } from "./Iconos";

const ICONO: Record<string, string> = { objeto: "mochila", dinero: "moneda", mision: "misiones", condicion: "condicion", combate: "arma", peligro: "condicion", inspiracion: "xp" };
const TONO = { bueno: "t-bien", malo: "t-mal", neutro: "" } as const;

/** Los de los turnos antiguos eran llamadas a herramientas y no se enseñan. */
const esCambio = (c: Turno["cambios"][number]): c is Cambio => "tipo" in c && "texto" in c && !!c.texto;

export function Cambios({ cambios }: { cambios: Turno["cambios"] }) {
  const notas = cambios.filter(esCambio);
  if (!notas.length) return null;
  return (
    <ul className="cambios">
      {notas.map((c, i) => {
        const d = (c.datos ?? {}) as { nombre?: string; cambio?: number; relacion?: string };
        return (
          <li key={i} className={TONO[c.tono]}>
            {c.tipo === "persona" && d.nombre ? <Emblema nombre={d.nombre} /> : ICONO[c.tipo] ? <Icono n={ICONO[c.tipo]!} /> : null}
            <span>
              <b>{c.texto}</b>
              {c.tipo === "persona" && <small>{[d.cambio ? sig(d.cambio) : "", d.relacion].filter(Boolean).join(", ")}</small>}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
