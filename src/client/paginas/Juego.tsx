import { useEffect, useMemo, useRef, useState } from "react";
import { api, jugarTurno } from "../api";
import { TiradaDado } from "../dado/TiradaDado";
import { NOMBRE_DIFICULTAD, NOMBRE_GRADO, miles, sig, usd } from "../formato";
import type { CambioTurno, Config, Ficha, FichaD20, Opcion, Partida, ResultadoMecanico, ResultadoTurno, Turno, UsoTurno } from "../tipos";
import { FichaD20Vista, reglasD20 } from "./FichaD20";
import { FichaIronsworn } from "./FichaIronsworn";
import { crearResaltador, Narracion } from "./Narracion";

interface TurnoEnCurso {
  accion: string;
  texto: string;
  tiradas: ResultadoMecanico[];
  cambios: CambioTurno[];
  avisos: string[];
}

const normOpcion = (o: Opcion | string): Opcion => (typeof o === "string" ? { texto: o, habilidad: null, dificultad: null } : o);

export function Juego({ id, ir }: { id: string; ir: (r: string) => void }) {
  const [partida, setPartida] = useState<Partida | null>(null);
  const [config, setConfig] = useState<Config | null>(null);
  const [accion, setAccion] = useState("");
  const [enCurso, setEnCurso] = useState<TurnoEnCurso | null>(null);
  const [ultimoUso, setUltimoUso] = useState<UsoTurno | null>(null);
  const [costeMes, setCosteMes] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [verFicha, setVerFicha] = useState(false);
  const [nombresHab, setNombresHab] = useState<Record<string, string>>({});
  // Dado: cola de tiradas por animar y texto congelado mientras rueda.
  const [colaDado, setColaDado] = useState<ResultadoMecanico[]>([]);
  const [congelado, setCongelado] = useState<number | null>(null);
  const finPendiente = useRef<(() => void) | null>(null);
  const dadosPendientes = useRef(0);
  const finRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api.get<Partida>(`/api/campanas/${id}`).then(setPartida).catch((e) => setError(e.message));
    api.get<Config>("/api/config").then((c) => {
      setConfig(c);
      setCosteMes(c.costeMes);
    });
    void reglasD20().then((r) => setNombresHab(Object.fromEntries(r.habilidades.map((h) => [h.id, h.nombre]))));
  }, [id]);

  useEffect(() => {
    finRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [partida?.turnos.length, enCurso?.texto.length, congelado, enCurso?.tiradas.length]);

  const resaltar = useMemo(
    () =>
      crearResaltador({
        pj: partida?.personaje.nombre ?? "",
        pnjs: partida?.pnjs.map((p) => p.nombre) ?? [],
        lugares: [...(partida?.campana.mundo.lugares ?? []), ...(partida?.campana.mundo.facciones ?? [])],
      }),
    [partida],
  );

  if (error && !partida) return <p className="error">{error}</p>;
  if (!partida) return <p className="centro">Cargando partida…</p>;

  const esD20 = partida.campana.sistema_id === "d20";
  const ficha = partida.personaje.ficha;

  const terminarDado = () => {
    dadosPendientes.current = Math.max(0, dadosPendientes.current - 1);
    setColaDado((c) => c.slice(1));
    if (dadosPendientes.current === 0) {
      setCongelado(null);
      const f = finPendiente.current;
      finPendiente.current = null;
      f?.();
    }
  };

  const enviar = async (e?: React.FormEvent, propuesta?: string) => {
    e?.preventDefault();
    const texto = (propuesta ?? accion).trim();
    if (!texto || enCurso) return;
    setError("");
    setAccion("");
    const actual: TurnoEnCurso = { accion: texto, texto: "", tiradas: [], cambios: [], avisos: [] };
    setEnCurso({ ...actual });
    let terminado = false;
    const aplicarFin = (f: () => void) => {
      if (dadosPendientes.current > 0) finPendiente.current = f;
      else f();
    };
    try {
      await jugarTurno(id, texto, ({ evento, datos }) => {
        const d = datos as Record<string, unknown>;
        if (evento === "texto") actual.texto += d.texto as string;
        else if (evento === "tirada") {
          const r = d.resultado as ResultadoMecanico;
          actual.tiradas.push(r);
          if (r.sistema === "d20") {
            dadosPendientes.current++;
            setCongelado((c) => c ?? actual.texto.length);
            setColaDado((c) => [...c, r]);
          }
        } else if (evento === "cambio") actual.cambios.push(d as unknown as CambioTurno);
        else if (evento === "aviso") actual.avisos.push(d.mensaje as string);
        else if (evento === "fin") {
          terminado = true;
          const r = d.resultado as ResultadoTurno;
          aplicarFin(() => {
            setUltimoUso(r.uso);
            setCosteMes(r.costeMes);
            setPartida(d.partida as Partida);
            setEnCurso(null);
          });
          return;
        } else if (evento === "error") {
          terminado = true;
          aplicarFin(() => {
            setError(d.mensaje as string);
            setAccion(texto);
            setEnCurso(null);
          });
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
  const opciones = enCurso ? [] : (campana.estado_mundo.opciones ?? []).map(normOpcion);
  const modHab = (h: string | null) => (h && esD20 ? ((ficha as FichaD20).habilidades?.[h]?.mod ?? 0) : null);

  let escenarioPrevio = "";
  const cabecera = (t: Turno) => {
    const e = t.escenario ?? {};
    const clave = `${e.lugar ?? ""}|${e.momento ?? ""}`;
    if (!e.lugar || clave === escenarioPrevio) return null;
    escenarioPrevio = clave;
    return <CabeceraEscena mundo={campana.mundo.nombre} lugar={e.lugar} momento={e.momento} />;
  };

  return (
    <div className="juego">
      <section className="relato">
        <div className="barra-juego">
          <h1>{campana.titulo}</h1>
          <button className="secundario solo-movil" onClick={() => setVerFicha(!verFicha)}>
            {verFicha ? "Cerrar ficha" : "Ficha"}
          </button>
        </div>

        <CabeceraEscena mundo={campana.mundo.nombre} lugar={campana.estado_mundo.lugares_visitados?.[0] ?? ""} momento={undefined} />
        <Narracion texto={campana.mundo.inicio} resaltar={resaltar} clase="inicio" />

        {turnos.map((t) => (
          <article key={t.numero} className="turno">
            <AccionJugador nombre={personaje.nombre} texto={t.accion_jugador} tiradas={t.mecanica} />
            {cabecera(t)}
            <Narracion texto={t.narracion} resaltar={resaltar} />
            <Cambios cambios={t.cambios} />
          </article>
        ))}

        {enCurso && (
          <article className="turno en-curso">
            <AccionJugador
              nombre={personaje.nombre}
              texto={enCurso.accion}
              tiradas={enCurso.tiradas.filter((r) => r.sistema !== "d20" || !colaDado.includes(r))}
            />
            <Narracion texto={enCurso.texto.slice(0, congelado ?? undefined) || "…"} resaltar={resaltar} />
            {congelado === null && <Cambios cambios={enCurso.cambios} />}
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
            {opciones.map((o, i) => {
              const mod = modHab(o.habilidad);
              const dif = o.dificultad ? NOMBRE_DIFICULTAD[o.dificultad] : null;
              return (
                <button key={i} className="opcion" onClick={() => void enviar(undefined, o.texto)}>
                  <span>{o.texto}</span>
                  {o.habilidad && (
                    <span className="opcion-tirada">
                      🎲 {nombresHab[o.habilidad] ?? o.habilidad}
                      {mod !== null && ` ${sig(mod)}`}
                      {dif && ` · ${dif[0]} (${dif[1]})`}
                    </span>
                  )}
                </button>
              );
            })}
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
            placeholder={opciones.length ? "O escribe tu propia acción…" : "¿Qué hace tu personaje?"}
            rows={2}
            disabled={!!enCurso}
          />
          <button type="submit" disabled={!!enCurso || !accion.trim()} aria-label="Enviar">
            {enCurso ? "…" : "➤"}
          </button>
        </form>
        <div className="barra-coste">
          {ultimoUso ? (
            <span title={`${ultimoUso.llamadas} llamadas a la API`}>
              Último turno: {miles(ultimoUso.input)} entrada · {miles(ultimoUso.cacheRead)} de caché · {miles(ultimoUso.cacheWrite)} a caché ·{" "}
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
        {esD20 ? (
          <FichaD20Vista nombre={personaje.nombre} f={ficha as FichaD20} pnjs={partida.pnjs} />
        ) : (
          <>
            <h2>{personaje.nombre}</h2>
            <FichaIronsworn f={ficha as Ficha} />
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

      {colaDado[0] && <TiradaDado key={`${turnos.length}-${enCurso?.tiradas.indexOf(colaDado[0]) ?? 0}`} r={colaDado[0]} alTerminar={terminarDado} />}
    </div>
  );
}

function CabeceraEscena({ mundo, lugar, momento }: { mundo: string; lugar: string; momento?: string }) {
  return (
    <header className="cabecera-escena">
      <p>
        {mundo}
        {momento ? ` · ${momento}` : ""}
      </p>
      {lugar && <h2>{lugar}</h2>}
    </header>
  );
}

function AccionJugador({ nombre, texto, tiradas }: { nombre: string; texto: string; tiradas: unknown[] }) {
  const t = tiradas as ResultadoMecanico[];
  const ultima = t[t.length - 1];
  return (
    <div className="accion-jugador">
      <div className="accion-cabeza">
        <strong>{nombre}</strong>
        {ultima && <span className={`grado ${ultima.grado}`}>{NOMBRE_GRADO[ultima.grado] ?? ultima.grado}</span>}
      </div>
      <p>{texto}</p>
      {t.map((r, i) => (
        <Tirada key={i} r={r} />
      ))}
    </div>
  );
}

function Tirada({ r }: { r: ResultadoMecanico }) {
  const d = r.dados as Record<string, number | string | number[] | boolean>;
  if (r.sistema === "d20") {
    return (
      <div className={`tirada ${r.grado}`}>
        🎲 {r.nombreMovimiento}: {d.d20} {sig(Number(d.modificador))}
        {d.bonificacion ? ` ${sig(Number(d.bonificacion))}` : ""} = <strong>{d.total}</strong> contra {d.cd} ({d.dificultad})
      </div>
    );
  }
  const des = d.desafio as number[];
  return (
    <div className={`tirada ${r.grado}`}>
      {r.nombreMovimiento}: {String(d.puntuacion)} contra {des?.[0]} y {des?.[1]} → <strong>{NOMBRE_GRADO[r.grado]}</strong>
    </div>
  );
}

function Cambios({ cambios }: { cambios: unknown[] }) {
  const visibles = (cambios as CambioTurno[]).filter(
    (c) => c.ok && !["actualizar_pnj", "nuevo_lore", "consultar_oraculo", "cerrar_escena", "mover_a"].includes(c.herramienta),
  );
  if (!visibles.length) return null;
  return (
    <div className="cambios">
      {visibles.map((c, i) => (
        <span key={i} className="cambio">
          {c.mensaje.replace(/\s*\[aplicado automáticamente\]/, "")}
        </span>
      ))}
    </div>
  );
}
