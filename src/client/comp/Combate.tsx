import { useMemo, useState } from "react";
import type { TipoAccion, TipoAdicional } from "../../engine/srd5/combate";
import { salud } from "../../engine/srd5/combate";
import { condicion } from "../../engine/srd5/datos/base";
import { conjuro } from "../../engine/srd5/datos/conjuros";
import { monstruo } from "../../engine/srd5/datos/monstruos";
import { claseArmadura, espacios, type Enemigo, type Ficha5e } from "../../engine/srd5/ficha";
import type { Intencion } from "../../engine/srd5/intencion";
import { menuCombate, type Boton } from "../../engine/srd5/menu";
import { ACTOS, Emblema } from "../arte/Emblema";
import { entre, explicarBoton, explicarCondicion, explicarEnemigo, explicarExtra, explicarPalabra, explicarReaccion, type Explicacion } from "../ayuda";
import { figuraDe, figuraEnemigo, figuraExtra } from "../figuras";
import { lista, mayuscula, minuscula } from "../formato";
import { porCiento, pronostico, rinde, tonoDe, type Pronostico } from "../pronostico";
import { Explica, GuiaCombate } from "./Ayuda";
import { Dado20, Icono } from "./Iconos";

const clave = (b: Boton<string> | null | undefined) => (b ? `${b.tipo}:${b.ref ?? ""}` : "");
const ORDEN = { ataque: 0, conjuro: 1, rasgo: 2, otra: 3 } as const;
const GRUPO = { ataque: "Armas", conjuro: "Magia", rasgo: "Rasgos", otra: "Defensa" } as const;
/** Con pocas acciones se ven todas juntas; con muchas, por grupos. */
const JUNTAS = 6;
type Hueco = "accion" | "adicional" | "reaccion";

const Figura = ({ n }: { n: string }) => (
  <svg viewBox="0 0 24 24" className="figura" fill="currentColor" aria-hidden="true">
    {ACTOS[n] ?? ACTOS.estrella}
  </svg>
);

/** La pelea por botones: cómo estás, a quién, qué te queda por usar este turno y qué cabe esperar. */
export function Combate({ f, nombre, reacciones, alReaccionar, alActuar }: { f: Ficha5e; nombre: string; reacciones: string[]; alReaccionar: (ids: string[]) => void; alActuar: (texto: string, i: Intencion) => void }) {
  const m = useMemo(() => menuCombate(f), [f]);
  const vivos = f.combate!.enemigos.filter((e) => e.estado === "vivo");
  const caidos = f.combate!.enemigos.filter((e) => e.estado !== "vivo");
  const [objetivo, setObjetivo] = useState(vivos[0]?.id ?? "");
  const blanco = vivos.find((e) => e.id === objetivo) ?? vivos[0]!;
  // De entrada, lo que más quita sin gastar nada.
  const [accion, setAccion] = useState(() => {
    const gratis = m.acciones.filter((x) => x.tipo === "ataque" || (x.tipo === "conjuro" && conjuro(x.ref)?.nivel === 0));
    const valor = (x: Boton<string>) => rinde(pronostico(f, x, 0, blanco));
    return clave([...gratis].sort((x, y) => valor(y) - valor(x))[0] ?? m.acciones[0]);
  });
  const [adicional, setAdicional] = useState("");
  const [niveles, setNiveles] = useState<Record<string, number>>({});
  const [libres, setLibres] = useState<string[]>([]);
  const [hueco, setHueco] = useState<Hueco>("accion");
  const [todos, setTodos] = useState(false);
  const [ayudando, setAyudando] = useState(false);
  const [explica, setExplica] = useState<Explicacion | null>(null);
  const [guia, setGuia] = useState(false);

  const a = m.acciones.find((x) => clave(x) === accion) ?? m.acciones[0]!;
  const [grupo, setGrupo] = useState<keyof typeof GRUPO>(a.grupo);
  const nivelDe = (b: Boton<string>) => (b.niveles ? (b.niveles.includes(niveles[clave(b)] ?? -1) ? niveles[clave(b)]! : b.niveles[0]!) : null);
  // En un turno solo cabe un conjuro que gaste espacio.
  const gasta = (b: Boton<string> | null) => !!b?.niveles && nivelDe(b)! > 0;
  const cabe = (x: Boton<TipoAdicional>) => (!x.conAtaque || a.tipo === "ataque") && !(gasta(a) && gasta(x)) && !(x.tipo === "forma_salvaje" && a.grupo === "conjuro");
  const posibles = m.adicionales.filter(cabe);
  const b = posibles.find((x) => clave(x) === adicional) ?? null;
  const extras = m.extras.filter((x) => x.con === "todo" || (x.con === "ataque" ? a.tipo === "ataque" || b?.grupo === "ataque" : a.tipo === "conjuro" && a.objetivo));
  const elegidos = extras.filter((x) => libres.includes(x.id));
  const activas = m.reacciones.filter((x) => reacciones.includes(x.id));
  const prever = (x: Boton<string>) => pronostico(f, x, nivelDe(x), blanco, elegidos.map((e) => e.id));

  /** En modo ayuda, tocar algo lo explica en vez de elegirlo. */
  const tocar = (que: () => Explicacion, hacer: () => void) => () => (ayudando ? setExplica(que()) : hacer());

  const frase = (x: Boton<string>): string => {
    if (x.tipo === "ataque") return `Atacar a ${blanco.nombre} con ${minuscula(x.nombre)}`;
    if (x.tipo === "conjuro") return `${x.nombre.startsWith("Pasar") ? x.nombre : `Lanzar ${x.nombre}`}${x.objetivo ? ` contra ${blanco.nombre}` : ""}`;
    return x.nombre;
  };
  const corta = (x: Boton<string>) => (x.tipo === "ataque" ? `Atacar con ${minuscula(x.nombre)}` : x.tipo === "conjuro" && !x.nombre.startsWith("Pasar") ? `Lanzar ${x.nombre}` : x.nombre);
  const actuar = () => {
    const pieza = <T extends TipoAccion | TipoAdicional>(x: Boton<T>) => ({ tipo: x.tipo, ref: x.ref, objetivo: x.objetivo ? blanco.id : null, nivel: nivelDe(x) });
    const partes = [frase(a), ...(b ? [minuscula(frase(b))] : []), ...elegidos.map((x) => minuscula(x.nombre))];
    alActuar(mayuscula(lista(partes)), { tipo: "maniobra", maniobra: { accion: pieza(a), adicional: b && pieza(b), libres: elegidos.map((x) => x.id) }, enemigos: [], sorpresa: false });
  };
  const alternar = (l: string[], id: string) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]);

  const grupos = [...new Set(m.acciones.map((x) => x.grupo))].sort((x, y) => ORDEN[x] - ORDEN[y]);
  const porGrupos = m.acciones.length > JUNTAS;
  const vistas = m.acciones.filter((x) => !porGrupos || x.grupo === grupo).sort((x, y) => ORDEN[x.grupo] - ORDEN[y.grupo]);
  // Los conjuros que no son de pelea no estorban: están detrás de «Más».
  const deContar = (x: Boton<string>) => x.tipo === "conjuro" && !conjuro(x.ref)?.mec;
  const guardadas = vistas.filter((x) => deContar(x) && clave(x) !== clave(a));
  const fichas = todos ? vistas : vistas.filter((x) => !guardadas.includes(x));

  const perdido = f.condiciones.map((id) => condicion(id)).find((c) => c?.incapacita);
  const pA = prever(a);

  const ficha = (x: Boton<string>, si: boolean, alElegir: () => void) => {
    const p = prever(x);
    const gastaria = x.tipo === "conjuro" && nivelDe(x)! > 0;
    return (
      <li key={clave(x)}>
        <button type="button" className="ficha-acto" aria-pressed={si} onClick={tocar(() => explicarBoton(x, p, blanco.nombre), alElegir)}>
          <Figura n={figuraDe(x)} />
          <b>{nombreCorto(x)}</b>
          <Cifra p={p} />
          {gastaria && (
            <span className="gasto-acto" aria-label="Gasta un espacio de conjuro">
              <i />
            </span>
          )}
        </button>
      </li>
    );
  };

  return (
    <section className={`combate ${ayudando ? "ayudando" : ""}`} aria-label="Combate">
      <TuEstado f={f} nombre={nombre} alExplicar={setExplica} />

      <ul className={`rivales ${vivos.length === 1 ? "uno" : ""}`} role="radiogroup" aria-label="A quién">
        {vivos.map((e) => (
          <li key={e.id}>
            <button type="button" role="radio" aria-checked={e.id === blanco.id} onClick={tocar(() => explicarEnemigo(e), () => setObjetivo(e.id))}>
              <Emblema nombre={e.nombre} figura={figuraEnemigo(monstruo(e.perfil)?.tipo)} />
              <span className="rival">
                <b>{e.nombre}</b>
                <Aguante e={e} />
                <small>{mayuscula([salud(e), ...e.condiciones.map((c) => minuscula(condicion(c.id)?.nombre ?? c.id))].join(", "))}</small>
              </span>
              {vivos.length > 1 && e.id === blanco.id && (
                <span className="mira">
                  <Figura n="diana" />
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
      {caidos.length > 0 && <p className="ayuda">Fuera de la pelea: {lista(caidos.map((e) => `${e.nombre} (${{ muerto: "ha caído", huido: "ha huido", rendido: "se ha rendido", vivo: "" }[e.estado]})`))}.</p>}

      {perdido ? (
        <>
          <p className="aviso t-mal">Estás {perdido.nombre.toLocaleLowerCase("es")}: este turno no puedes hacer nada.</p>
          <button type="button" className="boton grande" onClick={() => alActuar("Aguantar", { tipo: "maniobra", maniobra: { accion: { tipo: "esquivar", ref: null, objetivo: null, nivel: null }, adicional: null, libres: [] }, enemigos: [], sorpresa: false })}>
            Aguantar el turno
          </button>
        </>
      ) : (
        <div className="tu-turno">
          <header>
            <h3>Tu turno</h3>
            <button type="button" className="explicame" aria-pressed={ayudando} onClick={() => setAyudando(!ayudando)}>
              <i>?</i> {ayudando ? "Listo" : "Explícame"}
            </button>
          </header>
          {ayudando && (
            <p className="modo-ayuda" role="status">
              Toca cualquier cosa y te cuento qué hace.{" "}
              <button type="button" className="enlace" onClick={() => setGuia(true)}>
                Cómo funciona un combate
              </button>
            </p>
          )}

          <div className="cabidas" role="tablist" aria-label="Lo que te queda este turno">
            <HuecoTurno id="accion" nombre="Acción" uso={nombreCorto(a)} si activo={hueco === "accion"} alTocar={tocar(() => explicarPalabra("accion"), () => setHueco("accion"))} />
            <HuecoTurno id="adicional" nombre="Adicional" uso={b ? nombreCorto(b) : posibles.length ? "Sin usar" : "No tienes"} si={!!b} vacio={!posibles.length} activo={hueco === "adicional"} alTocar={tocar(() => explicarPalabra("adicional"), () => setHueco("adicional"))} />
            <HuecoTurno
              id="reaccion"
              nombre="Reacción"
              uso={activas.length === 1 ? activas[0]!.nombre : activas.length ? `${activas.length} activas` : m.reacciones.length ? "Sin activar" : "No tienes"}
              si={activas.length > 0}
              vacio={!m.reacciones.length}
              activo={hueco === "reaccion"}
              alTocar={tocar(() => explicarPalabra("reaccion"), () => setHueco("reaccion"))}
            />
          </div>

          <div className="mesa" role="tabpanel">
            {hueco === "accion" && (
              <>
                {porGrupos && (
                  <div className="grupos" role="tablist" aria-label="Tipo de acción">
                    {grupos.map((g) => (
                      <button key={g} type="button" role="tab" aria-selected={g === grupo} onClick={() => setGrupo(g)}>
                        {GRUPO[g]}
                      </button>
                    ))}
                  </div>
                )}
                <ul className="actos">
                  {fichas.map((x) => ficha(x, x === a, () => setAccion(clave(x))))}
                  {guardadas.length > 0 && (
                    <li>
                      <button type="button" className="ficha-acto mas" onClick={() => setTodos(!todos)}>
                        <Icono n={todos ? "subir" : "mas"} />
                        <b>{todos ? "Ver menos" : `Otros ${guardadas.length}`}</b>
                      </button>
                    </li>
                  )}
                </ul>
                {extras.length > 0 && (
                  <div className="anadidos" role="group" aria-label="Añadidos">
                    {extras.map((x) => (
                      <button key={x.id} type="button" className="anadido" aria-pressed={libres.includes(x.id)} onClick={tocar(() => explicarExtra(x), () => setLibres(alternar(libres, x.id)))}>
                        <Figura n={figuraExtra(x.id)} />
                        {x.nombre}
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
            {hueco === "adicional" &&
              (posibles.length ? (
                <>
                  <p className="ayuda">Es opcional: se suma a tu acción.</p>
                  <ul className="actos">{posibles.map((x) => ficha(x, x === b, () => setAdicional(x === b ? "" : clave(x))))}</ul>
                </>
              ) : (
                <p className="ayuda">Ahora no tienes nada que añadir. Las dan algunas clases, conjuros y objetos.</p>
              ))}
            {hueco === "reaccion" &&
              (m.reacciones.length ? (
                <>
                  <p className="ayuda">Lo que actives salta solo cuando te ataquen.</p>
                  <ul className="actos">
                    {m.reacciones.map((x) => (
                      <li key={x.id}>
                        <button type="button" className="ficha-acto" aria-pressed={reacciones.includes(x.id)} onClick={tocar(() => explicarReaccion(x), () => alReaccionar(alternar(reacciones, x.id)))}>
                          <Figura n={figuraExtra(x.id)} />
                          <b>{x.nombre}</b>
                          <small>{reacciones.includes(x.id) ? "Activada" : "Apagada"}</small>
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="ayuda">No tienes ninguna reacción por ahora.</p>
              ))}
          </div>

          <div className="jugada">
            {[a, b].map(
              (x) =>
                x && (
                  <Apuesta
                    key={x === a ? "a" : "b"}
                    b={x}
                    p={x === a ? pA : prever(x)}
                    nivel={nivelDe(x)}
                    alNivel={(n) => setNiveles({ ...niveles, [clave(x)]: n })}
                    alExplicar={() => setExplica(explicarBoton(x, prever(x), blanco.nombre))}
                  />
                ),
            )}
            <button type="button" className="boton grande" onClick={actuar}>
              {corta(a)}
              {b && ` y ${minuscula(corta(b))}`}
            </button>
          </div>
          {f.forma && (
            <button type="button" className="boton menor" onClick={() => alActuar("Volver a mi forma", { tipo: "volver_forma" })}>
              Volver a tu forma
            </button>
          )}
        </div>
      )}
      {explica && <Explica e={explica} alCerrar={() => setExplica(null)} alGuia={() => (setExplica(null), setGuia(true))} />}
      {guia && <GuiaCombate alCerrar={() => setGuia(false)} />}
    </section>
  );
}

/** Vida, armadura, espacios y estados, siempre delante. Todo se puede tocar para saber qué es. */
function TuEstado({ f, nombre, alExplicar }: { f: Ficha5e; nombre: string; alExplicar: (e: Explicacion) => void }) {
  const queda = f.pg / f.pgMax;
  // Lo que solo duraba hasta tu turno ya se ha acabado.
  const efectos = f.efectos.filter((e) => !e.id.startsWith("resistir:") && e.dura !== "turno");
  const magia = f.forma ? [] : espacios(f);
  return (
    <div className={`tu-estado t-${queda > 0.6 ? "bien" : queda > 0.35 ? "medio" : "mal"}`} role="group" aria-label={`Estado de ${nombre}`}>
      <button type="button" className="tu-vida" onClick={() => alExplicar(explicarPalabra("vida"))} aria-label={`Vida: ${f.pg} de ${f.pgMax}`}>
        <Icono n="vida" />
        <span className="barra-vida">
          <i style={{ width: `${queda * 100}%` }} />
        </span>
        <b>
          {f.pg}
          <small>
            /{f.pgMax}
            {f.pgTemporales > 0 && ` +${f.pgTemporales}`}
          </small>
        </b>
      </button>
      <button type="button" className="tu-dato" onClick={() => alExplicar({ ...explicarPalabra("armadura"), cuentas: `La tuya: ${claseArmadura(f).detalle}.` })}>
        <Icono n="escudo" />
        <b>{claseArmadura(f).total}</b>
        <small>Armadura</small>
      </button>
      {magia.length > 0 && (
        <button type="button" className="tu-dato" onClick={() => alExplicar(explicarPalabra("espacios"))} aria-label={`Espacios de conjuro: ${lista(magia.map((e) => `${e.quedan} de ${e.max} de nivel ${e.nivel}`))}`}>
          {magia.map((e) => (
            <span key={e.nivel} className="espacios">
              {magia.length > 1 && <em>{e.nivel}</em>}
              {Array.from({ length: e.max }, (_, i) => (
                <i key={i} className={i < e.quedan ? "si" : ""} />
              ))}
            </span>
          ))}
          <small>Conjuros</small>
        </button>
      )}
      {(f.condiciones.length > 0 || efectos.length > 0) && (
        <p className="tus-estados">
          {f.condiciones.map((id) => (
            <button key={id} type="button" className="mal" onClick={() => alExplicar(explicarCondicion(id))}>
              {condicion(id)?.nombre ?? id}
            </button>
          ))}
          {efectos.map((e) => (
            <button key={e.id} type="button" onClick={() => alExplicar({ titulo: e.nombre, que: conjuro(e.id)?.texto ?? "Un efecto que tienes activo ahora mismo.", ...(e.conc ? { nota: explicarPalabra("concentracion").que } : {}) })}>
              {e.nombre}
            </button>
          ))}
        </p>
      )}
      {queda <= 0.35 && <p className="consejo">Te queda poca vida: esquiva, cúrate o huye.</p>}
    </div>
  );
}

/** El nombre que cabe en una ficha. */
const nombreCorto = (b: Boton<string>): string =>
  b.nombre
    .replace(/^Golpear también con (.*)$/, "Segunda arma")
    .replace(/^Convertirte en (.)/, (_, x: string) => x.toLocaleUpperCase("es"))
    .replace(/^Beber una (.)/, (_, x: string) => x.toLocaleUpperCase("es"))
    .replace(/^Ataque de aliento$/, "Aliento");

/** El dato que decide: cuánto se acierta, o cuánto cura. */
function Cifra({ p }: { p: Pronostico | null }) {
  if (!p) return null;
  if (p.tipo === "cura") return <small className="cifra t-bien">+{p.dano!.min === p.dano!.max ? p.dano!.min : `${p.dano!.min} a ${p.dano!.max}`}</small>;
  if (p.tipo === "seguro") return <small className="cifra t-bien">Seguro</small>;
  return <small className={`cifra t-${tonoDe(p.prob)}`}>{porCiento(p.prob)} %</small>;
}

/** Lo que cabe esperar de lo elegido, en una línea. */
function Apuesta({ b, p, nivel, alNivel, alExplicar }: { b: Boton<string>; p: Pronostico | null; nivel: number | null; alNivel: (n: number) => void; alExplicar: () => void }) {
  const dano = p?.dano && p.tipo !== "cura" ? `Quitas ${entre(p.dano)} de vida` : "";
  const titulo = !p ? b.nombre : p.tipo === "ataque" ? `Aciertas con ${p.numero === 20 ? "un 20" : `${p.numero} o más`}` : p.tipo === "resiste" ? `Funciona el ${porCiento(p.prob)} %` : p.tipo === "seguro" ? "No puede fallar" : `Recuperas ${entre(p.dano!)}`;
  const resto = !p
    ? b.detalle
    : [dano, p.golpes > 1 && `${p.golpes} golpes`, p.varios && "a todos los enemigos", p.ventaja === 1 && "con ventaja", p.ventaja === -1 && "con desventaja"].filter(Boolean).join(", ");
  return (
    <div className="apuesta">
      {p?.numero ? (
        <Dado20 valor={p.numero === 20 ? "20" : `${p.numero}+`} clase={`t-${tonoDe(p.prob)}`} />
      ) : (
        <span className={`sello ${p ? `t-${tonoDe(p.prob)}` : ""}`}>
          <Figura n={figuraDe(b)} />
        </span>
      )}
      <p>
        <b>{titulo}</b>
        {resto && <small>{resto}</small>}
      </p>
      <button type="button" className="que-es" aria-label={`Qué hace ${b.nombre}`} onClick={alExplicar}>
        ?
      </button>
      {(b.niveles?.length ?? 0) > 1 && (
        <span className="niveles">
          {b.niveles!.map((n) => (
            <button key={n} type="button" aria-pressed={nivel === n} onClick={() => alNivel(n)}>
              {n === 0 ? "Gratis" : `Nivel ${n}`}
            </button>
          ))}
        </span>
      )}
    </div>
  );
}

function HuecoTurno({ id, nombre, uso, si, vacio = false, activo, alTocar }: { id: Hueco; nombre: string; uso: string; si: boolean; vacio?: boolean; activo: boolean; alTocar: () => void }) {
  return (
    <button type="button" role="tab" id={`hueco-${id}`} aria-selected={activo} className={`cabida ${si ? "usada" : ""} ${vacio ? "nula" : ""}`} onClick={alTocar}>
      <i className="punto" />
      <span>
        <b>{nombre}</b>
        <small>{uso}</small>
      </span>
    </button>
  );
}

/** Cuánto le queda, a ojo: cuatro tramos, sin decir los puntos. */
function Aguante({ e }: { e: Enemigo }) {
  const tramos = Math.ceil((e.pg / e.pgMax) * 4);
  return (
    <span className={`aguante t-${tramos <= 1 ? "mal" : tramos === 2 ? "medio" : "bien"}`} aria-hidden="true">
      {[1, 2, 3, 4].map((n) => (
        <i key={n} className={n <= tramos ? "si" : ""} />
      ))}
    </span>
  );
}
