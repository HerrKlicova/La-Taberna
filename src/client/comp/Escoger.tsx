import { useState } from "react";
import { conjuro, type Conjuro } from "../../engine/srd5/datos/conjuros";
import { Icono } from "./Iconos";

export interface Cosa {
  id: string;
  nombre: string;
  meta?: string;
  texto: string;
}

const TIEMPO: Record<Conjuro["tiempo"], string> = { accion: "acción", adicional: "acción adicional", reaccion: "reacción", largo: "varios minutos" };

/** «Nivel 1, acción, 18 m, concentración». */
export const metaConjuro = (c: Conjuro, conNivel = true): string =>
  [conNivel ? (c.nivel ? `nivel ${c.nivel}` : "truco") : "", TIEMPO[c.tiempo], c.alcance, c.conc ? "concentración" : "", c.ritual ? "ritual" : ""].filter(Boolean).join(", ");

export const cosaConjuro = (id: string, conNivel = false): Cosa => {
  const c = conjuro(id)!;
  return { id, nombre: c.nombre, meta: metaConjuro(c, conNivel), texto: c.texto };
};

/**
 * Lista de la que se eligen `n` cosas. Enseña lo elegido y guarda el resto tras
 * «Cambiar», para que la ficha recomendada se lea de un vistazo.
 */
export function Escoger({ titulo, n, elegidas, opciones, alCambiar, abierta = false }: { titulo: string; n: number; elegidas: string[]; opciones: Cosa[]; alCambiar: (ids: string[]) => void; abierta?: boolean }) {
  const [abierto, setAbierto] = useState(abierta || opciones.length <= 4);
  const llena = elegidas.length >= n;
  const tocar = (id: string) => {
    if (elegidas.includes(id)) return n > 1 ? alCambiar(elegidas.filter((x) => x !== id)) : undefined;
    if (n === 1) return alCambiar([id]);
    if (!llena) alCambiar([...elegidas, id]);
  };
  const vistas = abierto ? opciones : opciones.filter((o) => elegidas.includes(o.id));
  const faltan = n - elegidas.length;
  return (
    <section className="escoger">
      <header>
        <h3>{titulo}</h3>
        <p aria-live="polite">{n === 1 ? "" : faltan > 0 ? `Elige ${faltan} más` : `${n} de ${n}`}</p>
        {opciones.length > 4 && (
          <button type="button" className="boton menor" aria-expanded={abierto} onClick={() => setAbierto(!abierto)}>
            {abierto ? "Listo" : "Cambiar"}
          </button>
        )}
      </header>
      {abierto && n > 1 && llena && <p className="ayuda">Quita una para poner otra.</p>}
      <ul>
        {vistas.map((o) => {
          const si = elegidas.includes(o.id);
          return (
            <li key={o.id}>
              <button type="button" role={n === 1 ? "radio" : "checkbox"} aria-checked={si} disabled={!abierto || (!si && llena && n > 1)} onClick={() => tocar(o.id)}>
                <i className="marca">{si && <Icono n="si" />}</i>
                <span>
                  <b>{o.nombre}</b>
                  {o.meta && <em>{o.meta}</em>}
                  <small>{o.texto}</small>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
