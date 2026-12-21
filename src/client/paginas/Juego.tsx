import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { luzDeMomento } from "../../comun/escenas";
import { api, jugarTurno } from "../api";
import { Estampa } from "../arte/Estampa";
import { Ajustes } from "../comp/Ajustes";
import { Cambios } from "../comp/Cambios";
import { Cuaderno, Pestanas, reglasD20, Vida, type Pestana } from "../comp/Cuaderno";
import { Dado20, Icono } from "../comp/Iconos";
import { Opciones } from "../comp/Opciones";
import { TiradaDado } from "../dado/TiradaDado";
import { mayuscula, NOMBRE_GRADO, sig, TONO_GRADO, usd } from "../formato";
import { usarLuz } from "../luz";
import type { CambioTurno, Config, DadosD20, Escenario, Ficha, FichaD20, Opcion, Partida, ResultadoMecanico, ResultadoTurno, Turno, UsoTurno } from "../tipos";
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
const PAGINA = 15;

/** Pestañas del cuaderno en las que ha pasado algo este turno. */
function novedadesDe(cambios: CambioTurno[]): string[] {
  const s = new Set<string>();
  for (const c of cambios) {
    if (!c.ok) continue;
    if (c.herramienta === "actualizar_pnj") s.add("personas");
    if (c.herramienta === "gestionar_mision") s.add("misiones");
    if (c.herramienta === "gestionar_objeto") s.add("mochila");
  }
  return [...s];
}

export function Juego({ id, ir }: { id: string; ir: (r: string) => void }) {
  const [partida, setPartida] = useState<Partida | null>(null);
  const [config, setConfig] = useState<Config | null>(null);
  const [accion, setAccion] = useState("");
  const [enCurso, setEnCurso] = useState<TurnoEnCurso | null>(null);
  const [ultimoUso, setUltimoUso] = useState<UsoTurno | null>(null);
  const [costeMes, setCosteMes] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [nombresHab, setNombresHab] = useState<Record<string, string>>({});
  const [pestana, setPestana] = useState<Pestana | null>(null);
  const [persona, setPersona] = useState<string | null>(null);
  const [novedades, setNovedades] = useState<Set<string>>(new Set());
  const [ajustes, setAjustes] = useState(false);
  const [visibles, setVisibles] = useState(PAGINA);
  // Dado: cola de tiradas por enseñar y texto congelado mientras tanto.
  const [colaDado, setColaDado] = useState<ResultadoMecanico[]>([]);
  const [congelado, setCongelado] = useState<number | null>(null);
  const finPendiente = useRef<(() => void) | null>(null);
  const dadosPendientes = useRef(0);
  const actualRef = useRef<HTMLElement>(null);
  const entrada = useRef<HTMLTextAreaElement>(null);
  const colocado = useRef(false);

  useEffect(() => {
    api.get<Partida>(`/api/campanas/${id}`).then(setPartida).catch((e) => setError(e.message));
    void api.get<Config>("/api/config").then((c) => {
      setConfig(c);
      setCosteMes(c.costeMes);
    });
    void reglasD20().then((r) => setNombresHab(Object.fromEntries(r.habilidades.map((h) => [h.id, h.nombre]))));
  }, [id]);

  // Al abrir, la lectura empieza en el último turno, no al final de la página.
  useLayoutEffect(() => {
    if (!partida || colocado.current) return;
    colocado.current = true;
    if (partida.turnos.length) actualRef.current?.scrollIntoView({ block: "start" });
  }, [partida]);

  // Al actuar, el turno nuevo sube arriba y el texto se lee sin que la página salte.
  const jugando = enCurso !== null;
  useEffect(() => {
    if (jugando) actualRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [jugando]);

  const luz = luzDeMomento(partida?.campana.estado_mundo.momento);
  usarLuz(partida ? luz : null);

  const abrirPersona = useCallback((pid: string) => {
    setPersona(pid);
    setPestana("personas");
  }, []);
  const resaltar = useMemo(
    () =>
      crearResaltador(
        {
          pj: partida?.personaje.nombre ?? "",
          pnjs: partida?.pnjs ?? [],
          lugares: [...(partida?.campana.mundo.lugares ?? []), ...(partida?.campana.mundo.facciones ?? [])],
        },
        (p) => abrirPersona(p.id),
      ),
    [partida, abrirPersona],
  );

  if (error && !partida)
    return (
      <div className="hueco-pagina">
        <p>No se ha podido abrir la historia. {error}</p>
        <button className="boton" onClick={() => ir("/")}>
          Volver al inicio
        </button>
      </div>
    );
  if (!partida) return <div className="hueco-pagina cargando">Abriendo la historia…</div>;

  const { campana, personaje, turnos } = partida;
  const { mundo, estado_mundo: est } = campana;
  const esD20 = campana.sistema_id === "d20";
  const fichaD20 = esD20 ? (personaje.ficha as FichaD20) : null;
  const opciones = enCurso ? [] : (est.opciones ?? []).map(normOpcion);
  const presentes = partida.pnjs.filter((p) => p.presente);

  const cambiarPestana = (p: Pestana | null) => {
    setPestana(p);
    setPersona(null);
    if (p) setNovedades((n) => new Set([...n].filter((x) => x !== p)));
  };

  const proponer = (texto: string) => {
    setPestana(null);
    setAccion(texto);
    requestAnimationFrame(() => {
      const t = entrada.current;
      t?.scrollIntoView({ block: "center", behavior: "smooth" });
      t?.focus({ preventScroll: true });
      t?.setSelectionRange(texto.length, texto.length);
    });
  };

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

  const enviar = async (bruto: string, opcion: number | null = null) => {
    const texto = bruto.trim();
    if (!texto || enCurso) return;
    setError("");
    setAccion("");
    setPestana(null);
    entrada.current?.blur();
    const actual: TurnoEnCurso = { accion: texto, texto: "", tiradas: [], cambios: [], avisos: [] };
    setEnCurso({ ...actual });
    let terminado = false;
    const aplicarFin = (f: () => void) => {
      if (dadosPendientes.current > 0) finPendiente.current = f;
      else f();
    };
    const fallar = (mensaje: string) =>
      aplicarFin(() => {
        setError(mensaje);
        setAccion(texto);
        setEnCurso(null);
      });
    try {
      await jugarTurno(id, texto, opcion, ({ evento, datos }) => {
        const d = datos as Record<string, unknown>;
        if (evento === "texto") actual.texto += d.texto as string;
        else if (evento === "tirada") {
          const r = d.resultado as ResultadoMecanico;
          actual.tiradas.push(r);
          if (r.sistema === "d20") {
            dadosPendientes.current++;
            const corte = actual.texto.length;
            setCongelado((c) => c ?? corte);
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
            setNovedades((n) => new Set([...n, ...novedadesDe(actual.cambios)]));
            setEnCurso(null);
          });
          return;
        } else if (evento === "error") {
          terminado = true;
          fallar(d.mensaje as string);
          return;
        }
        setEnCurso({ ...actual });
      });
      if (!terminado) fallar("Se cortó la conexión antes de terminar. Recarga la página: puede que el turno se haya guardado.");
    } catch (err) {
      fallar((err as Error).message);
    }
  };

  const deshacer = async () => {
    setAjustes(false);
    try {
      setPartida(await api.post<Partida>(`/api/campanas/${id}/deshacer`));
      setUltimoUso(null);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const cambiarModelo = async (modelo: string) => {
    try {
      await api.patch(`/api/campanas/${id}`, { modelo });
      setPartida({ ...partida, campana: { ...campana, modelo_narrador: modelo } });
    } catch (err) {
      setError((err as Error).message);
    }
  };

  // Una lámina cada vez que se cambia de sitio o de luz.
  const cambiaDeSitio = (t: Turno, i: number): Escenario | null => {
    const e = t.escenario;
    if (!e?.lugar) return null;
    const p = i > 0 ? turnos[i - 1]!.escenario : mundo.inicial;
    return !p?.lugar || p.lugar !== e.lugar || luzDeMomento(p.momento) !== luzDeMomento(e.momento) ? e : null;
  };
  const desde = Math.max(0, turnos.length - visibles);
  const ultimoSitio = turnos.reduce((n, t, i) => (cambiaDeSitio(t, i) ? i : n), -1);

  return (
    <div className={`juego ${pestana ? "con-cuaderno" : ""}`}>
      <aside className="lamina">
        <Estampa viva escena={est.escena} luz={luz} semilla={est.lugar_actual} nieve={mundo.nieve} />
        <a className="volver" href="#/">
          <Icono n="atras" /> La Taberna
        </a>
        <div className="lamina-pie">
          <p>
            {mundo.nombre}, {est.momento}
          </p>
          <h1>{est.lugar_actual}</h1>
          {presentes.length > 0 && (
            <p className="presentes">
              Aquí:{" "}
              {presentes.map((p, i) => (
                <span key={p.id}>
                  {i > 0 && ", "}
                  <button type="button" onClick={() => abrirPersona(p.id)}>
                    {p.nombre}
                  </button>
                </span>
              ))}
            </p>
          )}
        </div>
      </aside>

      <header className="barra">
        <a className="redondo" href="#/" aria-label="Volver al inicio">
          <Icono n="atras" />
        </a>
        <p>
          <b>{est.lugar_actual}</b>
          <small>{mayuscula(est.momento ?? "")}</small>
        </p>
        {fichaD20 && <Vida corta v={fichaD20.vida} max={fichaD20.vidaMax} />}
        <button type="button" className="redondo" aria-label="Ajustes" onClick={() => setAjustes(true)}>
          <Icono n="ajustes" />
        </button>
      </header>

      <main className="relato">
        {desde > 0 ? (
          <button type="button" className="boton menor anteriores" onClick={() => setVisibles((v) => v + PAGINA * 2)}>
            Leer lo anterior
          </button>
        ) : (
          <>
            <Lamina e={mundo.inicial} nieve={mundo.nieve} actual={ultimoSitio < 0} />
            <Narracion texto={mundo.inicio} resaltar={resaltar} />
          </>
        )}

        {turnos.slice(desde).map((t, k) => {
          const i = desde + k;
          const sitio = cambiaDeSitio(t, i);
          return (
            <article key={t.numero} className="turno" ref={!enCurso && i === turnos.length - 1 ? actualRef : undefined}>
              <Accion texto={t.accion_jugador} tiradas={t.mecanica} />
              <Narracion texto={t.narracion} resaltar={resaltar} />
              <Cambios cambios={t.cambios} />
              {sitio && <Lamina e={sitio} nieve={mundo.nieve} actual={i === ultimoSitio} />}
            </article>
          );
        })}

        {enCurso && (
          <article className="turno en-curso" ref={actualRef}>
            <Accion texto={enCurso.accion} tiradas={enCurso.tiradas.filter((r) => r.sistema !== "d20" || !colaDado.includes(r))} />
            <Narracion texto={enCurso.texto.slice(0, congelado ?? undefined)} resaltar={resaltar} />
            {congelado === null && (
              <>
                <p className="escribiendo" role="status">
                  <i />
                  <span className="oculto">El director está narrando</span>
                </p>
                <Cambios cambios={enCurso.cambios} />
              </>
            )}
            {enCurso.avisos.map((a, i) => (
              <p key={i} className="aviso">
                {a}
              </p>
            ))}
          </article>
        )}

        {error && (
          <p className="aviso t-mal" role="alert">
            {error}
          </p>
        )}

        {!enCurso && (
          <section className="decidir" aria-label="Qué hacer ahora">
            {opciones.length > 0 && <Opciones opciones={opciones} ficha={fichaD20} pnjs={partida.pnjs} nombres={nombresHab} alElegir={(o, i) => void enviar(o.texto, i)} />}
            <form
              className="entrada"
              onSubmit={(e) => {
                e.preventDefault();
                void enviar(accion);
              }}
            >
              <textarea
                ref={entrada}
                id="accion"
                value={accion}
                onChange={(e) => setAccion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    e.currentTarget.form?.requestSubmit();
                  }
                }}
                aria-label="Escribe lo que hace tu personaje"
                placeholder={opciones.length ? `O cuenta tú qué hace ${personaje.nombre}` : `¿Qué hace ${personaje.nombre}?`}
                rows={1}
                maxLength={2000}
              />
              <button type="submit" className="redondo lleno" disabled={!accion.trim()} aria-label="Enviar">
                <Icono n="enviar" />
              </button>
            </form>
            <p className="coste">
              {ultimoUso && <>Este turno, {usd(ultimoUso.costeUsd)}. </>}La historia lleva {usd(partida.costeCampana)}.
            </p>
          </section>
        )}
      </main>

      <aside className="cuaderno" aria-label="Cuaderno">
        {fichaD20 && <Pestanas activa={pestana ?? "personas"} novedades={novedades} alCambiar={cambiarPestana} />}
        <button type="button" className="redondo cerrar-cuaderno" aria-label="Volver a la historia" onClick={() => cambiarPestana(null)}>
          <Icono n="cerrar" />
        </button>
        <div className="cuaderno-dentro">
          {fichaD20 ? (
            <Cuaderno nombre={personaje.nombre} f={fichaD20} pnjs={partida.pnjs} lugar={est.lugar_actual} pestana={pestana ?? "personas"} persona={persona} alProponer={proponer} />
          ) : (
            <>
              <h2>{personaje.nombre}</h2>
              <FichaIronsworn f={personaje.ficha as Ficha} />
            </>
          )}
        </div>
        <button type="button" className="abrir-ajustes" onClick={() => setAjustes(true)}>
          <Icono n="ajustes" /> Ajustes y gasto
        </button>
      </aside>

      {fichaD20 ? (
        <Pestanas historia activa={pestana} novedades={novedades} alCambiar={cambiarPestana} />
      ) : (
        <nav className="pestanas abajo">
          <button type="button" aria-current={!pestana} onClick={() => setPestana(null)}>
            <Icono n="historia" /> Historia
          </button>
          <button type="button" aria-current={!!pestana} onClick={() => setPestana("personas")}>
            <Icono n="personas" /> Ficha
          </button>
        </nav>
      )}

      {ajustes && (
        <Ajustes
          config={config}
          modelo={campana.modelo_narrador}
          uso={ultimoUso}
          costeCampana={partida.costeCampana}
          costeMes={costeMes}
          hayTurnos={turnos.length > 0}
          ocupado={!!enCurso}
          alModelo={(m) => void cambiarModelo(m)}
          alDeshacer={() => void deshacer()}
          alCerrar={() => setAjustes(false)}
        />
      )}
      {colaDado[0] && <TiradaDado key={`${turnos.length}-${enCurso?.tiradas.indexOf(colaDado[0]) ?? 0}`} r={colaDado[0]} luz={luz} alTerminar={terminarDado} />}
    </div>
  );
}

function Lamina({ e, nieve, actual }: { e: Escenario; nieve: boolean; actual: boolean }) {
  const luz = luzDeMomento(e.momento);
  return (
    <header className={`lamina-flujo ${actual ? "actual" : ""}`}>
      <Estampa borde escena={e.escena ?? "camino"} luz={luz} semilla={e.lugar ?? ""} nieve={nieve} />
      <h2>{e.lugar}</h2>
      <p>{mayuscula(e.momento ?? "")}</p>
    </header>
  );
}

function Accion({ texto, tiradas }: { texto: string; tiradas: ResultadoMecanico[] }) {
  return (
    <div className="accion">
      <p>{texto}</p>
      {tiradas.map((r, i) => (
        <Tirada key={i} r={r} />
      ))}
    </div>
  );
}

function Tirada({ r }: { r: ResultadoMecanico }) {
  const tono = TONO_GRADO[r.grado] ?? "medio";
  if (r.sistema === "d20") {
    const d = r.dados as unknown as DadosD20;
    return (
      <div className={`tirada t-${tono}`}>
        <Dado20 valor={d.d20} lleno />
        <span>
          <b>{NOMBRE_GRADO[r.grado]}</b>
          <small>
            {r.nombreMovimiento}: {d.d20} {sig(d.modificador)}
            {d.confianza ? ` ${sig(d.confianza)}` : ""}
            {d.bonificacion ? ` ${sig(d.bonificacion)}` : ""} = {d.total}, hacía falta {d.cd}
          </small>
        </span>
      </div>
    );
  }
  const d = r.dados as Record<string, unknown>;
  const des = d.desafio as number[] | undefined;
  return (
    <div className={`tirada t-${tono}`}>
      <Dado20 valor={String(d.puntuacion)} lleno />
      <span>
        <b>{NOMBRE_GRADO[r.grado]}</b>
        <small>
          {r.nombreMovimiento}: {String(d.puntuacion)} contra {des?.[0]} y {des?.[1]}
        </small>
      </span>
    </div>
  );
}
