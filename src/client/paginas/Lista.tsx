import { useEffect, useState } from "react";
import { api } from "../api";
import { usd } from "../formato";
import type { CampanaResumen, Config } from "../tipos";

export function Lista({ ir }: { ir: (r: string) => void }) {
  const [campanas, setCampanas] = useState<CampanaResumen[] | null>(null);
  const [config, setConfig] = useState<Config | null>(null);
  const [error, setError] = useState("");

  const cargar = () =>
    Promise.all([api.get<CampanaResumen[]>("/api/campanas"), api.get<Config>("/api/config")])
      .then(([c, k]) => {
        setCampanas(c);
        setConfig(k);
      })
      .catch((e) => setError(e.message));
  useEffect(() => {
    void cargar();
  }, []);

  const borrar = async (c: CampanaResumen) => {
    if (!confirm(`¿Borrar la campaña «${c.titulo}»? No se puede deshacer.`)) return;
    await api.del(`/api/campanas/${c.id}`);
    void cargar();
  };

  return (
    <section>
      <div className="fila-titulo">
        <h1>Tus campañas</h1>
        <button onClick={() => ir("/nueva")}>Nueva campaña</button>
      </div>
      {config && (
        <p className="nota">
          Gasto este mes: <strong>{usd(config.costeMes)}</strong>
          {config.limiteMensualUsd > 0 && <> de un límite de {usd(config.limiteMensualUsd)}</>}
          {config.djSimulado && <> · Modo DJ simulado (sin clave de API, no gasta nada)</>}
        </p>
      )}
      {error && <p className="error">{error}</p>}
      {campanas?.length === 0 && <p>Aún no tienes ninguna campaña. Crea la primera.</p>}
      <ul className="lista">
        {campanas?.map((c) => (
          <li key={c.id} className="tarjeta">
            <a href={`#/partida/${c.id}`}>
              <strong>{c.titulo}</strong>
              <span>
                {c.personaje} · {c.mundo} · turno {c.turno_actual} · {usd(c.coste_usd)}
              </span>
            </a>
            <button className="enlace peligro" onClick={() => borrar(c)}>
              Borrar
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
