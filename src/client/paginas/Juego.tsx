import { useEffect, useRef, useState } from "react";
import { api, jugarTurno } from "../api";
import { NOMBRE_ATRIBUTO, NOMBRE_GRADO, miles, usd } from "../formato";
import type { CambioTurno, Config, Ficha, Partida, ResultadoMecanico, ResultadoTurno, UsoTurno } from "../tipos";

interface TurnoEnCurso {
  accion: string;
  texto: string;
  tiradas: ResultadoMecanico[];
  cambios: CambioTurno[];
  avisos: string[];
}

export function Juego({ id, ir }: { id: string; ir: (r: string) => void }) {
  const [partida, setPartida] = useState<Partida | null>(null);
  const [config, setConfig] = useState<Config | null>(null);
  const [accion, setAccion] = useState("");
  const [enCurso, setEnCurso] = useState<TurnoEnCurso | null>(null);
  const [ultimoUso, setUltimoUso] = useState<UsoTurno | null>(null);
  const [costeMes, setCosteMes] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [verFicha, setVerFicha] = useState(false);
  const finRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api.get<Partida>(`/api/campanas/${id}`).then(setPartida).catch((e) => setError(e.message));
    api.get<Config>("/api/config").then((c) => {
      setConfig(c);
      setCosteMes(c.costeMes);
    });
  }, [id]);

  useEffect(() => {
    finRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [partida?.turnos.length, enCurso?.texto.length]);

  if (error && !partida) return <p className="error">{error}</p>;
  if (!partida) return <p className="centro">Cargando partida…</p>;

  const enviar = async (e?: React.FormEvent, propuesta?: string) => {
    e?.preventDefault();
    const texto = (propuesta ?? accion).trim();
    if (!texto || enCurso) return;
    setError("");
    setAccion("");
    const actual: TurnoEnCurso = { accion: texto, texto: "", tiradas: [], cambios: [], avisos: [] };
    setEnCurso({ ...actual });
    let terminado = false;
    try {
      await jugarTurno(id, texto, ({ evento, datos }) => {
        const d = datos as Record<string, unknown>;
        if (evento === "texto") actual.texto += d.texto as string;
        else if (evento === "tirada") actual.tiradas.push(d.resultado as ResultadoMecanico);
        else if (evento === "cambio") actual.cambios.push(d as unknown as CambioTurno);
        else if (evento === "aviso") actual.avisos.push(d.mensaje as string);
        else if (evento === "fin") {
          terminado = true;
          const r = d.resultado as ResultadoTurno;
          setUltimoUso(r.uso);
          setCosteMes(r.costeMes);
          setPartida(d.partida as Partida);
          setEnCurso(null);
          return;
        } else if (evento === "error") {
          terminado = true;
          setError(d.mensaje as string);
          setAccion(texto);
          setEnCurso(null);
          return;
        }
        setEnCurso({ ...actual });
      });
      if (!terminado) {
        setError("Se cortó la conexión antes de terminar el turno. Recarga la página para ver si se guardó.");
        setEnCurso(null);
      }
    } catch (err) {
      setError((err as Error).message);
      setAccion(texto);
      setEnCurso(null);
    }
  };

  const deshacer = async () => {
    if (!confirm("¿Deshacer el último turno? Se borra la narración y se restaura la ficha anterior.")) return;
    try {
      setPartida(await api.post<Partida>(`/api/campanas/${id}/deshacer`));
      setUltimoUso(null);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const cambiarModelo = async (modelo: string) => {
    await api.patch(`/api/campanas/${id}`, { modelo });
    setPartida({ ...partida, campana: { ...partida.campana, modelo_narrador: modelo } });
  };

  const { campana, personaje, turnos } = partida;
  const opciones = enCurso ? [] : (campana.estado_mundo.opciones ?? []);

  return (
    <div className="juego">
      <section className="relato">
        <div className="fila-titulo">
          <h1>{campana.titulo}</h1>
          <button className="enlace solo-movil" onClick={() => setVerFicha(!verFicha)}>
            {verFicha ? "Ocultar ficha" : "Ver ficha"}
          </button>
        </div>
        <article className="narracion inicio">
          {campana.mundo.inicio.split("\n").map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </article>
        {turnos.map((t) => (
          <article key={t.numero} className="turno">
            <p className="accion">› {t.accion_jugador}</p>
            {t.mecanica.map((m, i) => (
              <Tirada key={i} r={m} />
            ))}
            <Narracion texto={t.narracion} />
            {t.cambios.map((c, i) => (
              <Cambio key={i} c={c} />
            ))}
            <p className="coste-turno">
              Turno {t.numero} · {usd(t.coste_usd)}
            </p>
          </article>
        ))}
        {enCurso && (
          <article className="turno en-curso">
            <p className="accion">› {enCurso.accion}</p>
            {enCurso.tiradas.map((m, i) => (
              <Tirada key={i} r={m} />
            ))}
            <Narracion texto={enCurso.texto || "…"} />
            {enCurso.cambios.map((c, i) => (
              <Cambio key={i} c={c} />
            ))}
            {enCurso.avisos.map((a, i) => (
              <p key={i} className="aviso">
                {a}
              </p>
            ))}
          </article>
        )}
        {error && <p className="error">{error}</p>}
        {opciones.length > 0 && (
          <div className="opciones">
            {opciones.map((o, i) => (
              <button key={i} className="opcion" onClick={() => void enviar(undefined, o.replace(/\s*\([^)]*\)\s*$/, ""))}>
                {o}
              </button>
            ))}
          </div>
        )}
        <div ref={finRef} />
        <form className="entrada" onSubmit={enviar}>
          <textarea
            value={accion}
            onChange={(e) => setAccion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
            placeholder={opciones.length ? "Elige una opción o escribe lo que quieras hacer" : "¿Qué haces?"}
            rows={2}
            disabled={!!enCurso}
          />
          <button type="submit" disabled={!!enCurso || !accion.trim()}>
            {enCurso ? "…" : "Actuar"}
          </button>
        </form>
        <div className="barra-coste">
          {ultimoUso ? (
            <span title={`${ultimoUso.llamadas} llamadas a la API`}>
              Último turno: {miles(ultimoUso.input)} entrada · {miles(ultimoUso.cacheRead)} de caché · {miles(ultimoUso.cacheWrite)} escritos en caché ·{" "}
              {miles(ultimoUso.output)} salida → <strong>{usd(ultimoUso.costeUsd)}</strong>
            </span>
          ) : (
            <span>El coste de cada turno aparecerá aquí.</span>
          )}
          <span>
            Campaña: <strong>{usd(partida.costeCampana)}</strong>
            {costeMes !== null && <> · Mes: {usd(costeMes)}</>}
          </span>
        </div>
      </section>

      <aside className={`lateral ${verFicha ? "visible" : ""}`}>
        <h2>{personaje.nombre}</h2>
        <FichaVista f={personaje.ficha as Ficha} />
        <h3>Lugar</h3>
        <p>{campana.estado_mundo.lugar_actual}</p>
        {campana.estado_mundo.relojes.length > 0 && (
          <>
            <h3>Relojes</h3>
            {campana.estado_mundo.relojes.map((r) => (
              <p key={r.nombre} className="reloj">
                {r.nombre}: {"●".repeat(r.segmentos)}
                {"○".repeat(Math.max(0, r.total - r.segmentos))}
              </p>
            ))}
          </>
        )}
        {partida.pnjs.length > 0 && (
          <>
            <h3>Personajes conocidos</h3>
            <ul className="pnjs">
              {partida.pnjs.map((p) => (
                <li key={p.id} title={p.descripcion}>
                  <strong>{p.nombre}</strong> · {p.actitud}
                  {p.estado && p.estado !== "vivo" ? ` · ${p.estado}` : ""}
                </li>
              ))}
            </ul>
          </>
        )}
        <h3>Narrador</h3>
        <select value={campana.modelo_narrador} onChange={(e) => cambiarModelo(e.target.value)} disabled={!!enCurso}>
          {config?.modelos.map((m) => (
            <option key={m.id} value={m.id}>
              {m.nombre}
            </option>
          ))}
        </select>
        {config?.djSimulado && <p className="nota">Modo DJ simulado: no se usa la API.</p>}
        <div className="acciones-lateral">
          <button className="secundario" onClick={deshacer} disabled={!!enCurso || turnos.length === 0}>
            Deshacer último turno
          </button>
          <button className="enlace" onClick={() => ir("/")}>
            Volver a campañas
          </button>
        </div>
      </aside>
    </div>
  );
}

function Narracion({ texto }: { texto: string }) {
  return (
    <div className="narracion">
      {texto
        .split(/\n{2,}/)
        .filter((p) => p.trim())
        .map((p, i) => (
          <p key={i}>{p}</p>
        ))}
    </div>
  );
}

function Tirada({ r }: { r: ResultadoMecanico }) {
  const d = r.dados;
  return (
    <div className={`tirada ${r.grado}`}>
      <strong>{r.nombreMovimiento}</strong>
      {r.atributo && <> + {NOMBRE_ATRIBUTO[r.atributo] ?? r.atributo}</>}
      {": "}
      {r.tipo === "accion" ? (
        <>
          d6 {d.accion}
          {d.impulsoCancela && " (anulado por impulso)"} → {d.puntuacion}
        </>
      ) : (
        <>progreso {d.puntuacion}</>
      )}{" "}
      contra {d.desafio[0]} y {d.desafio[1]} → <strong>{NOMBRE_GRADO[r.grado]}</strong>
      {r.giro && <em> · ¡dobles, giro!</em>}
    </div>
  );
}

function Cambio({ c }: { c: CambioTurno }) {
  return <p className={`cambio ${c.ok ? "" : "fallido"}`}>⚙ {c.mensaje}</p>;
}

function Barra({ nombre, valor, max, min = 0 }: { nombre: string; valor: number; max: number; min?: number }) {
  return (
    <div className="barra">
      <span>{nombre}</span>
      <meter min={min} max={max} value={valor} />
      <span>{valor}</span>
    </div>
  );
}

function FichaVista({ f }: { f: Ficha }) {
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
