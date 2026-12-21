import { useEffect, useState } from "react";
import { luzDeMomento } from "../../comun/escenas";
import { api } from "../api";
import { Emblema, FIGURA_ARQUETIPO, FIGURAS } from "../arte/Emblema";
import { Estampa } from "../arte/Estampa";
import { Elegir } from "../comp/Ajustes";
import { reglasD20 } from "../comp/Cuaderno";
import { Dado20, Icono } from "../comp/Iconos";
import { NOMBRE_ATRIBUTO, sig } from "../formato";
import { ASPECTOS, otro, TONOS, TRASFONDOS } from "../ideas";
import { usarLuz } from "../luz";
import type { Config, MundoResumen, ReglasD20 } from "../tipos";

const ATRIBUTOS = ["agilidad", "corazon", "hierro", "sombra", "ingenio"] as const;
const PASOS = ["Oficio", "Personaje", "Mesa"] as const;

const LETALIDAD: Record<string, string> = {
  baja: "Los golpes duelen, pero casi siempre hay salida.",
  media: "Un mal plan se paga. La muerte es posible si se insiste.",
  alta: "El mundo no perdona. Conviene pensarlo dos veces.",
};

const NOTA_MODELO: Record<string, string> = {
  "claude-sonnet-5-5": "Escribe mejor. Es la opción recomendada.",
  "claude-haiku-5-5": "Más rápido y mucho más barato, con una prosa más sencilla.",
};

const repartoOk = (a: Record<string, number>) => JSON.stringify(Object.values(a).sort((x, y) => y - x)) === JSON.stringify([3, 2, 2, 1, 1]);

export function NuevaCampana({ ir }: { ir: (r: string) => void }) {
  const [paso, setPaso] = useState(0);
  const [config, setConfig] = useState<Config | null>(null);
  const [mundos, setMundos] = useState<MundoResumen[]>([]);
  const [mundoId, setMundoId] = useState("");
  const [titulo, setTitulo] = useState("");
  const [modelo, setModelo] = useState("claude-sonnet-5-5");
  const [reglas, setReglas] = useState<ReglasD20 | null>(null);
  const [arquetipo, setArquetipo] = useState("guerrero");
  const [nombre, setNombre] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [trasfondo, setTrasfondo] = useState("");
  const [voto, setVoto] = useState("");
  const [atributos, setAtributos] = useState<Record<string, number>>({ agilidad: 3, corazon: 2, hierro: 2, sombra: 1, ingenio: 1 });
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
    reglasD20().then(setReglas, fallo);
    api.get<MundoResumen[]>("/api/mundos").then((m) => {
      setMundos(m);
      if (m[0]) setMundoId(m[0].id);
    }, fallo);
  }, []);

  const mundo = mundos.find((m) => m.id === mundoId);
  const esD20 = mundo?.sistema_id === "d20";
  const arq = reglas?.arquetipos.find((a) => a.id === arquetipo);
  const nombreHab = (id: string) => reglas?.habilidades.find((h) => h.id === id)?.nombre ?? id;
  const luz = luzDeMomento(mundo?.momento);
  usarLuz(mundo ? luz : null);

  const irAPaso = (n: number) => {
    setError("");
    if (n > 1 && !nombre.trim()) {
      setPaso(1);
      return setError("Falta el nombre. Puedes pedir uno con el dado.");
    }
    if (n > 1 && !esD20 && (!repartoOk(atributos) || voto.trim().length < 3)) {
      setPaso(1);
      return setError("Reparte los atributos como 3, 2, 2, 1 y 1, y escribe tu voto.");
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
        personaje: { nombre: nombre.trim(), descripcion, trasfondo, ...(esD20 ? { arquetipo } : { atributos, votoInicial: voto }), inventario: [] },
      });
      ir(`/partida/${id}`);
    } catch (err) {
      setError((err as Error).message);
      setEnviando(false);
    }
  };

  if (!mundo) return <div className="hueco-pagina cargando">{error || "Preparando la mesa…"}</div>;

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
        onSubmit={(e) => {
          e.preventDefault();
          if (paso < 2) irAPaso(paso + 1);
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
          <section>
            <p className="crear-mundo">{mundo.descripcion}</p>
            {mundos.length > 1 && <Elegir titulo="Mundo" valor={mundoId} opciones={mundos.map((m) => [m.id, m.nombre])} alCambiar={setMundoId} />}
            {esD20 ? (
              <>
                <h2>¿A qué se dedica?</h2>
                <p className="ayuda">Marca en qué destaca al empezar. Después mejora en lo que más use.</p>
                <div className="oficios" role="radiogroup" aria-label="Oficio">
                  {reglas?.arquetipos.map((a) => (
                    <button key={a.id} type="button" role="radio" aria-checked={a.id === arquetipo} onClick={() => setArquetipo(a.id)}>
                      <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
                        {FIGURAS[FIGURA_ARQUETIPO[a.id] ?? "estrella"]}
                      </svg>
                      <b>{a.nombre}</b>
                      <small>{a.descripcion}</small>
                    </button>
                  ))}
                </div>
                {arq && (
                  <div className="oficio-detalle">
                    <ul className="mods">
                      {Object.entries(arq.mods)
                        .sort((x, y) => y[1] - x[1])
                        .map(([h, v]) => (
                          <li key={h} className={v > 0 ? "pos" : "neg"}>
                            <Dado20 valor={sig(v)} lleno={v > 0} />
                            {nombreHab(h)}
                          </li>
                        ))}
                    </ul>
                    <p>
                      Lleva {arq.inventario.map((o) => o.nombre.toLocaleLowerCase("es")).join(", ")} y {arq.monedas} coronas.
                    </p>
                  </div>
                )}
              </>
            ) : (
              <p>Este mundo usa las reglas de votos y atributos. Los repartes en el paso siguiente.</p>
            )}
          </section>
        )}

        {paso === 1 && (
          <section>
            <h2>¿Quién es?</h2>
            <div className="nombre-escudo">
              <Emblema nombre={nombre || "?"} figura={esD20 ? FIGURA_ARQUETIPO[arquetipo] : undefined} />
              <label className="campo" htmlFor="nombre">
                Nombre
                <span className="con-boton">
                  <input id="nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={80} autoComplete="off" />
                  <button type="button" className="redondo" aria-label="Sugerir un nombre" onClick={() => setNombre(otro(mundo.nombres ?? [], nombre) ?? nombre)}>
                    <Icono n="azar" />
                  </button>
                </span>
              </label>
            </div>
            <label className="campo" htmlFor="aspecto">
              Aspecto y carácter
              <span className="con-boton">
                <textarea id="aspecto" value={descripcion} onChange={(e) => setDescripcion(e.target.value)} rows={3} maxLength={1000} placeholder="Cómo es y cómo trata a la gente" />
                <button type="button" className="redondo" aria-label="Sugerir un aspecto" onClick={() => setDescripcion(otro(ASPECTOS, descripcion) ?? "")}>
                  <Icono n="azar" />
                </button>
              </span>
            </label>
            <label className="campo" htmlFor="trasfondo">
              De dónde viene
              <span className="con-boton">
                <textarea id="trasfondo" value={trasfondo} onChange={(e) => setTrasfondo(e.target.value)} rows={4} maxLength={2000} placeholder="Qué dejó atrás, qué busca, a quién le debe algo" />
                <button type="button" className="redondo" aria-label="Sugerir un pasado" onClick={() => setTrasfondo(otro(esD20 ? (TRASFONDOS[arquetipo] ?? []) : Object.values(TRASFONDOS).flat(), trasfondo) ?? "")}>
                  <Icono n="azar" />
                </button>
              </span>
              <small>El director lo usará: aquí nacen los enemigos y las deudas.</small>
            </label>
            {!esD20 && (
              <>
                <div className="atributos">
                  {ATRIBUTOS.map((a) => (
                    <label key={a} className="campo" htmlFor={`atr-${a}`}>
                      {NOMBRE_ATRIBUTO[a]}
                      <select id={`atr-${a}`} value={atributos[a]} onChange={(e) => setAtributos({ ...atributos, [a]: Number(e.target.value) })}>
                        {[1, 2, 3].map((n) => (
                          <option key={n}>{n}</option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
                <label className="campo" htmlFor="voto">
                  Voto inicial
                  <input id="voto" value={voto} onChange={(e) => setVoto(e.target.value)} maxLength={200} placeholder="Encontrar a mi hermano desaparecido" />
                </label>
              </>
            )}
          </section>
        )}

        {paso === 2 && (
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
              <input id="tono" value={tonoLibre} onChange={(e) => setTonoLibre(e.target.value)} maxLength={160} placeholder="Investigar sin prisa, pocos combates" />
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
              <input id="lineas" value={lineas} onChange={(e) => setLineas(e.target.value)} maxLength={500} placeholder="Temas que no quieres en la historia" />
            </label>
            <label className="campo" htmlFor="velos">
              Que ocurra sin contarse
              <input id="velos" value={velos} onChange={(e) => setVelos(e.target.value)} maxLength={500} placeholder="Temas que pueden pasar, pero sin detalle" />
            </label>
            {config && <Elegir titulo="Quién narra" valor={modelo} opciones={config.modelos.map((m) => [m.id, m.nombre])} alCambiar={setModelo} />}
            <p className="ayuda">{NOTA_MODELO[modelo]} Se puede cambiar en cualquier momento.</p>
            <label className="campo" htmlFor="titulo">
              Título de la historia
              <input id="titulo" value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={120} placeholder={`La historia de ${nombre || "…"}`} />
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
            {paso === 0 ? `Seguir${arq && esD20 ? ` como ${arq.nombre.toLocaleLowerCase("es")}` : ""}` : paso === 1 ? "Seguir" : enviando ? "Abriendo la puerta…" : "Empezar la historia"}
          </button>
        </footer>
      </form>
    </div>
  );
}
