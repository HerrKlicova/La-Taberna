import { useEffect, useRef, useState } from "react";
import { miles, usd } from "../formato";
import { cambiarPreferencias, usarPreferencias, type Preferencias } from "../preferencias";
import type { Config, UsoTurno } from "../tipos";
import { Icono } from "./Iconos";

export function Dialogo({ titulo, alCerrar, children }: { titulo: string; alCerrar: () => void; children: React.ReactNode }) {
  const d = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    d.current?.showModal();
  }, []);
  return (
    <dialog ref={d} className="dialogo" onClose={alCerrar} onClick={(e) => e.target === d.current && d.current?.close()} aria-label={titulo}>
      <div className="dialogo-dentro">
        <header>
          <h2>{titulo}</h2>
          <button type="button" className="redondo" aria-label="Cerrar" onClick={() => d.current?.close()}>
            <Icono n="cerrar" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

export function Elegir<T extends string>({ titulo, valor, opciones, alCambiar }: { titulo: string; valor: T; opciones: [T, string][]; alCambiar: (v: T) => void }) {
  return (
    <fieldset className="elegir">
      <legend>{titulo}</legend>
      <div>
        {opciones.map(([v, t]) => (
          <button key={v} type="button" aria-pressed={v === valor} onClick={() => alCambiar(v)}>
            {t}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function Interruptor({ texto, nota, clave, p }: { texto: string; nota: string; clave: "tirarSolo" | "sonido"; p: Preferencias }) {
  return (
    <label className="interruptor">
      <span>
        {texto}
        <small>{nota}</small>
      </span>
      <input type="checkbox" checked={p[clave]} onChange={(e) => cambiarPreferencias({ [clave]: e.target.checked })} />
    </label>
  );
}

export function Ajustes({
  config,
  modelo,
  uso,
  costeCampana,
  costeMes,
  hayTurnos,
  ocupado,
  alModelo,
  alDeshacer,
  alCerrar,
}: {
  config: Config | null;
  modelo: string;
  uso: UsoTurno | null;
  costeCampana: number;
  costeMes: number | null;
  hayTurnos: boolean;
  ocupado: boolean;
  alModelo: (m: string) => void;
  alDeshacer: () => void;
  alCerrar: () => void;
}) {
  const p = usarPreferencias();
  const [seguro, setSeguro] = useState(false);
  return (
    <Dialogo titulo="Ajustes" alCerrar={alCerrar}>
      <Elegir
        titulo="Colores"
        valor={p.luz}
        opciones={[
          ["historia", "Según la hora de la historia"],
          ["oscura", "Oscuros"],
          ["clara", "Claros"],
        ]}
        alCambiar={(luz) => cambiarPreferencias({ luz })}
      />
      <Elegir
        titulo="Tamaño de la letra"
        valor={p.letra}
        opciones={[
          ["normal", "Normal"],
          ["grande", "Grande"],
          ["enorme", "Muy grande"],
        ]}
        alCambiar={(letra) => cambiarPreferencias({ letra })}
      />
      <Interruptor texto="Tirar el dado solo" nota="Sin tener que tocar para lanzarlo" clave="tirarSolo" p={p} />
      <Interruptor texto="Sonido del dado" nota="Los golpes contra la mesa" clave="sonido" p={p} />
      {config && <Elegir titulo="Quién narra" valor={modelo} opciones={config.modelos.map((m) => [m.id, m.nombre])} alCambiar={alModelo} />}

      <section className="gasto">
        <h3>Gasto</h3>
        <dl>
          {uso && (
            <>
              <dt>Último turno</dt>
              <dd>{usd(uso.costeUsd)}</dd>
            </>
          )}
          <dt>Esta historia</dt>
          <dd>{usd(costeCampana)}</dd>
          {costeMes !== null && (
            <>
              <dt>Este mes</dt>
              <dd>
                {usd(costeMes)}
                {config && config.limiteMensualUsd > 0 && ` de ${usd(config.limiteMensualUsd)}`}
              </dd>
            </>
          )}
        </dl>
        {uso && (
          <p className="ayuda">
            Último turno: {uso.llamadas} {uso.llamadas === 1 ? "llamada" : "llamadas"}, {miles(uso.input + uso.cacheWrite)} tokens nuevos, {miles(uso.cacheRead)} reaprovechados y {miles(uso.output)} escritos.
          </p>
        )}
        {config?.djSimulado && <p className="ayuda">Director simulado: no gasta nada.</p>}
      </section>

      {seguro ? (
        <div className="confirmar">
          <p>Se borra lo último que ha pasado y tu personaje vuelve a como estaba antes.</p>
          <button
            type="button"
            className="boton peligro"
            onClick={() => {
              setSeguro(false);
              alDeshacer();
            }}
          >
            Sí, deshacer
          </button>
          <button type="button" className="boton menor" onClick={() => setSeguro(false)}>
            Dejarlo como está
          </button>
        </div>
      ) : (
        <button type="button" className="boton menor" disabled={!hayTurnos || ocupado} onClick={() => setSeguro(true)}>
          <Icono n="deshacer" /> Deshacer el último turno
        </button>
      )}
    </Dialogo>
  );
}
