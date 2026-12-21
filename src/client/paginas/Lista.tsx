import { useEffect, useState } from "react";
import { luzDeMomento } from "../../comun/escenas";
import { api } from "../api";
import { Estampa } from "../arte/Estampa";
import { Dialogo } from "../comp/Ajustes";
import { Icono } from "../comp/Iconos";
import { haceCuanto, usd } from "../formato";
import { usarLuz } from "../luz";
import { luzDeReloj } from "../preferencias";
import type { CampanaResumen, Config } from "../tipos";

export function Lista({ ir, salir }: { ir: (r: string) => void; salir?: () => void }) {
  const [campanas, setCampanas] = useState<CampanaResumen[] | null>(null);
  const [config, setConfig] = useState<Config | null>(null);
  const [error, setError] = useState("");
  const [borrar, setBorrar] = useState<CampanaResumen | null>(null);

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

  const ultima = campanas?.[0];
  const luz = ultima ? luzDeMomento(ultima.momento) : luzDeReloj();
  usarLuz(campanas ? luz : null);

  if (!campanas)
    return error ? (
      <div className="hueco-pagina">
        <p>No se han podido leer tus historias. {error}</p>
        <button className="boton" onClick={() => void cargar()}>
          Probar otra vez
        </button>
      </div>
    ) : (
      <div className="hueco-pagina cargando">Abriendo…</div>
    );

  return (
    <div className="inicio">
      <section className={`portada ${ultima ? "" : "vacia"}`}>
        <Estampa viva borde escena={ultima?.escena ?? "posada"} luz={luz} semilla={ultima?.lugar ?? "La Taberna"} nieve={ultima?.nieve} />
        <header>
          <p className="marca">La Taberna</p>
          {salir && (
            <button type="button" className="enlace" onClick={salir}>
              Salir
            </button>
          )}
        </header>
        {ultima ? (
          <div className="portada-texto">
            <p className="donde">
              {ultima.personaje} está en {ultima.lugar}. {luz === "noche" ? "Es de noche." : luz === "ocaso" ? "Anochece." : luz === "alba" ? "Amanece." : "Es de día."}
            </p>
            <h1>{ultima.titulo}</h1>
            <p className="extracto">{ultima.extracto}</p>
            <a className="boton grande" href={`#/partida/${ultima.id}`}>
              {ultima.turno_actual ? "Seguir la historia" : "Empezar la historia"}
            </a>
          </div>
        ) : (
          <div className="portada-texto">
            <h1>El fuego está encendido y hay una silla libre</h1>
            <p className="extracto">Crea un personaje y cuenta qué hace. El director narra lo que pasa, da voz a todos los demás y te pide que tires el dado cuando te la juegas.</p>
            <a className="boton grande" href="#/nueva">
              Crear mi personaje
            </a>
          </div>
        )}
      </section>

      {ultima && (
        <section className="historias">
          <div className="historias-cabeza">
            <h2>{campanas.length > 1 ? "Tus historias" : "Tu historia"}</h2>
            <button type="button" className="boton" onClick={() => ir("/nueva")}>
              <Icono n="mas" /> Nueva historia
            </button>
          </div>
          <ul>
            {campanas.map((c) => (
              <li key={c.id}>
                <a href={`#/partida/${c.id}`}>
                  <Estampa escena={c.escena} luz={luzDeMomento(c.momento)} semilla={c.lugar} nieve={c.nieve} />
                  <span>
                    <b>{c.titulo}</b>
                    <small>
                      {c.personaje}
                      {c.ficha.nivel ? `, nivel ${c.ficha.nivel}` : ""}. {c.lugar}, {c.mundo}.
                    </small>
                    <small>
                      {c.turno_actual} {c.turno_actual === 1 ? "turno" : "turnos"}, {haceCuanto(c.actualizado_en)}, {usd(c.coste_usd)}
                    </small>
                  </span>
                </a>
                <button type="button" className="redondo" aria-label={`Borrar ${c.titulo}`} onClick={() => setBorrar(c)}>
                  <Icono n="borrar" />
                </button>
              </li>
            ))}
          </ul>
          {config && (
            <p className="coste">
              Este mes llevas gastados {usd(config.costeMes)}
              {config.limiteMensualUsd > 0 && ` de ${usd(config.limiteMensualUsd)}`}.{config.djSimulado && " Ahora mismo narra el director simulado, que no gasta."}
            </p>
          )}
        </section>
      )}
      {error && <p className="aviso t-mal">{error}</p>}
      {config && (
        <footer className="reglamento">
          {config.sistemas.map((s) => (
            <p key={s.id}>
              Reglas: {s.nombre}. {s.atribucion}
            </p>
          ))}
        </footer>
      )}

      {borrar && (
        <Dialogo titulo="Borrar historia" alCerrar={() => setBorrar(null)}>
          <p>
            Vas a borrar «{borrar.titulo}» con sus {borrar.turno_actual} turnos. No se puede recuperar.
          </p>
          <div className="botones">
            <button
              type="button"
              className="boton peligro"
              onClick={async () => {
                try {
                  await api.del(`/api/campanas/${borrar.id}`);
                  setBorrar(null);
                  await cargar();
                } catch (e) {
                  setError((e as Error).message);
                }
              }}
            >
              Borrar para siempre
            </button>
            <button type="button" className="boton menor" onClick={() => setBorrar(null)}>
              Conservarla
            </button>
          </div>
        </Dialogo>
      )}
    </div>
  );
}
