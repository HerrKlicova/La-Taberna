import { useEffect, useRef, useState } from "react";
import { NIVELES_CONFIANZA } from "../../comun/confianza";
import { condicion, NIVEL_MAX, PX_NIVEL } from "../../engine/srd5/datos/base";
import { clase } from "../../engine/srd5/datos/clases";
import { especie } from "../../engine/srd5/datos/origenes";
import { claseArmadura, puedeSubir, type Ficha5e, type Mision as DatosMision } from "../../engine/srd5/ficha";
import type { Intencion } from "../../engine/srd5/intencion";
import { actitudDe } from "../../engine/srd5/tiradas";
import { Emblema, FIGURA_CLASE } from "../arte/Emblema";
import { mayuscula, miles, minuscula, monedas, sig } from "../formato";
import type { Pnj } from "../tipos";
import { Conjuros } from "./Conjuros";
import { FichaCompleta } from "./Ficha";
import { Icono } from "./Iconos";
import { Mochila } from "./Mochila";

const PESTANAS = {
  ficha: "Ficha",
  personas: "Personas",
  conjuros: "Conjuros",
  misiones: "Misiones",
  mochila: "Mochila",
} as const;
export type Pestana = keyof typeof PESTANAS;

/** Lo que se puede hacer desde el cuaderno. */
export interface Manos {
  /** No se puede jugar ahora mismo: hay un turno en marcha, un combate o algo pendiente. */
  quieto: boolean;
  /** Deja una frase a medias en la entrada para que el jugador la termine. */
  proponer: (texto: string) => void;
  /** Juega un turno con una acción que las reglas ya entienden. */
  actuar: (texto: string, intencion: Intencion) => void;
  /** Cambia la ficha entre turnos. */
  ajustar: (cambio: unknown) => Promise<void>;
  subir: () => void;
}

export const lanzaConjuros = (f: Ficha5e): boolean => !!clase(f.clase).conjuros || f.trucos.length + f.siempre.length > 0;
export const pestanasDe = (f: Ficha5e | null): Pestana[] => (f ? (["ficha", "personas", ...(lanzaConjuros(f) ? ["conjuros"] : []), "misiones", "mochila"] as Pestana[]) : ["personas"]);

export function Pestanas({ lista, activa, novedades, alCambiar, historia }: { lista: Pestana[]; activa: Pestana | null; novedades: Set<string>; alCambiar: (p: Pestana | null) => void; historia?: boolean }) {
  return (
    <nav className={`pestanas ${historia ? "abajo" : ""}`} aria-label="Partida">
      {historia && (
        <button type="button" aria-current={activa === null} onClick={() => alCambiar(null)}>
          <Icono n="historia" />
          Historia
        </button>
      )}
      {lista.map((id) => (
        <button key={id} type="button" aria-current={activa === id} onClick={() => alCambiar(id)}>
          <Icono n={id} />
          {PESTANAS[id]}
          {novedades.has(id) && activa !== id && <i className="novedad" aria-label="Hay novedades" />}
        </button>
      ))}
    </nav>
  );
}

/** Vida en palotes, uno por punto mientras quepan. */
export function Vida({ v, max, temporales = 0, corta = false }: { v: number; max: number; temporales?: number; corta?: boolean }) {
  const mal = v / max <= 0.35;
  const cada = Math.ceil(max / 30);
  return (
    <span className={`vida ${mal ? "mal" : ""} ${corta ? "corta" : ""}`} role="img" aria-label={`Vida: ${v} de ${max}${temporales ? ` y ${temporales} temporales` : ""}`}>
      {!corta && (
        <span className="palotes">
          {Array.from({ length: Math.ceil(max / cada) }, (_, i) => (
            <i key={i} className={i * cada < v ? "" : "no"} />
          ))}
        </span>
      )}
      {corta && <Icono n="vida" />}
      <b>
        {v}
        <small>
          /{max}
          {temporales > 0 && ` +${temporales}`}
        </small>
      </b>
    </span>
  );
}

export function Cuaderno({ nombre, f, pnjs, lugar, pestana, persona, manos }: { nombre: string; f: Ficha5e | null; pnjs: Pnj[]; lugar: string; pestana: Pestana; /** Persona que se ha tocado en el texto, para abrirla. */ persona: string | null; manos: Manos }) {
  const actual = pestanasDe(f).includes(pestana) ? pestana : "personas";
  return (
    <>
      <Cabecera nombre={nombre} f={f} subir={manos.subir} />
      {actual === "personas" && <Personas pnjs={pnjs} lugar={lugar} persona={persona} alProponer={manos.proponer} />}
      {f && actual === "ficha" && <FichaCompleta f={f} manos={manos} />}
      {f && actual === "conjuros" && <Conjuros f={f} manos={manos} />}
      {f && actual === "misiones" && <Misiones f={f} />}
      {f && actual === "mochila" && <Mochila f={f} manos={manos} />}
    </>
  );
}

function Cabecera({ nombre, f, subir }: { nombre: string; f: Ficha5e | null; subir: () => void }) {
  if (!f)
    return (
      <header className="quien">
        <Emblema nombre={nombre} />
        <h2>{nombre}</h2>
      </header>
    );
  const tope = f.nivel >= NIVEL_MAX;
  const [desde, hasta] = [PX_NIVEL[f.nivel]!, PX_NIVEL[f.nivel + 1] ?? 0];
  const ca = claseArmadura(f);
  const efectos = f.efectos.filter((e) => !e.id.startsWith("resistir:"));
  return (
    <header className="quien">
      <Emblema nombre={nombre} figura={FIGURA_CLASE[f.clase]} />
      <div>
        <h2>{nombre}</h2>
        <p>
          {especie(f.especie).nombre}, {minuscula(clase(f.clase).nombre)} de nivel {f.nivel}
        </p>
      </div>
      <p className="ca" title={ca.detalle}>
        <Icono n="escudo" />
        <b>{ca.total}</b>
        <small>CA</small>
      </p>
      <div className="estado">
        <span>Vida</span>
        <Vida v={f.pg} max={f.pgMax} temporales={f.pgTemporales} />
        <span>Experiencia</span>
        <span className="barra-xp">
          <i style={{ width: `${tope ? 100 : Math.min(100, ((f.px - desde) / (hasta - desde)) * 100)}%` }} />
        </span>
        <b className="xp-num">
          {miles(f.px)}
          {!tope && <small>/{miles(hasta)}</small>}
        </b>
      </div>
      {puedeSubir(f) && (
        <button type="button" className="boton subir" onClick={subir}>
          <Icono n="subir" /> Subir al nivel {f.nivel + 1}
        </button>
      )}
      {f.forma && <p className="condiciones neutra">Con forma de animal</p>}
      {f.condiciones.map((id) => (
        <p key={id} className="condiciones">
          <Icono n="condicion" />
          <span>
            {condicion(id)?.nombre}. <small>{condicion(id)?.texto}</small>
          </span>
        </p>
      ))}
      {(f.inspiracion || efectos.length > 0) && (
        <p className="efectos">
          {f.inspiracion && <span className="oro">Inspiración heroica</span>}
          {efectos.map((e) => (
            <span key={e.id}>
              {e.nombre}
              {e.conc && " (concentración)"}
            </span>
          ))}
        </p>
      )}
    </header>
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

const TRATO = {
  amistosa: "Tienes ventaja al intentar convencerle.",
  indiferente: "Convencerle depende solo de ti.",
  hostil: "Tienes desventaja al intentar convencerle.",
};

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
            Confianza {sig(c)}. {TRATO[actitudDe(c)!]}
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

// ---------- Misiones ----------

function Misiones({ f }: { f: Ficha5e }) {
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

function Mision({ m }: { m: DatosMision }) {
  return (
    <article className={`mision ${m.estado}`}>
      <h3>{m.titulo}</h3>
      {m.objetivo && <p className="objetivo-mision">{m.objetivo}</p>}
      {m.descripcion && m.descripcion !== m.objetivo && <p>{m.descripcion}</p>}
      {m.notas.length > 0 && (
        <ul>
          {m.notas.map((n, i) => (
            <li key={i}>{n}</li>
          ))}
        </ul>
      )}
      <p className="premio">
        {m.estado === "activa" ? `Al cumplirla: ${miles(m.xp)} de experiencia` : m.estado === "completada" ? `Cumplida, ${miles(m.xp)} de experiencia` : "Perdida"}
      </p>
    </article>
  );
}
