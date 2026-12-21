import { CARACTERISTICAS, HABILIDADES, MATRIZ, NOMBRE_CAR, NOMBRE_HAB, type Car, type Hab } from "../../engine/srd5/datos/base";
import { clase, CLASES, ESTILOS, INVOCACIONES, N_INVOCACIONES, ORDENES } from "../../engine/srd5/datos/clases";
import { conjurosDe } from "../../engine/srd5/datos/conjuros";
import { DOTES, especie, ESPECIES, trasfondo, TRASFONDOS } from "../../engine/srd5/datos/origenes";
import { ataques, claseArmadura, habilidad, habilidadesElegibles, modDe, nombreRef, velocidad, type Ficha5e } from "../../engine/srd5/ficha";
import { FIGURA_CLASE, FIGURAS } from "../arte/Emblema";
import { nTrucos, type Eleccion } from "../crear";
import { lista, metros, minuscula, nombreDano, sig } from "../formato";
import { Elegir } from "./Ajustes";
import { cosaConjuro, Escoger } from "./Escoger";
import { Dado20 } from "./Iconos";

interface Paso {
  e: Eleccion;
  /** Ficha que saldría con lo elegido. */
  f: Ficha5e | null;
  cambiar: (c: Partial<Eleccion>) => void;
}

export function PasoClase({ e, cambiar }: Paso) {
  const c = clase(e.clase);
  return (
    <section>
      <h2>¿A qué se dedica?</h2>
      <p className="ayuda">La clase decide cómo pelea y qué sabe hacer. Al subir de nivel aprende cosas nuevas.</p>
      <div className="oficios clases" role="radiogroup" aria-label="Clase">
        {CLASES.map((x) => (
          <button key={x.id} type="button" role="radio" aria-checked={x.id === e.clase} onClick={() => cambiar({ clase: x.id })}>
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
              {FIGURAS[FIGURA_CLASE[x.id]!]}
            </svg>
            <b>{x.nombre}</b>
            <small>{x.descripcion}</small>
          </button>
        ))}
      </div>
      <div className="detalle-clase">
        <h3>Al empezar, {minuscula(c.nombre)}</h3>
        <dl>
          {c.rasgos
            .filter((r) => r.nivel === 1)
            .map((r) => (
              <div key={r.id}>
                <dt>{r.nombre}</dt>
                <dd>{r.texto}</dd>
              </div>
            ))}
          <div>
            <dt>A nivel 3, {c.subclase.nombre}</dt>
            <dd>{c.subclase.descripcion}</dd>
          </div>
        </dl>
      </div>
      {c.equipo.length > 1 ? (
        <Elegir titulo="Equipo" valor={String(e.equipo)} opciones={c.equipo.map((k, i) => [String(i), k.nombre])} alCambiar={(v) => cambiar({ equipo: Number(v) })} />
      ) : null}
      <p className="ayuda">
        Lleva {lista(c.equipo[e.equipo]!.objetos.map(([id, n]) => (n > 1 ? `${n} × ${minuscula(nombreRef(id))}` : minuscula(nombreRef(id)))))}. {c.equipo[e.equipo]!.otros.length > 0 && `También ${lista(c.equipo[e.equipo]!.otros.map((o) => minuscula(o.replace(/ \(.*/, ""))))}.`}
      </p>
    </section>
  );
}

export function PasoOrigen({ e, cambiar }: Paso) {
  const esp = especie(e.especie);
  const t = trasfondo(e.trasfondo);
  const dote = DOTES.find((d) => d.id === t.dote)!;
  return (
    <section>
      <h2>¿De qué pueblo es?</h2>
      <div className="origenes" role="radiogroup" aria-label="Especie">
        {ESPECIES.map((x) => (
          <button key={x.id} type="button" role="radio" aria-checked={x.id === e.especie} onClick={() => cambiar({ especie: x.id })}>
            <b>{x.nombre}</b>
            <small>{x.descripcion}</small>
          </button>
        ))}
      </div>
      {esp.linajes && (
        <Escoger key={esp.id} titulo={esp.linajes.pregunta} n={1} abierta elegidas={[e.linaje ?? ""]} opciones={esp.linajes.opciones.map((l) => ({ id: l.id, nombre: l.nombre, texto: l.texto }))} alCambiar={([l]) => cambiar({ linaje: l! })} />
      )}
      <div className="detalle-clase">
        <dl>
          {esp.rasgos.map((r) => (
            <div key={r.id}>
              <dt>{r.nombre}</dt>
              <dd>{r.texto}</dd>
            </div>
          ))}
          <div>
            <dt>Sentidos y paso</dt>
            <dd>
              Se mueve {metros(esp.velocidad)} por turno{esp.oscuridad ? ` y ve en la oscuridad a ${metros(esp.oscuridad)}` : ""}.
            </dd>
          </div>
        </dl>
      </div>

      <h2>¿Qué hacía antes?</h2>
      <div className="origenes" role="radiogroup" aria-label="Trasfondo">
        {TRASFONDOS.map((x) => (
          <button key={x.id} type="button" role="radio" aria-checked={x.id === e.trasfondo} onClick={() => cambiar({ trasfondo: x.id })}>
            <b>{x.nombre}</b>
            <small>{x.descripcion}</small>
          </button>
        ))}
      </div>
      <p className="ayuda">
        Sabe de {lista(t.habilidades.map((h) => minuscula(NOMBRE_HAB[h])))}. {dote.nombre}: {minuscula(dote.texto)}
      </p>
    </section>
  );
}

export function PasoRasgos({ e, f, cambiar }: Paso) {
  const c = clase(e.clase);
  const orden = ORDENES[c.id];
  const n = nTrucos(e);
  return (
    <section>
      <h2>¿Qué se le da bien?</h2>
      <p className="ayuda">Todo viene puesto como mejor funciona. Cambia lo que quieras o sigue adelante.</p>
      {f && <Resumen f={f} />}
      <Caracteristicas e={e} f={f} cambiar={cambiar} />
      <Habilidades e={e} f={f} cambiar={cambiar} />
      {c.id === "picaro" && (
        <Escoger
          titulo="Pericia (competencia doble)"
          n={2}
          elegidas={e.pericias}
          opciones={(f?.competencias ?? []).map((h) => ({ id: h, nombre: NOMBRE_HAB[h], texto: HABILIDADES.find((x) => x.id === h)!.para }))}
          alCambiar={(pericias) => cambiar({ pericias })}
        />
      )}
      {e.especie === "humano" && (
        <Escoger titulo="Dote de origen" n={1} elegidas={[e.dote ?? ""]} opciones={DOTES.filter((d) => d.id === "habilidoso" || d.id !== trasfondo(e.trasfondo).dote).map((d) => ({ ...d }))} alCambiar={([dote]) => cambiar({ dote: dote! })} />
      )}
      {e.estilo && <Escoger titulo="Estilo de combate" n={1} elegidas={[e.estilo]} opciones={ESTILOS.map((x) => ({ ...x }))} alCambiar={([estilo]) => cambiar({ estilo: estilo! })} />}
      {orden && <Escoger titulo="Vocación" n={1} elegidas={[e.orden ?? ""]} opciones={orden} alCambiar={([o]) => cambiar({ orden: o! })} />}
      {c.id === "brujo" && <Escoger titulo="Invocación" n={N_INVOCACIONES[1]} elegidas={e.invocaciones} opciones={INVOCACIONES.filter((i) => i.nivel <= 1).map((i) => ({ id: i.id, nombre: i.nombre, texto: i.texto }))} alCambiar={(invocaciones) => cambiar({ invocaciones })} />}
      {c.conjuros && (
        <>
          {n > 0 && <Escoger key={`t${c.id}`} titulo="Trucos" n={n} elegidas={e.trucos} opciones={conjurosDe(c.id, 0, true).map((x) => cosaConjuro(x.id))} alCambiar={(trucos) => cambiar({ trucos })} />}
          <Escoger key={`c${c.id}`} titulo="Conjuros de nivel 1" n={c.conjuros.preparados[1]!} elegidas={e.conjuros} opciones={conjurosDe(c.id, 1).map((x) => cosaConjuro(x.id))} alCambiar={(conjuros) => cambiar({ conjuros })} />
        </>
      )}
    </section>
  );
}

/** Lo que más se mira de una ficha. */
export function Resumen({ f }: { f: Ficha5e }) {
  const ca = claseArmadura(f);
  const a = ataques(f)[0]!;
  return (
    <dl className="resumen-ficha">
      <div>
        <dt>Vida</dt>
        <dd>{f.pgMax}</dd>
      </div>
      <div title={ca.detalle}>
        <dt>Armadura</dt>
        <dd>{ca.total}</dd>
      </div>
      <div>
        <dt>Paso</dt>
        <dd>{metros(velocidad(f))}</dd>
      </div>
      <div className="ancho">
        <dt>{a.nombre}</dt>
        <dd>
          {sig(a.bono)}{" "}
          <small>
            {a.dano} {nombreDano(a.tipo)}
          </small>
        </dd>
      </div>
    </dl>
  );
}

function Caracteristicas({ e, f, cambiar }: Paso) {
  const t = trasfondo(e.trasfondo);
  const poner = (car: Car, v: number) => {
    // Cada valor se usa una vez: quien lo tenía se queda con el que se suelta.
    const otra = CARACTERISTICAS.find((x) => e.caracteristicas[x.id] === v)!.id;
    cambiar({ caracteristicas: { ...e.caracteristicas, [otra]: e.caracteristicas[car], [car]: v } });
  };
  const dos = t.caracteristicas.find((x) => e.mejoras[x] === 2) ?? null;
  const uno = t.caracteristicas.find((x) => e.mejoras[x] === 1) ?? null;
  return (
    <section className="escoger">
      <header>
        <h3>Características</h3>
      </header>
      <ul className="caracteristicas">
        {CARACTERISTICAS.map(({ id, nombre, para }) => {
          const m = f ? modDe(f, id) : 0;
          return (
            <li key={id} className={m > 0 ? "pos" : m < 0 ? "neg" : ""}>
              <Dado20 valor={sig(m)} lleno={m > 0} />
              <label htmlFor={`car-${id}`}>
                <b>{nombre}</b>
                <small>{para}</small>
              </label>
              <span className="valor">
                <select id={`car-${id}`} value={e.caracteristicas[id]} onChange={(ev) => poner(id, Number(ev.target.value))}>
                  {MATRIZ.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
                <i>{e.mejoras[id] ? `+${e.mejoras[id]}` : ""}</i>
              </span>
            </li>
          );
        })}
      </ul>
      <Elegir
        titulo={`Por ser ${minuscula(t.nombre)}, mejora`}
        valor={dos ? "dos" : "tres"}
        opciones={[
          ["dos", "2 puntos una y 1 punto otra"],
          ["tres", "1 punto las tres"],
        ]}
        alCambiar={(v) => cambiar({ mejoras: v === "tres" ? Object.fromEntries(t.caracteristicas.map((x) => [x, 1])) : { [t.caracteristicas[0]]: 2, [t.caracteristicas[1]]: 1 } })}
      />
      {dos && (
        <div className="dos-columnas">
          <Elegir titulo="Sube 2 puntos" valor={dos} opciones={t.caracteristicas.map((x) => [x, NOMBRE_CAR[x]])} alCambiar={(x) => cambiar({ mejoras: x === uno ? { [x]: 2, [dos]: 1 } : { [x]: 2, [uno!]: 1 } })} />
          <Elegir titulo="Sube 1 punto" valor={uno ?? ""} opciones={t.caracteristicas.filter((x) => x !== dos).map((x) => [x as string, NOMBRE_CAR[x]])} alCambiar={(x) => cambiar({ mejoras: { [dos]: 2, [x]: 1 } })} />
        </div>
      )}
    </section>
  );
}

function Habilidades({ e, f, cambiar }: Paso) {
  const h = habilidadesElegibles(e);
  const total = h.deClase.n + h.libres;
  const faltan = total - e.habilidades.length;
  // Las que no enseña la clase tienen que caber en las libres.
  const fuera = e.habilidades.filter((x) => !h.deClase.lista.includes(x as Hab)).length;
  const cabe = (id: Hab) => faltan > 0 && (h.deClase.lista.includes(id) || fuera < h.libres);
  return (
    <section className="escoger">
      <header>
        <h3>Habilidades</h3>
        <p aria-live="polite">{faltan > 0 ? `Elige ${faltan} más` : `${total} de ${total}`}</p>
      </header>
      <p className="ayuda">Las marcadas suman tu competencia. {faltan > 0 ? "" : "Quita una para poner otra."}</p>
      <div className="fichas-hab">
        {HABILIDADES.map(({ id, nombre, para }) => {
          const fija = h.fijas.includes(id);
          const si = fija || e.habilidades.includes(id);
          return (
            <button
              key={id}
              type="button"
              aria-pressed={si}
              className={fija ? "fija" : ""}
              disabled={fija || (!si && !cabe(id))}
              title={fija ? `La trae el trasfondo. Sirve para ${para}.` : `Sirve para ${para}.`}
              onClick={() => cambiar({ habilidades: si ? e.habilidades.filter((x) => x !== id) : [...e.habilidades, id] })}
            >
              {nombre}
              <b>{f ? sig(habilidad(f, id).total) : ""}</b>
            </button>
          );
        })}
      </div>
    </section>
  );
}
