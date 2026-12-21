import { armadura } from "../../engine/srd5/datos/equipo";
import type { Ficha5e, Objeto } from "../../engine/srd5/ficha";
import { useState } from "react";
import { monedas } from "../formato";
import type { Manos } from "./Cuaderno";
import { Icono } from "./Iconos";

const esEscudo = (o: Objeto) => armadura(o.ref)?.categoria === "escudo";

export function Mochila({ f, manos }: { f: Ficha5e; manos: Manos }) {
  const [error, setError] = useState("");
  const arma = f.inventario.find((o) => o.tipo === "arma" && o.equipado);
  const puesta = f.inventario.find((o) => o.tipo === "armadura" && o.equipado && !esEscudo(o));
  const escudo = f.inventario.find((o) => o.equipado && esEscudo(o));
  const equipar = (o: Objeto) => manos.ajustar({ tipo: "equipar", indice: f.inventario.indexOf(o) }).then(() => setError(""), (e: Error) => setError(e.message));
  const resto = f.inventario.filter((o) => !o.equipado);
  return (
    <div className="mochila">
      <p className="monedas">
        <Icono n="moneda" />
        {monedas(f.cobre).map(([n, metal]) => (
          <span key={metal}>
            <b>{n}</b> de {metal}
          </span>
        ))}
      </p>
      <div className="puesto">
        <Hueco icono="arma" titulo="En la mano" o={arma} />
        <Hueco icono="armadura" titulo="Puesto" o={puesta} alQuitar={puesta && !manos.quieto ? () => void equipar(puesta) : undefined} />
        {escudo && <Hueco icono="escudo" titulo="En el brazo" o={escudo} alQuitar={!manos.quieto ? () => void equipar(escudo) : undefined} />}
      </div>
      {error && <p className="aviso t-mal">{error}</p>}
      {resto.length === 0 ? (
        <p className="vacio">No llevas nada más.</p>
      ) : (
        <ul>
          {resto.map((o, i) => (
            <li key={i}>
              <Icono n={esEscudo(o) ? "escudo" : o.tipo} />
              <span>
                <b>
                  {o.nombre}
                  {o.cantidad > 1 && ` × ${o.cantidad}`}
                </b>
                {o.detalle && <small>{o.detalle}</small>}
              </span>
              {o.tipo === "arma" || o.tipo === "armadura" ? (
                <button type="button" className="boton menor" disabled={manos.quieto} onClick={() => void equipar(o)}>
                  Equipar
                </button>
              ) : (
                <button type="button" className="boton menor" disabled={manos.quieto} onClick={() => manos.proponer(o.tipo === "consumible" ? `Usar ${o.nombre}` : `Usar ${o.nombre} para `)}>
                  Usar
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Hueco({ icono, titulo, o, alQuitar }: { icono: string; titulo: string; o?: Objeto; alQuitar?: () => void }) {
  return (
    <div className={`hueco ${o ? "" : "nada"}`}>
      <Icono n={icono} />
      <small>{titulo}</small>
      <b>{o?.nombre ?? "Nada"}</b>
      {o?.detalle && <span>{o.detalle}</span>}
      {alQuitar && (
        <button type="button" className="enlace" onClick={alQuitar}>
          Quitar
        </button>
      )}
    </div>
  );
}
