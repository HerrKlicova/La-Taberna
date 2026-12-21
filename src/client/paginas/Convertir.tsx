import { useEffect, useMemo, useState } from "react";
import { luzDeMomento } from "../../comun/escenas";
import { api } from "../api";
import { Estampa } from "../arte/Estampa";
import { PasoClase, PasoOrigen, PasoRasgos } from "../comp/CrearFicha";
import { Icono } from "../comp/Iconos";
import { cambiarEleccion, eleccionInicial, muestra, type Eleccion } from "../crear";
import { usarLuz } from "../luz";
import type { Partida } from "../tipos";

const PASOS = ["Clase", "Origen", "Rasgos"] as const;

/** Una historia empezada con las reglas anteriores sigue con una ficha nueva. */
export function Convertir({ id, ir }: { id: string; ir: (r: string) => void }) {
  const [partida, setPartida] = useState<Partida | null>(null);
  const [paso, setPaso] = useState(0);
  const [e, setE] = useState<Eleccion>(eleccionInicial);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get<Partida>(`/api/campanas/${id}`).then(
      (p) => (p.campana.vigente ? ir(`/partida/${id}`) : setPartida(p)),
      (err: Error) => setError(err.message),
    );
    // `ir` solo cambia el hash: no hace falta volver a pedir la partida.
  }, [id]);

  const f = useMemo(() => muestra(e), [e]);
  const est = partida?.campana.estado_mundo;
  const luz = luzDeMomento(est?.momento);
  usarLuz(partida ? luz : null);
  if (!partida || !est) return <div className="hueco-pagina cargando">{error || "Abriendo la historia…"}</div>;

  const cambiar = (c: Partial<Eleccion>) => setE((x) => cambiarEleccion(x, c));
  const irAPaso = (n: number) => {
    setPaso(n);
    scrollTo({ top: 0 });
  };
  const guardar = async () => {
    setError("");
    setEnviando(true);
    try {
      await api.post(`/api/campanas/${id}/convertir`, e);
      ir(`/partida/${id}`);
    } catch (err) {
      setError((err as Error).message);
      setEnviando(false);
    }
  };

  return (
    <div className="crear">
      <aside className="crear-lamina">
        <Estampa viva borde escena={est.escena} luz={luz} semilla={est.lugar_actual} nieve={partida.campana.mundo.nieve} />
        <a className="volver" href={`#/partida/${id}`}>
          <Icono n="atras" /> {partida.campana.titulo}
        </a>
        <div className="lamina-pie">
          <h1>{partida.personaje.nombre}</h1>
          <p>Conserva su historia, sus conocidos, sus cosas y su dinero. Solo cambia la ficha.</p>
        </div>
      </aside>
      <form
        className="crear-pasos"
        onSubmit={(ev) => {
          ev.preventDefault();
          if (paso < PASOS.length - 1) irAPaso(paso + 1);
          else void guardar();
        }}
      >
        <nav className="pasos" aria-label="Pasos">
          {PASOS.map((t, i) => (
            <button key={t} type="button" aria-current={i === paso ? "step" : undefined} onClick={() => irAPaso(i)}>
              {t}
            </button>
          ))}
        </nav>
        {paso === 0 && <p className="crear-mundo">{partida.personaje.nombre} conserva su historia, sus conocidos, sus cosas y su dinero. Solo cambia la ficha.</p>}
        {paso === 0 && <PasoClase e={e} f={f} cambiar={cambiar} />}
        {paso === 1 && <PasoOrigen e={e} f={f} cambiar={cambiar} />}
        {paso === 2 && <PasoRasgos e={e} f={f} cambiar={cambiar} />}
        {error && (
          <p className="aviso t-mal" role="alert">
            {error}
          </p>
        )}
        <footer className="crear-pie">
          {paso > 0 && (
            <button type="button" className="boton menor" onClick={() => irAPaso(paso - 1)}>
              Atrás
            </button>
          )}
          <button type="submit" className="boton grande" disabled={enviando}>
            {paso < PASOS.length - 1 ? "Seguir" : enviando ? "Guardando…" : "Seguir la historia"}
          </button>
        </footer>
      </form>
    </div>
  );
}
