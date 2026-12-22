import { PALABRAS, PASOS, type Explicacion } from "../ayuda";
import { Dialogo } from "./Ajustes";

/** Una cosa explicada: qué hace, cuándo conviene y de dónde salen sus números. */
export function Explica({ e, alCerrar, alGuia }: { e: Explicacion; alCerrar: () => void; alGuia: () => void }) {
  return (
    <Dialogo titulo={e.titulo} alCerrar={alCerrar}>
      <div className="explicacion">
        <p>{e.que}</p>
        {e.nota && <p>{e.nota}</p>}
        {e.cuando && (
          <p>
            <b>Cuándo usarlo</b>
            {e.cuando}
          </p>
        )}
        {e.cuentas && (
          <p>
            <b>Los números</b>
            {e.cuentas}
          </p>
        )}
        <button type="button" className="enlace" onClick={alGuia}>
          Cómo funciona un combate
        </button>
      </div>
    </Dialogo>
  );
}

export function GuiaCombate({ alCerrar }: { alCerrar: () => void }) {
  return (
    <Dialogo titulo="Cómo funciona un combate" alCerrar={alCerrar}>
      <ol className="pasos-combate">
        {PASOS.map(([t, x]) => (
          <li key={t}>
            <b>{t}</b>
            {x}
          </li>
        ))}
      </ol>
      <section className="palabras">
        <h3>Qué significa cada palabra</h3>
        <dl>
          {Object.entries(PALABRAS).map(([id, [t, x]]) => (
            <div key={id}>
              <dt>{t}</dt>
              <dd>{x}</dd>
            </div>
          ))}
        </dl>
      </section>
    </Dialogo>
  );
}
