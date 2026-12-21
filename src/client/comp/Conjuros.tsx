import { useState } from "react";
import { CARACTERISTICAS, NOMBRE_CAR } from "../../engine/srd5/datos/base";
import { clase } from "../../engine/srd5/datos/clases";
import { conjuro, conjurosDe, type Conjuro } from "../../engine/srd5/datos/conjuros";
import { ataqueConjuros, carConjuros, cdConjuros, conjurosListos, espacios, nivelesPara, nivelMaxConjuro, puedePreparar, type Ficha5e } from "../../engine/srd5/ficha";
import { impideConjuros } from "../../engine/srd5/menu";
import { sig } from "../formato";
import { Dialogo } from "./Ajustes";
import type { Manos } from "./Cuaderno";
import { cosaConjuro, Escoger, metaConjuro } from "./Escoger";
import { Usos } from "./Ficha";

export function Conjuros({ f, manos }: { f: Ficha5e; manos: Manos }) {
  const [preparando, setPreparando] = useState(false);
  const todos = conjurosListos(f).map((id) => conjuro(id)!);
  const niveles = [...new Set(todos.map((c) => c.nivel))].sort();
  const deClase = clase(f.clase).conjuros;
  const impide = impideConjuros(f);
  return (
    <div className="conjuros">
      <dl className="datos">
        <dt>Lanza con</dt>
        <dd>{NOMBRE_CAR[carConjuros(f)]}</dd>
        <dt>Ataque de conjuro</dt>
        <dd>{sig(ataqueConjuros(f))}</dd>
        <dt>CD para resistirse</dt>
        <dd>{cdConjuros(f)}</dd>
        {espacios(f).map((e) => (
          <div key={e.nivel} className="fila">
            <dt>Espacios de nivel {e.nivel}</dt>
            <dd>
              <Usos quedan={e.quedan} max={e.max} />
            </dd>
          </div>
        ))}
      </dl>
      {f.combate ? <p className="ayuda">En pleno combate los conjuros se lanzan desde la pelea.</p> : impide && <p className="ayuda">{impide}</p>}
      {deClase &&
        (puedePreparar(f) ? (
          <button type="button" className="boton menor" disabled={manos.quieto} onClick={() => setPreparando(true)}>
            Cambiar los preparados
          </button>
        ) : (
          !f.combate && <p className="ayuda">Los preparados se pueden cambiar después de un descanso largo.</p>
        ))}
      {niveles.map((n) => (
        <section key={n}>
          <h3>{n ? `Nivel ${n}` : "Trucos"}</h3>
          <ul>
            {todos
              .filter((c) => c.nivel === n)
              .map((c) => (
                <Uno key={c.id} c={c} f={f} manos={manos} parado={!!f.combate || !!impide} />
              ))}
          </ul>
        </section>
      ))}
      {preparando && <Preparar f={f} manos={manos} alCerrar={() => setPreparando(false)} />}
    </div>
  );
}

function Uno({ c, f, manos, parado }: { c: Conjuro; f: Ficha5e; manos: Manos; parado: boolean }) {
  const niveles = nivelesPara(f, c.id);
  const reaccion = c.tiempo === "reaccion";
  // Los que recaen sobre uno mismo se lanzan sin escribir nada; el resto necesita saber contra quién o para qué.
  const propio = c.mec?.t === "cura" || c.mec?.t === "temporales" || c.mec?.t === "efecto";
  const lanzar = (nivel: number, objetivo: string | null = null) => {
    const a = { ref: c.id, objetivo, nivel };
    const adicional = c.tiempo === "adicional";
    manos.actuar(`Lanzar ${c.nombre}${objetivo ? ` (${NOMBRE_CAR[objetivo as keyof typeof NOMBRE_CAR]})` : ""}${nivel > c.nivel ? ` a nivel ${nivel}` : ""}`, {
      tipo: "maniobra",
      maniobra: { accion: adicional ? null : { tipo: "conjuro", ...a }, adicional: adicional ? { tipo: "conjuro", ...a } : null, libres: [] },
      enemigos: [],
      sorpresa: false,
    });
  };
  const inutil = c.mec?.t === "cura" && f.pg >= f.pgMax;
  return (
    <li>
      <h4>{c.nombre}</h4>
      <p className="meta">{metaConjuro(c, false)}</p>
      <p>{c.texto}</p>
      {!parado && !reaccion && (
        <div className="botones">
          {!niveles.length ? (
            <small>No te quedan espacios.</small>
          ) : c.id === "mejorar_caracteristica" ? (
            CARACTERISTICAS.filter((x) => x.id !== "con").map((x) => (
              <button key={x.id} type="button" className="boton menor" disabled={manos.quieto} onClick={() => lanzar(niveles[0]!, x.id)}>
                {x.nombre}
              </button>
            ))
          ) : propio ? (
            <>
              {!inutil &&
                niveles.map((n) => (
                  <button key={n} type="button" className="boton menor" disabled={manos.quieto} onClick={() => lanzar(n)}>
                    {n === 0 ? (c.nivel ? "Lanzar sin gastar espacio" : "Lanzar") : niveles.length > 1 ? `Lanzar con un espacio de nivel ${n}` : "Lanzar sobre ti"}
                  </button>
                ))}
              <button type="button" className="boton menor" disabled={manos.quieto} onClick={() => manos.proponer(`Lanzar ${c.nombre} sobre `)}>
                Sobre otra persona
              </button>
            </>
          ) : (
            <button type="button" className="boton menor" disabled={manos.quieto} onClick={() => manos.proponer(`Lanzar ${c.nombre} ${c.mec ? "contra" : "para"} `)}>
              Lanzar
            </button>
          )}
        </div>
      )}
      {reaccion && <p className="ayuda">Salta en combate, como reacción.</p>}
    </li>
  );
}

function Preparar({ f, manos, alCerrar }: { f: Ficha5e; manos: Manos; alCerrar: () => void }) {
  const [ids, setIds] = useState(f.preparados);
  const [error, setError] = useState("");
  const n = clase(f.clase).conjuros!.preparados[f.nivel]!;
  return (
    <Dialogo titulo="Preparar conjuros" alCerrar={alCerrar}>
      <Escoger titulo="Para hoy" n={n} abierta elegidas={ids} opciones={conjurosDe(clase(f.clase).id, nivelMaxConjuro(f)).filter((c) => !f.siempre.includes(c.id)).map((c) => cosaConjuro(c.id, true))} alCambiar={setIds} />
      {error && <p className="aviso t-mal">{error}</p>}
      <button type="button" className="boton" onClick={() => manos.ajustar({ tipo: "conjuros", ids }).then(alCerrar, (e: Error) => setError(e.message))}>
        Guardar
      </button>
    </Dialogo>
  );
}
