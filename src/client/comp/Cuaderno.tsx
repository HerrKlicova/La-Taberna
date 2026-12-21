import { useEffect, useRef, useState } from "react";
import { bonoConfianza, NIVELES_CONFIANZA } from "../../comun/confianza";
import { api } from "../api";
import { Emblema, FIGURA_ARQUETIPO } from "../arte/Emblema";
import { mayuscula, sig } from "../formato";
import type { FichaD20, MisionD20, ObjetoD20, Pnj, ReglasD20 } from "../tipos";
import { Dado20, Icono } from "./Iconos";

let reglasCache: Promise<ReglasD20> | null = null;
export const reglasD20 = () => (reglasCache ??= api.get<ReglasD20>("/api/reglas/d20"));

export const PESTANAS = [
  ["personas", "Personas"],
  ["habilidades", "Habilidades"],
  ["misiones", "Misiones"],
  ["mochila", "Mochila"],
] as const;
export type Pestana = (typeof PESTANAS)[number][0];

const xpParaSubir = (nivel: number) => 30 * nivel;
const umbral = (mod: number) => Math.max(2, 4 + 2 * mod);

export function Pestanas({ activa, novedades, alCambiar, historia }: { activa: Pestana | null; novedades: Set<string>; alCambiar: (p: Pestana | null) => void; historia?: boolean }) {
  return (
    <nav className={`pestanas ${historia ? "abajo" : ""}`} aria-label="Partida">
      {historia && (
        <button type="button" aria-current={activa === null} onClick={() => alCambiar(null)}>
          <Icono n="historia" />
          Historia
        </button>
      )}
      {PESTANAS.map(([id, txt]) => (
        <button key={id} type="button" aria-current={activa === id} onClick={() => alCambiar(id)}>
          <Icono n={id} />
          {txt}
          {novedades.has(id) && activa !== id && <i className="novedad" aria-label="Hay novedades" />}
        </button>
      ))}
    </nav>
  );
}

/** Vida en palotes, uno por punto: se cuentan de un vistazo. */
export function Vida({ v, max, corta = false }: { v: number; max: number; corta?: boolean }) {
  const mal = v / max <= 0.35;
  return (
    <span className={`vida ${mal ? "mal" : ""} ${corta ? "corta" : ""}`} role="img" aria-label={`Vida: ${v} de ${max}`}>
      {!corta && (
        <span className="palotes">
          {Array.from({ length: max }, (_, i) => (
            <i key={i} className={i < v ? "" : "no"} />
          ))}
        </span>
      )}
      {corta && <Icono n="vida" />}
      <b>
        {v}
        <small>/{max}</small>
      </b>
    </span>
  );
}

export function Cuaderno({
  nombre,
  f,
  pnjs,
  lugar,
  pestana,
  persona,
  alProponer,
}: {
  nombre: string;
  f: FichaD20;
  pnjs: Pnj[];
  lugar: string;
  pestana: Pestana;
  /** Persona que se ha tocado en el texto, para abrirla. */
  persona: string | null;
  alProponer: (texto: string) => void;
}) {
  const [reglas, setReglas] = useState<ReglasD20 | null>(null);
  useEffect(() => {
    void reglasD20().then(setReglas);
  }, []);
  const arq = reglas?.arquetipos.find((a) => a.id === f.arquetipo)?.nombre ?? mayuscula(f.arquetipo);
  const falta = xpParaSubir(f.nivel);

  return (
    <>
      <header className="quien">
        <Emblema nombre={nombre} figura={FIGURA_ARQUETIPO[f.arquetipo]} />
        <div>
          <h2>{nombre}</h2>
          <p>
            {arq}, nivel {f.nivel}
          </p>
        </div>
        <p className="coronas" title="Coronas">
          <Icono n="moneda" />
          <b>{f.monedas}</b>
          <span className="oculto">coronas</span>
        </p>
        <div className="estado">
          <span>Vida</span>
          <Vida v={f.vida} max={f.vidaMax} />
          <span>Experiencia</span>
          <span className="barra-xp">
            <i style={{ width: `${Math.min(100, (f.xp / falta) * 100)}%` }} />
          </span>
          <b className="xp-num">
            {f.xp}
            <small>/{falta}</small>
          </b>
        </div>
        {f.condiciones.length > 0 && (
          <p className="condiciones">
            <Icono n="condicion" />
            {mayuscula(f.condiciones.join(", "))}
          </p>
        )}
      </header>
      {pestana === "personas" && <Personas pnjs={pnjs} lugar={lugar} persona={persona} alProponer={alProponer} />}
      {pestana === "habilidades" && <Habilidades f={f} reglas={reglas} />}
      {pestana === "misiones" && <Misiones f={f} />}
      {pestana === "mochila" && <Mochila f={f} alProponer={alProponer} />}
    </>
  );
}

// ---------- Personas ----------

function Personas({ pnjs, lugar, persona, alProponer }: { pnjs: Pnj[]; lugar: string; persona: string | null; alProponer: (t: string) => void }) {
  const [abierta, setAbierta] = useState<string | null>(persona);
  useEffect(() => {
    if (persona) setAbierta(persona);
  }, [persona]);
  if (pnjs.length === 0) return <p className="vacio">Todavía no conoces a nadie. Aquí aparecerá cada persona con la que trates y lo que piensa de ti.</p>;
  const orden = [...pnjs].sort((a, b) => Number(b.presente ?? false) - Number(a.presente ?? false) || Math.abs(b.confianza ?? 0) - Math.abs(a.confianza ?? 0));
  return (
    <ul className="personas">
      {orden.map((p) => (
        <Persona key={p.id} p={p} lugar={lugar} abierta={abierta === p.id} alAbrir={() => setAbierta(abierta === p.id ? null : p.id)} alProponer={alProponer} />
      ))}
    </ul>
  );
}

const EXPLICA_BONO = (b: number) => (b === 0 ? "Convencerle no es más fácil ni más difícil." : `${sig(b)} a tus tiradas para convencerle o engañarle.`);

function Persona({ p, lugar, abierta, alAbrir, alProponer }: { p: Pnj; lugar: string; abierta: boolean; alAbrir: () => void; alProponer: (t: string) => void }) {
  const c = p.confianza ?? 0;
  const rel = p.relacion ?? "neutral";
  const idx = NIVELES_CONFIANZA.findIndex((n) => n.id === rel);
  const li = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (abierta) li.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [abierta]);
  return (
    <li ref={li} className={`persona rel-${rel}`}>
      <button type="button" className="persona-cabeza" aria-expanded={abierta} onClick={alAbrir}>
        <Emblema nombre={p.nombre} />
        <span className="persona-nombre">
          <b>{p.nombre}</b>
          <small>{p.estado && p.estado !== "vivo" ? mayuscula(p.estado) : p.presente ? "Está aquí" : p.ubicacion}</small>
        </span>
        <span className="persona-rel">{mayuscula(rel)}</span>
        <span className="escala" aria-hidden="true">
          {NIVELES_CONFIANZA.map((n, i) => (
            <i key={n.id} className={i === idx ? "aqui" : (idx < 3 ? i > idx && i <= 3 : i < idx && i >= 3) ? "paso" : ""} />
          ))}
        </span>
      </button>
      {abierta && (
        <div className="persona-detalle">
          <p>{p.descripcion}</p>
          <p className="bono">
            Confianza {sig(c)}. {EXPLICA_BONO(bonoConfianza(c))}
          </p>
          {!!p.recuerdos?.length && (
            <>
              <h4>Lo que recuerda de ti</h4>
              <ul className="recuerdos">
                {[...p.recuerdos].reverse().map((r, i) => (
                  <li key={i} className={r.cambio < 0 ? "t-mal" : "t-bien"}>
                    <b>{sig(r.cambio)}</b> {r.motivo}
                  </li>
                ))}
              </ul>
            </>
          )}
          {p.presente ? (
            <button type="button" className="boton menor" onClick={() => alProponer(`Hablar con ${p.nombre} sobre `)}>
              Hablar con {p.nombre.split(" ")[0]}
            </button>
          ) : (
            p.ubicacion !== "desconocida" &&
            p.ubicacion !== lugar && (
              <button type="button" className="boton menor" onClick={() => alProponer(`Ir a buscar a ${p.nombre} a ${p.ubicacion}`)}>
                Ir a buscarle
              </button>
            )
          )}
        </div>
      )}
    </li>
  );
}

// ---------- Habilidades ----------

function Habilidades({ f, reglas }: { f: FichaD20; reglas: ReglasD20 | null }) {
  if (!reglas) return null;
  const grupos = [...new Set(reglas.habilidades.map((h) => h.grupo))];
  return (
    <div className="habilidades">
      <p className="ayuda">Mejoran al usarlas, salga bien o mal la tirada.</p>
      {grupos.map((g) => (
        <section key={g}>
          <h3>{g}</h3>
          <ul>
            {reglas.habilidades
              .filter((h) => h.grupo === g)
              .map((h) => {
                const v = f.habilidades[h.id] ?? { mod: 0, usos: 0 };
                const u = umbral(v.mod);
                return (
                  <li key={h.id} className={v.mod > 0 ? "pos" : v.mod < 0 ? "neg" : ""}>
                    <Dado20 valor={v.mod === 0 ? "0" : sig(v.mod)} lleno={v.mod > 0} />
                    <span>
                      {h.nombre}
                      <span className="usos" role="img" aria-label={`${v.usos} de ${u} usos para mejorar`}>
                        {Array.from({ length: u }, (_, i) => (
                          <i key={i} className={i < v.usos ? "si" : ""} />
                        ))}
                      </span>
                    </span>
                  </li>
                );
              })}
          </ul>
        </section>
      ))}
    </div>
  );
}

// ---------- Misiones ----------

function Misiones({ f }: { f: FichaD20 }) {
  const activas = f.misiones.filter((m) => m.estado === "activa");
  const hechas = f.misiones.filter((m) => m.estado !== "activa");
  if (!f.misiones.length) return <p className="vacio">No te has comprometido con nadie. Cuando aceptes un encargo o te propongas algo, quedará apuntado aquí.</p>;
  return (
    <div className="misiones">
      {activas.map((m) => (
        <Mision key={m.id} m={m} />
      ))}
      {activas.length === 0 && <p className="vacio">Nada pendiente.</p>}
      {hechas.length > 0 && (
        <details>
          <summary>
            Terminadas ({hechas.length}) <Icono n="chevron" />
          </summary>
          {hechas.map((m) => (
            <Mision key={m.id} m={m} />
          ))}
        </details>
      )}
    </div>
  );
}

function Mision({ m }: { m: MisionD20 }) {
  return (
    <article className={`mision ${m.estado}`}>
      <h3>{m.titulo}</h3>
      {m.objetivo && <p className="objetivo-mision">{m.objetivo}</p>}
      {m.descripcion && <p>{m.descripcion}</p>}
      {m.notas.length > 0 && (
        <ul>
          {m.notas.map((n, i) => (
            <li key={i}>{n}</li>
          ))}
        </ul>
      )}
      <p className="premio">
        {m.estado === "activa" ? `Al cumplirla: ${m.xp} de experiencia` : m.estado === "completada" ? `Cumplida, ${m.xp} de experiencia` : "Perdida"}
      </p>
    </article>
  );
}

// ---------- Mochila ----------

function Mochila({ f, alProponer }: { f: FichaD20; alProponer: (t: string) => void }) {
  const arma = f.inventario.find((o) => o.tipo === "arma" && o.equipado);
  const armadura = f.inventario.find((o) => o.tipo === "armadura" && o.equipado);
  const resto = f.inventario.filter((o) => o !== arma && o !== armadura);
  const verbo = (o: ObjetoD20) => (o.tipo === "arma" || o.tipo === "armadura" ? `Equiparme ${o.nombre}` : `Usar ${o.nombre} para `);
  return (
    <div className="mochila">
      <div className="puesto">
        <Hueco tipo="arma" titulo="En la mano" o={arma} />
        <Hueco tipo="armadura" titulo="Puesto" o={armadura} />
      </div>
      {resto.length === 0 ? (
        <p className="vacio">No llevas nada más.</p>
      ) : (
        <ul>
          {resto.map((o, i) => (
            <li key={i}>
              <Icono n={o.tipo} />
              <span>
                <b>{o.nombre}</b>
                {o.detalle && <small>{o.detalle}</small>}
              </span>
              <button type="button" className="boton menor" onClick={() => alProponer(verbo(o))}>
                {o.tipo === "arma" || o.tipo === "armadura" ? "Equipar" : "Usar"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Hueco({ tipo, titulo, o }: { tipo: string; titulo: string; o?: ObjetoD20 }) {
  return (
    <div className={`hueco ${o ? "" : "nada"}`}>
      <Icono n={tipo} />
      <small>{titulo}</small>
      <b>{o?.nombre ?? "Nada"}</b>
      {o?.detalle && <span>{o.detalle}</span>}
    </div>
  );
}
