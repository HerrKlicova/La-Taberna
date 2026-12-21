import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { luzDeMomento } from "../../comun/escenas";
import { NOMBRE_CAR } from "../../engine/srd5/datos/base";
import { puedeSubir, type Ficha5e } from "../../engine/srd5/ficha";
import type { Intencion } from "../../engine/srd5/intencion";
import { fuentesSalvacion, suma, type Mecanica, type Suceso, type Tirada } from "../../engine/srd5/tiradas";
import type { Cambio } from "../../engine/tipos";
import { api, jugarTurno, type PeticionTurno } from "../api";
import { Estampa } from "../arte/Estampa";
import { Ajustes } from "../comp/Ajustes";
import { Cambios } from "../comp/Cambios";
import { Combate } from "../comp/Combate";
import { Cuaderno, Pestanas, pestanasDe, Vida, type Pestana } from "../comp/Cuaderno";
import { Dado20, Icono } from "../comp/Iconos";
import { Opciones } from "../comp/Opciones";
import { SubirNivel } from "../comp/SubirNivel";
import { TiradaDado } from "../dado/TiradaDado";
import { mayuscula, minuscula, necesita, nombreDano, sig, usd, veredicto } from "../formato";
import { usarLuz } from "../luz";
import type { Config, Escenario, Partida, ResultadoTurno, TiradaAntigua, Turno, UsoTurno } from "../tipos";
import { crearResaltador, Narracion } from "./Narracion";

interface TurnoEnCurso {
  accion: string;
  texto: string;
  mecanica: Mecanica[];
  cambios: Cambio[];
  avisos: string[];
}

const PAGINA = 15;

/** Pestañas del cuaderno en las que ha pasado algo este turno. */
const PESTANA_DE: Record<string, Pestana> = { persona: "personas", mision: "misiones", objeto: "mochila", dinero: "mochila", condicion: "ficha", inspiracion: "ficha" };
const novedadesDe = (cambios: Cambio[]): string[] => cambios.map((c) => PESTANA_DE[c.tipo]).filter((x) => x !== undefined);

/** Primera tirada que el jugador aún no ha visto, desde `desde`. -1 si no queda ninguna. */
const tiradaPendiente = (m: Mecanica[], desde: number) => m.findIndex((x, i) => i >= desde && x.clase === "tirada");

export function Juego({ id, ir }: { id: string; ir: (r: string) => void }) {
  const [partida, setPartida] = useState<Partida | null>(null);
  const [config, setConfig] = useState<Config | null>(null);
  const [accion, setAccion] = useState("");
  const [enCurso, setEnCurso] = useState<TurnoEnCurso | null>(null);
  const [ultimoUso, setUltimoUso] = useState<UsoTurno | null>(null);
  const [costeMes, setCosteMes] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [pestana, setPestana] = useState<Pestana | null>(null);
  const [persona, setPersona] = useState<string | null>(null);
  const [novedades, setNovedades] = useState<Set<string>>(new Set());
  const [ajustes, setAjustes] = useState(false);
  const [visibles, setVisibles] = useState(PAGINA);
  const [subiendo, setSubiendo] = useState(false);
  const [inspirar, setInspirar] = useState(false);
  const [reacciones, setReacciones] = useState<string[]>(["escudo"]);
  // Cada tirada espera a que el jugador lance el dado: hasta entonces no se
  // enseña nada de lo que pasó después. `vistas` es por dónde va.
  const [vistas, setVistas] = useState(0);
  const vistasRef = useRef(0);
  const mecanicaRef = useRef<Mecanica[]>([]);
  const finPendiente = useRef<(() => void) | null>(null);
  const actualRef = useRef<HTMLElement>(null);
  const entrada = useRef<HTMLTextAreaElement>(null);
  const colocado = useRef(false);

  useEffect(() => {
    api.get<Partida>(`/api/campanas/${id}`).then(setPartida).catch((e) => setError(e.message));
    void api.get<Config>("/api/config").then((c) => {
      setConfig(c);
      setCosteMes(c.costeMes);
    });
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
  const ficha: Ficha5e | null = campana.vigente ? personaje.ficha : null;
  // En las partidas convertidas puede quedar alguna opción guardada como texto suelto.
  const opciones = enCurso || !ficha ? [] : est.opciones.map((o) => (typeof o === "string" ? { texto: o, habilidad: null, dificultad: null } : o));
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

  const verHasta = (n: number) => {
    vistasRef.current = n;
    setVistas(n);
    if (tiradaPendiente(mecanicaRef.current, n) >= 0) return;
    const f = finPendiente.current;
    finPendiente.current = null;
    f?.();
  };

  const enviar = async (bruto: string, extra: Pick<PeticionTurno, "opcion" | "intencion"> = {}) => {
    const texto = bruto.trim();
    if (!texto || enCurso) return;
    const escrito = accion;
    setError("");
    setAccion("");
    setPestana(null);
    entrada.current?.blur();
    const actual: TurnoEnCurso = { accion: texto, texto: "", mecanica: [], cambios: [], avisos: [] };
    mecanicaRef.current = actual.mecanica;
    vistasRef.current = 0;
    setVistas(0);
    setEnCurso({ ...actual });
    let terminado = false;
    const aplicarFin = (f: () => void) => {
      if (tiradaPendiente(actual.mecanica, vistasRef.current) >= 0) finPendiente.current = f;
      else f();
    };
    const fallar = (mensaje: string) =>
      aplicarFin(() => {
        setError(mensaje);
        setAccion(escrito);
        setEnCurso(null);
      });
    try {
      await jugarTurno(id, { accion: texto, ...extra, inspiracion: inspirar && !!ficha?.inspiracion, reacciones }, ({ evento, datos }) => {
        const d = datos as Record<string, unknown>;
        if (evento === "texto") actual.texto += d.texto as string;
        else if (evento === "mecanica") actual.mecanica.push(d.dato as Mecanica);
        else if (evento === "cambio") actual.cambios.push(d.cambio as Cambio);
        else if (evento === "aviso") actual.avisos.push(d.mensaje as string);
        else if (evento === "fin") {
          terminado = true;
          const r = d.resultado as ResultadoTurno;
          aplicarFin(() => {
            setUltimoUso(r.uso);
            setCosteMes(r.costeMes);
            const nueva = d.partida as Partida;
            setPartida(nueva);
            if (!nueva.personaje.ficha.inspiracion) setInspirar(false);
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

  const ajustar = async (cambio: unknown) => {
    setPartida(await api.post<Partida>(`/api/campanas/${id}/ficha`, cambio));
  };

  const cambiarModelo = async (modelo: string) => {
    try {
      await api.patch(`/api/campanas/${id}`, { modelo });
      setPartida({ ...partida, campana: { ...campana, modelo_narrador: modelo } });
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const pendiente = enCurso ? tiradaPendiente(enCurso.mecanica, vistas) : -1;
  const tirando = pendiente >= 0 ? (enCurso!.mecanica[pendiente] as Tirada) : null;
  const detenido = !ficha || !!ficha.muerte || ficha.muerto || !!ficha.salvacion;
  const manos = {
    quieto: !!enCurso || detenido || !!ficha?.combate,
    proponer,
    actuar: (texto: string, intencion: Intencion) => void enviar(texto, { intencion }),
    ajustar,
    subir: () => setSubiendo(true),
  };
  const pestanas = pestanasDe(ficha);
  const porDefecto = pestanas[0]!;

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
        {ficha && <Vida corta v={ficha.pg} max={ficha.pgMax} temporales={ficha.pgTemporales} />}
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
              <Accion texto={t.accion_jugador} mecanica={t.mecanica} />
              <Narracion texto={t.narracion} resaltar={resaltar} />
              <Cambios cambios={t.cambios} />
              {sitio && <Lamina e={sitio} nieve={mundo.nieve} actual={i === ultimoSitio} />}
            </article>
          );
        })}

        {enCurso && (
          <article className="turno en-curso" ref={actualRef}>
            <Accion texto={enCurso.accion} mecanica={tirando ? enCurso.mecanica.slice(0, pendiente) : enCurso.mecanica} />
            {!tirando && (
              <>
                <Narracion texto={enCurso.texto} resaltar={resaltar} />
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

        {!enCurso && !ficha && (
          <section className="decidir parada">
            <h2>Esta historia usaba otras reglas</h2>
            <p>Ahora se juega con las de quinta edición. {personaje.nombre} conserva todo lo vivido, a quien conoce y lo que lleva; solo necesita una ficha nueva.</p>
            <a className="boton grande" href={`#/partida/${id}/ficha`}>
              Hacer la ficha y seguir
            </a>
          </section>
        )}
        {!enCurso && ficha && detenido && <Parada f={ficha} nombre={personaje.nombre} alTirar={(t) => void enviar(t)} alDeshacer={() => void deshacer()} />}
        {!enCurso && ficha?.salvacion && ficha.inspiracion && <Inspiracion si={inspirar} alCambiar={setInspirar} />}

        {!enCurso && ficha && !detenido && (
          <section className="decidir" aria-label="Qué hacer ahora">
            {puedeSubir(ficha) && (
              <button type="button" className="boton subir" onClick={() => setSubiendo(true)}>
                <Icono n="subir" /> Subir al nivel {ficha.nivel + 1}
              </button>
            )}
            {ficha.combate && <Combate key={campana.turno_actual} f={ficha} reacciones={reacciones} alReaccionar={setReacciones} alActuar={(t, intencion) => void enviar(t, { intencion })} />}
            {ficha.combate && opciones.length > 0 && <h3 className="otra-cosa">O prueba otra cosa</h3>}
            {opciones.length > 0 && <Opciones opciones={opciones} ficha={ficha} pnjs={partida.pnjs} alElegir={(o, i) => void enviar(o.texto, { opcion: i })} />}
            {ficha.inspiracion && <Inspiracion si={inspirar} alCambiar={setInspirar} />}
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
        <Pestanas lista={pestanas} activa={pestana ?? porDefecto} novedades={novedades} alCambiar={cambiarPestana} />
        <button type="button" className="redondo cerrar-cuaderno" aria-label="Volver a la historia" onClick={() => cambiarPestana(null)}>
          <Icono n="cerrar" />
        </button>
        <div className="cuaderno-dentro">
          <Cuaderno nombre={personaje.nombre} f={ficha} pnjs={partida.pnjs} lugar={est.lugar_actual} pestana={pestana ?? porDefecto} persona={persona} manos={manos} />
        </div>
        <button type="button" className="abrir-ajustes" onClick={() => setAjustes(true)}>
          <Icono n="ajustes" /> Ajustes y gasto
        </button>
      </aside>

      <Pestanas historia lista={pestanas} activa={pestana} novedades={novedades} alCambiar={cambiarPestana} />
      {subiendo && ficha && <SubirNivel f={ficha} alSubir={(elecciones) => ajustar({ tipo: "nivel", elecciones })} alCerrar={() => setSubiendo(false)} />}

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
      {tirando && (
        <TiradaDado
          key={`${campana.turno_actual}-${pendiente}`}
          t={tirando}
          luz={luz}
          quedan={enCurso!.mecanica.slice(pendiente + 1).filter((x) => x.clase === "tirada").length}
          alTerminar={() => verHasta(pendiente + 1)}
          alSaltar={() => verHasta(Number.MAX_SAFE_INTEGER)}
        />
      )}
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

function Accion({ texto, mecanica }: { texto: string; mecanica: Turno["mecanica"] }) {
  return (
    <div className="accion">
      <p>{texto}</p>
      {mecanica.map((m, i) => (!("clase" in m) ? <Antigua key={i} t={m} /> : m.clase === "tirada" ? <Resultado key={i} t={m} /> : <Hecho key={i} s={m} />))}
    </div>
  );
}

function Resultado({ t }: { t: Tirada }) {
  const v = veredicto(t);
  return (
    <div className={`tirada t-${v.tono}`}>
      <Dado20 valor={t.d20} lleno />
      <span>
        <b>{t.tipo === "iniciativa" ? "Iniciativa" : v.titulo}</b>
        <small>
          {t.tipo !== "iniciativa" && `${t.titulo}${t.tipo === "ataque" ? ` ${t.detalle}` : ""}: `}
          {t.d20}
          {t.descartado !== null && ` (y ${t.descartado})`}
          {t.partes.filter((p) => p.valor).map((p) => ` ${sig(p.valor)}`)}
          {t.partes.some((p) => p.valor) && ` = ${t.total}`}
          {t.objetivo !== null && `, contra ${t.objetivo}`}
          {t.dano && `. ${t.dano.total} de daño ${nombreDano(t.dano.tipo)}`}
        </small>
        {t.notas.map((n, i) => (
          <small key={i}>{n}</small>
        ))}
      </span>
    </div>
  );
}

const TONO_SUCESO = { bueno: "bien", malo: "mal", neutro: "sin" } as const;
const Hecho = ({ s }: { s: Suceso }) => <p className={`suceso t-${TONO_SUCESO[s.tono]}`}>{s.texto}</p>;

/** Tirada de las reglas anteriores: basta con saber cómo salió. */
function Antigua({ t }: { t: TiradaAntigua }) {
  const g = /parcial|debil/.test(t.grado) ? "a medias" : /exito|critico|fuerte/.test(t.grado) ? "éxito" : "fallo";
  return (
    <p className="suceso t-sin">
      {t.nombreMovimiento}: {g}
    </p>
  );
}

function Inspiracion({ si, alCambiar }: { si: boolean; alCambiar: (si: boolean) => void }) {
  return (
    <label className="interruptor inspiracion">
      <span>
        Gastar la inspiración
        <small>Si la próxima tirada falla, repites el dado</small>
      </span>
      <input type="checkbox" checked={si} onChange={(e) => alCambiar(e.target.checked)} />
    </label>
  );
}

/** Momentos en los que solo se puede hacer una cosa: salvarse, aguantar o despedirse. */
function Parada({ f, nombre, alTirar, alDeshacer }: { f: Ficha5e; nombre: string; alTirar: (texto: string) => void; alDeshacer: () => void }) {
  if (f.muerto)
    return (
      <section className="decidir parada">
        <h2>Aquí termina la historia de {nombre}</h2>
        <p>Puedes dejarla así, volver al turno anterior o empezar otra.</p>
        <div className="botones">
          <a className="boton grande" href="#/nueva">
            Empezar otra historia
          </a>
          <button type="button" className="boton menor" onClick={alDeshacer}>
            Volver al turno anterior
          </button>
        </div>
      </section>
    );
  if (f.salvacion && !f.muerte) {
    const s = f.salvacion;
    const n = necesita(s.cd, suma(fuentesSalvacion(f, s.car, s.condicion).partes))!;
    return (
      <section className="decidir parada t-mal">
        <h2>{mayuscula(s.motivo)}</h2>
        <p>
          Salvación de {NOMBRE_CAR[s.car]}, dificultad {s.cd}. {n > 20 ? "Está muy difícil." : `Necesitas un ${n}${n < 20 ? " o más" : ""}.`}
        </p>
        <button type="button" className="boton grande" onClick={() => alTirar(`Intentar librarse: ${minuscula(s.motivo)}`)}>
          Tirar la salvación
        </button>
      </section>
    );
  }
  return (
    <section className="decidir parada t-mal">
      <h2>{nombre} se está muriendo</h2>
      <p>Tira hasta sacar tres aciertos (10 o más) o tres fallos. Con un 20 vuelves en ti.</p>
      <button type="button" className="boton grande" onClick={() => alTirar("Aferrarse a la vida")}>
        Tirar por tu vida
      </button>
    </section>
  );
}
