import { NOMBRE_ATRIBUTO } from "../formato";
import type { Ficha } from "../tipos";

function Barra({ nombre, valor, max, min = 0 }: { nombre: string; valor: number; max: number; min?: number }) {
  return (
    <div className="barra">
      <span>{nombre}</span>
      <meter min={min} max={max} value={valor} />
      <span>{valor}</span>
    </div>
  );
}

export function FichaIronsworn({ f }: { f: Ficha }) {
  return (
    <div className="ficha">
      <div className="atributos-ficha">
        {Object.entries(f.atributos).map(([a, v]) => (
          <span key={a}>
            {NOMBRE_ATRIBUTO[a] ?? a} <strong>{v}</strong>
          </span>
        ))}
      </div>
      <Barra nombre="Salud" valor={f.salud} max={5} />
      <Barra nombre="Espíritu" valor={f.espiritu} max={5} />
      <Barra nombre="Suministros" valor={f.suministros} max={5} />
      <Barra nombre="Impulso" valor={f.impulso} min={-6} max={f.impulsoMax} />
      {f.condiciones.length > 0 && <p className="aviso">{f.condiciones.join(", ")}</p>}
      <p className="nota">Experiencia: {f.experiencia}</p>
      <h3>Votos y progreso</h3>
      {f.pistas.length === 0 && <p className="nota">Ninguno.</p>}
      {f.pistas.map((p) => (
        <div key={p.id} className={`pista ${p.terminada ? "terminada" : ""}`}>
          <span>
            {p.titulo} <small>({p.tipo}, {p.rango})</small>
          </span>
          <span className="casillas">
            {Array.from({ length: 10 }, (_, i) => {
              const t = Math.max(0, Math.min(4, p.ticks - i * 4));
              return <i key={i} className={`c${t}`} />;
            })}
          </span>
        </div>
      ))}
      <h3>Equipo</h3>
      <ul className="inventario">
        {f.inventario.map((o, i) => (
          <li key={i}>{o}</li>
        ))}
      </ul>
    </div>
  );
}
