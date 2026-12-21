import { useMemo, useState } from "react";
import { condicion } from "../../engine/srd5/datos/base";
import { salud, type TipoAccion, type TipoAdicional } from "../../engine/srd5/combate";
import type { Enemigo, Ficha5e } from "../../engine/srd5/ficha";
import type { Intencion } from "../../engine/srd5/intencion";
import { menuCombate, type Boton } from "../../engine/srd5/menu";
import { Emblema } from "../arte/Emblema";
import { lista, mayuscula, minuscula } from "../formato";
import { Icono } from "./Iconos";

const clave = (b: Boton<string> | null | undefined) => (b ? `${b.tipo}:${b.ref ?? ""}` : "");
const ORDEN = { ataque: 0, conjuro: 1, rasgo: 2, otra: 3 } as const;
const GRUPO = { ataque: "Atacar", conjuro: "Lanzar un conjuro", rasgo: "Rasgos", otra: "Otra cosa" } as const;

/** La pelea por botones: a quién, qué haces y qué añades. Un toque basta para repetir lo de siempre. */
export function Combate({ f, reacciones, alReaccionar, alActuar }: { f: Ficha5e; reacciones: string[]; alReaccionar: (ids: string[]) => void; alActuar: (texto: string, i: Intencion) => void }) {
  const m = useMemo(() => menuCombate(f), [f]);
  const vivos = f.combate!.enemigos.filter((e) => e.estado === "vivo");
  const caidos = f.combate!.enemigos.filter((e) => e.estado !== "vivo");
  const [objetivo, setObjetivo] = useState(vivos[0]?.id ?? "");
  const [accion, setAccion] = useState(clave(m.acciones[0]));
  const [adicional, setAdicional] = useState("");
  const [niveles, setNiveles] = useState<Record<string, number>>({});
  const [libres, setLibres] = useState<string[]>([]);
  const [grupo, setGrupo] = useState<keyof typeof GRUPO>(m.acciones[0]?.grupo ?? "otra");

  const a = m.acciones.find((x) => clave(x) === accion) ?? m.acciones[0]!;
  const nivelDe = (b: Boton<string>) => (b.niveles ? (b.niveles.includes(niveles[clave(b)] ?? -1) ? niveles[clave(b)]! : b.niveles[0]!) : null);
  // En un turno solo cabe un conjuro que gaste espacio.
  const gasta = (b: Boton<string> | null) => !!b?.niveles && nivelDe(b)! > 0;
  const cabe = (x: Boton<TipoAdicional>) => (!x.conAtaque || a.tipo === "ataque") && !(gasta(a) && gasta(x)) && !(x.tipo === "forma_salvaje" && a.grupo === "conjuro");
  const posibles = m.adicionales.filter(cabe);
  const b = posibles.find((x) => clave(x) === adicional) ?? null;
  const extras = m.extras.filter((x) => x.con === "todo" || (x.con === "ataque" ? a.tipo === "ataque" || b?.grupo === "ataque" : a.tipo === "conjuro" && a.objetivo));
  const blanco = vivos.find((e) => e.id === objetivo) ?? vivos[0]!;
  const grupos = [...new Set(m.acciones.map((x) => x.grupo))].sort((x, y) => ORDEN[x] - ORDEN[y]);

  const frase = (x: Boton<string>): string => {
    const quien = vivos.length > 1 || x.grupo === "conjuro" || x.grupo === "ataque" ? blanco.nombre : "";
    if (x.tipo === "ataque") return `Atacar a ${blanco.nombre} (${minuscula(x.nombre)})`;
    if (x.tipo === "conjuro") return `${x.nombre.startsWith("Pasar") ? x.nombre : `Lanzar ${x.nombre}`}${x.objetivo && quien ? ` contra ${quien}` : ""}`;
    return x.nombre;
  };
  const actuar = () => {
    const pieza = <T extends TipoAccion | TipoAdicional>(x: Boton<T>) => ({ tipo: x.tipo, ref: x.ref, objetivo: x.objetivo ? blanco.id : null, nivel: nivelDe(x) });
    const elegidos = extras.filter((x) => libres.includes(x.id));
    const partes = [frase(a), ...(b ? [minuscula(frase(b))] : []), ...elegidos.map((x) => minuscula(x.nombre))];
    alActuar(mayuscula(lista(partes)), { tipo: "maniobra", maniobra: { accion: pieza(a), adicional: b && pieza(b), libres: elegidos.map((x) => x.id) }, enemigos: [], sorpresa: false });
  };
  const alternar = (l: string[], id: string) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]);

  return (
    <section className="combate" aria-label="Combate">
      <ul className="enemigos" role="radiogroup" aria-label="A quién">
        {vivos.map((e) => (
          <li key={e.id}>
            <button type="button" role="radio" aria-checked={e.id === blanco.id} onClick={() => setObjetivo(e.id)}>
              <Emblema nombre={e.nombre} />
              <span>
                <b>{e.nombre}</b>
                <small>{mayuscula([salud(e), ...e.condiciones.map((c) => minuscula(condicion(c.id)?.nombre ?? c.id))].join(", "))}</small>
              </span>
              <Aguante e={e} />
            </button>
          </li>
        ))}
      </ul>
      {caidos.length > 0 && <p className="ayuda">Fuera de la pelea: {lista(caidos.map((e) => `${e.nombre} (${{ muerto: "ha caído", huido: "ha huido", rendido: "se ha rendido", vivo: "" }[e.estado]})`))}.</p>}

      <div className="tu-accion">
        {grupos.length > 1 && (
          <div className="grupos" role="tablist" aria-label="Tu acción">
            {grupos.map((g) => (
              <button
                key={g}
                type="button"
                role="tab"
                aria-selected={g === grupo}
                onClick={() => {
                  setGrupo(g);
                  // Al cambiar de grupo ya queda elegido algo de él.
                  if (a.grupo !== g) setAccion(clave(m.acciones.find((x) => x.grupo === g)));
                }}
              >
                {GRUPO[g]}
              </button>
            ))}
          </div>
        )}
        <Botones lista={m.acciones.filter((x) => x.grupo === grupo)} elegido={clave(a)} alElegir={setAccion} nivelDe={nivelDe} alNivel={(k, n) => setNiveles({ ...niveles, [k]: n })} nombre="Tu acción" />
      </div>

      {posibles.length > 0 && (
        <details className="adicionales" open={!!b || posibles.length <= 3}>
          <summary>
            Además, si quieres {b && <em>{minuscula(b.nombre)}</em>}
            <Icono n="chevron" />
          </summary>
          <Botones lista={posibles} elegido={clave(b)} alElegir={(k) => setAdicional(k === clave(b) ? "" : k)} nivelDe={nivelDe} alNivel={(k, n) => setNiveles({ ...niveles, [k]: n })} nombre="Acción adicional" />
        </details>
      )}

      {(extras.length > 0 || m.reacciones.length > 0) && (
        <div className="toques">
          {extras.map((x) => (
            <Toque key={x.id} nombre={x.nombre} detalle={x.detalle} si={libres.includes(x.id)} alTocar={() => setLibres(alternar(libres, x.id))} />
          ))}
          {m.reacciones.map((x) => (
            <Toque key={x.id} nombre={x.nombre} detalle={x.detalle} si={reacciones.includes(x.id)} alTocar={() => alReaccionar(alternar(reacciones, x.id))} />
          ))}
        </div>
      )}

      <button type="button" className="boton grande" onClick={actuar}>
        {frase(a)}
        {b && ` y ${minuscula(frase(b))}`}
      </button>
      {f.forma && (
        <button type="button" className="boton menor" onClick={() => alActuar("Volver a mi forma", { tipo: "volver_forma" })}>
          Volver a tu forma
        </button>
      )}
    </section>
  );
}

function Botones<T extends string>({ lista, elegido, alElegir, nivelDe, alNivel, nombre }: { lista: Boton<T>[]; elegido: string; alElegir: (clave: string) => void; nivelDe: (b: Boton<string>) => number | null; alNivel: (clave: string, n: number) => void; nombre: string }) {
  return (
    <ul className="maniobras" role="group" aria-label={nombre}>
      {lista.map((x) => {
        const k = clave(x);
        const si = k === elegido;
        return (
          <li key={k} className={si ? "elegida" : ""}>
            <button type="button" aria-pressed={si} onClick={() => alElegir(k)}>
              <b>{x.nombre}</b>
              <small>{x.detalle}</small>
            </button>
            {si && (x.niveles?.length ?? 0) > 1 && (
              <span className="niveles">
                {x.niveles!.map((n) => (
                  <button key={n} type="button" aria-pressed={nivelDe(x) === n} onClick={() => alNivel(k, n)}>
                    {n === 0 ? "Gratis" : `Nivel ${n}`}
                  </button>
                ))}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Toque({ nombre, detalle, si, alTocar }: { nombre: string; detalle: string; si: boolean; alTocar: () => void }) {
  return (
    <button type="button" className="toque" aria-pressed={si} onClick={alTocar}>
      <i className="marca">{si && <Icono n="si" />}</i>
      <span>
        <b>{nombre}</b>
        <small>{detalle}</small>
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
