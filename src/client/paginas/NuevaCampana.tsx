import { useEffect, useMemo, useState } from "react";
import { luzDeMomento } from "../../comun/escenas";
import { clase } from "../../engine/srd5/datos/clases";
import { api } from "../api";
import { Emblema, FIGURA_CLASE } from "../arte/Emblema";
import { Estampa } from "../arte/Estampa";
import { Elegir } from "../comp/Ajustes";
import { PasoClase, PasoOrigen, PasoRasgos } from "../comp/CrearFicha";
import { Icono } from "../comp/Iconos";
import { cambiarEleccion, eleccionInicial, muestra, type Eleccion } from "../crear";
import { minuscula } from "../formato";
import { ASPECTOS, otro, PASADOS, TONOS } from "../ideas";
import { usarLuz } from "../luz";
import type { Config, MundoResumen } from "../tipos";

const PASOS = ["Clase", "Origen", "Rasgos", "Personaje", "Mesa"] as const;
const PERSONAJE = 3;

const LETALIDAD: Record<string, string> = {
  baja: "Si caes en combate, despiertas malparado, pero vivo.",
  media: "Si caes, te juegas la vida a los dados.",
  alta: "Si caes, te juegas la vida y algunos enemigos rematan.",
};

const NOTA_MODELO: Record<string, string> = {
  "claude-sonnet-5-5": "Escribe mejor. Es la opción recomendada.",
  "claude-haiku-5-5": "Más rápido y mucho más barato, con una prosa más sencilla.",
};

export function NuevaCampana({ ir }: { ir: (r: string) => void }) {
  const [paso, setPaso] = useState(0);
  const [config, setConfig] = useState<Config | null>(null);
  const [mundos, setMundos] = useState<MundoResumen[]>([]);
  const [mundoId, setMundoId] = useState("");
  const [titulo, setTitulo] = useState("");
  const [modelo, setModelo] = useState("claude-sonnet-5-5");
  const [e, setE] = useState<Eleccion>(eleccionInicial);
  const [nombre, setNombre] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [trasfondo, setTrasfondo] = useState("");
  const [tonos, setTonos] = useState<string[]>([]);
  const [tonoLibre, setTonoLibre] = useState("");
  const [letalidad, setLetalidad] = useState("media");
  const [lineas, setLineas] = useState("");
  const [velos, setVelos] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const fallo = (e: Error) => setError(e.message);
    api.get<Config>("/api/config").then(setConfig, fallo);
    api.get<MundoResumen[]>("/api/mundos").then((m) => {
      setMundos(m);
      if (m[0]) setMundoId(m[0].id);
    }, fallo);
  }, []);

  const f = useMemo(() => muestra(e), [e]);
  const mundo = mundos.find((m) => m.id === mundoId);
  const luz = luzDeMomento(mundo?.momento);
  usarLuz(mundo ? luz : null);

  const irAPaso = (n: number) => {
    setError("");
    if (n > PERSONAJE && !nombre.trim()) {
      setPaso(PERSONAJE);
      return setError("Falta el nombre. Puedes pedir uno con el dado.");
    }
    setPaso(n);
    scrollTo({ top: 0 });
  };

  const crear = async () => {
    setError("");
    setEnviando(true);
    try {
      const { id } = await api.post<{ id: string }>("/api/campanas", {
        mundoId,
        titulo: titulo.trim() || `La historia de ${nombre.trim()}`,
        modelo,
        sesionCero: { tono: [...tonos, tonoLibre.trim()].filter(Boolean).join(", ").slice(0, 300), letalidad, lineas, velos, temas: "" },
        personaje: { nombre: nombre.trim(), descripcion, trasfondo, ficha: e },
      });
      ir(`/partida/${id}`);
    } catch (err) {
      setError((err as Error).message);
      setEnviando(false);
    }
  };

  if (!mundo) return <div className="hueco-pagina cargando">{error || "Preparando la mesa…"}</div>;
  const cambiar = (c: Partial<Eleccion>) => setE((x) => cambiarEleccion(x, c));

  return (
    <div className="crear">
      <aside className="crear-lamina">
        <Estampa viva borde escena={mundo.escena ?? "camino"} luz={luz} semilla={mundo.id} nieve={mundo.nieve} />
        <a className="volver" href="#/">
          <Icono n="atras" /> La Taberna
        </a>
        <div className="lamina-pie">
          <h1>{mundo.nombre}</h1>
          <p>{mundo.descripcion}</p>
        </div>
      </aside>

      <form
        className="crear-pasos"
        onSubmit={(ev) => {
          ev.preventDefault();
          if (paso < PASOS.length - 1) irAPaso(paso + 1);
          else void crear();
        }}
      >
        <nav className="pasos" aria-label="Pasos">
          {PASOS.map((t, i) => (
            <button key={t} type="button" aria-current={i === paso ? "step" : undefined} onClick={() => irAPaso(i)}>
              {t}
            </button>
          ))}
        </nav>

        {paso === 0 && (
          <>
            <p className="crear-mundo">{mundo.descripcion}</p>
            {mundos.length > 1 && <Elegir titulo="Mundo" valor={mundoId} opciones={mundos.map((m) => [m.id, m.nombre])} alCambiar={setMundoId} />}
            <PasoClase e={e} f={f} cambiar={cambiar} />
          </>
        )}
        {paso === 1 && <PasoOrigen e={e} f={f} cambiar={cambiar} />}
        {paso === 2 && <PasoRasgos e={e} f={f} cambiar={cambiar} />}

        {paso === PERSONAJE && (
          <section>
            <h2>¿Quién es?</h2>
            <div className="nombre-escudo">
              <Emblema nombre={nombre || "?"} figura={FIGURA_CLASE[e.clase]} />
              <label className="campo" htmlFor="nombre">
                Nombre
                <span className="con-boton">
                  <input id="nombre" value={nombre} onChange={(ev) => setNombre(ev.target.value)} maxLength={80} autoComplete="off" />
                  <button type="button" className="redondo" aria-label="Sugerir un nombre" onClick={() => setNombre(otro(mundo.nombres ?? [], nombre) ?? nombre)}>
                    <Icono n="azar" />
                  </button>
                </span>
              </label>
            </div>
            <label className="campo" htmlFor="aspecto">
              Aspecto y carácter
              <span className="con-boton">
                <textarea id="aspecto" value={descripcion} onChange={(ev) => setDescripcion(ev.target.value)} rows={3} maxLength={1000} placeholder="Cómo es y cómo trata a la gente" />
                <button type="button" className="redondo" aria-label="Sugerir un aspecto" onClick={() => setDescripcion(otro(ASPECTOS, descripcion) ?? "")}>
                  <Icono n="azar" />
                </button>
              </span>
            </label>
            <label className="campo" htmlFor="trasfondo">
              De dónde viene
              <span className="con-boton">
                <textarea id="trasfondo" value={trasfondo} onChange={(ev) => setTrasfondo(ev.target.value)} rows={4} maxLength={2000} placeholder="Qué dejó atrás, qué busca, a quién le debe algo" />
                <button type="button" className="redondo" aria-label="Sugerir un pasado" onClick={() => setTrasfondo(otro(PASADOS[e.clase] ?? [], trasfondo) ?? "")}>
                  <Icono n="azar" />
                </button>
              </span>
              <small>El director lo usará: aquí nacen los enemigos y las deudas.</small>
            </label>
          </section>
        )}

        {paso === 4 && (
          <section>
            <h2>¿Cómo quieres jugar?</h2>
            <fieldset className="elegir varios">
              <legend>Que haya</legend>
              <div>
                {TONOS.map((t) => (
                  <button key={t} type="button" aria-pressed={tonos.includes(t)} onClick={() => setTonos(tonos.includes(t) ? tonos.filter((x) => x !== t) : [...tonos, t])}>
                    {t}
                  </button>
                ))}
              </div>
            </fieldset>
            <label className="campo" htmlFor="tono">
              Algo más que te apetezca
              <input id="tono" value={tonoLibre} onChange={(ev) => setTonoLibre(ev.target.value)} maxLength={160} placeholder="Investigar sin prisa, pocos combates" />
            </label>
            <Elegir
              titulo="Peligro"
              valor={letalidad}
              opciones={[
                ["baja", "Bajo"],
                ["media", "Medio"],
                ["alta", "Alto"],
              ]}
              alCambiar={setLetalidad}
            />
            <p className="ayuda">{LETALIDAD[letalidad]}</p>
            <label className="campo" htmlFor="lineas">
              Que no aparezca nunca
              <input id="lineas" value={lineas} onChange={(ev) => setLineas(ev.target.value)} maxLength={500} placeholder="Temas que no quieres en la historia" />
            </label>
            <label className="campo" htmlFor="velos">
              Que ocurra sin contarse
              <input id="velos" value={velos} onChange={(ev) => setVelos(ev.target.value)} maxLength={500} placeholder="Temas que pueden pasar, pero sin detalle" />
            </label>
            {config && <Elegir titulo="Quién narra" valor={modelo} opciones={config.modelos.map((m) => [m.id, m.nombre])} alCambiar={setModelo} />}
            <p className="ayuda">{NOTA_MODELO[modelo]} Se puede cambiar en cualquier momento.</p>
            <label className="campo" htmlFor="titulo">
              Título de la historia
              <input id="titulo" value={titulo} onChange={(ev) => setTitulo(ev.target.value)} maxLength={120} placeholder={`La historia de ${nombre || "…"}`} />
            </label>
          </section>
        )}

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
            {paso === 0 ? `Seguir con ${minuscula(clase(e.clase).nombre)}` : paso < PASOS.length - 1 ? "Seguir" : enviando ? "Abriendo la puerta…" : "Empezar la historia"}
          </button>
        </footer>
      </form>
    </div>
  );
}
