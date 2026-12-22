import { useState } from "react";
import { CARACTERISTICAS, HABILIDADES, NOMBRE_DANO } from "../../engine/srd5/datos/base";
import { clase, ESTILOS, INVOCACIONES, ORDENES } from "../../engine/srd5/datos/clases";
import { arma, MAESTRIAS } from "../../engine/srd5/datos/equipo";
import { DOTES, especie, trasfondo } from "../../engine/srd5/datos/origenes";
import { ataques, caracteristica, claseArmadura, competencia, habilidad, iniciativa, modDe, pasiva, rasgosDe, resistencias, salvacion, usosMax, usosQuedan, velocidad, type Ficha5e } from "../../engine/srd5/ficha";
import { menuCuidados } from "../../engine/srd5/menu";
import { lista, metros, minuscula, nombreDano, sig } from "../formato";
import type { Manos } from "./Cuaderno";
import { GuiaCombate } from "./Ayuda";
import { Dado20, Icono } from "./Iconos";

export function FichaCompleta({ f, manos }: { f: Ficha5e; manos: Manos }) {
  const [guia, setGuia] = useState(false);
  return (
    <div className="ficha">
      <button type="button" className="enlace" onClick={() => setGuia(true)}>
        Qué significa todo esto
      </button>
      {guia && <GuiaCombate alCerrar={() => setGuia(false)} />}
      <Reponerse f={f} manos={manos} />
      <Numeros f={f} />
      <Ataques f={f} />
      <Habilidades f={f} />
      <Rasgos f={f} />
    </div>
  );
}

/** Curas y descansos, para cuando no hay pelea. */
function Reponerse({ f, manos }: { f: Ficha5e; manos: Manos }) {
  if (f.combate || f.muerte || f.muerto) return null;
  const nada = { objetivo: null, nivel: null } as const;
  return (
    <section>
      <h3>Reponerse</h3>
      <ul className="hacer">
        {f.forma && (
          <li>
            <button type="button" disabled={manos.quieto} onClick={() => manos.actuar("Volver a mi forma", { tipo: "volver_forma" })}>
              <b>Volver a tu forma</b>
              <small>Dejas de ser un animal</small>
            </button>
          </li>
        )}
        {menuCuidados(f).map((b) => (
          <li key={b.tipo}>
            <button type="button" disabled={manos.quieto} onClick={() => manos.actuar(b.nombre, { tipo: "maniobra", maniobra: { accion: null, adicional: { tipo: b.tipo, ref: b.ref, ...nada }, libres: [] }, enemigos: [], sorpresa: false })}>
              <b>{b.nombre}</b>
              <small>{b.detalle}</small>
            </button>
          </li>
        ))}
        <li>
          <button type="button" disabled={manos.quieto} onClick={() => manos.actuar("Descansar una hora", { tipo: "descanso", largo: false })}>
            <b>Descanso corto</b>
            <small>
              Una hora. Te curas con tus dados de golpe ({f.dadosGolpe} de {f.nivel}, d{clase(f.clase).dado})
            </small>
          </button>
        </li>
        <li>
          <button type="button" disabled={manos.quieto || f.descansado} onClick={() => manos.actuar("Dormir hasta el amanecer", { tipo: "descanso", largo: true })}>
            <b>Descanso largo</b>
            <small>{f.descansado ? "Ya has dormido hoy: espera a la noche" : "Toda la noche. Lo recuperas todo"}</small>
          </button>
        </li>
      </ul>
    </section>
  );
}

function Numeros({ f }: { f: Ficha5e }) {
  const ca = claseArmadura(f);
  const res = resistencias(f);
  return (
    <section>
      <h3>Características</h3>
      <ul className="seis">
        {CARACTERISTICAS.map(({ id, nombre }) => {
          const m = modDe(f, id);
          const s = salvacion(f, id);
          return (
            <li key={id} className={m > 0 ? "pos" : m < 0 ? "neg" : ""}>
              <Dado20 valor={sig(m)} lleno={m > 0} />
              <span>
                <b>{nombre}</b>
                <small>
                  {caracteristica(f, id)}, salvación {s.comp ? <strong>{sig(s.total)}</strong> : sig(s.total)}
                </small>
              </span>
            </li>
          );
        })}
      </ul>
      <dl className="datos">
        <dt>Clase de armadura</dt>
        <dd>
          {ca.total} <small>({ca.detalle.toLocaleLowerCase("es")})</small>
        </dd>
        <dt>Iniciativa</dt>
        <dd>{sig(iniciativa(f))}</dd>
        <dt>Velocidad</dt>
        <dd>{metros(velocidad(f))}</dd>
        <dt>Competencia</dt>
        <dd>{sig(competencia(f))}</dd>
        <dt>Percepción pasiva</dt>
        <dd>{pasiva(f, "percepcion")}</dd>
        {res.length > 0 && (
          <>
            <dt>Resiste el daño</dt>
            <dd>{lista(res.map((t) => NOMBRE_DANO[t]))}</dd>
          </>
        )}
      </dl>
    </section>
  );
}

function Ataques({ f }: { f: Ficha5e }) {
  return (
    <section>
      <h3>Ataques</h3>
      <ul className="tabla">
        {ataques(f).map((a) => (
          <li key={a.id}>
            <b>{sig(a.bono)}</b>
            <span>
              {a.nombre}
              <small>
                {a.dano} {nombreDano(a.tipo)}
                {a.maestria && `. ${MAESTRIAS[a.maestria].nombre}: ${minuscula(MAESTRIAS[a.maestria].texto)}`}
              </small>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Habilidades({ f }: { f: Ficha5e }) {
  return (
    <section>
      <h3>Habilidades</h3>
      <ul className="lista-hab">
        {HABILIDADES.map(({ id, nombre, para, car }) => {
          const h = habilidad(f, id);
          const sabe = f.pericias.includes(id) ? "doble" : f.competencias.includes(id) ? "si" : "";
          return (
            <li key={id} className={sabe} title={`Sirve para ${para}.`}>
              <i className="punto" aria-label={sabe === "doble" ? "Pericia" : sabe ? "Competencia" : undefined} />
              {nombre}
              <small>{CARACTERISTICAS.find((c) => c.id === car)!.corto}</small>
              <b>{sig(h.total)}</b>
            </li>
          );
        })}
      </ul>
      <p className="ayuda">Un punto: competencia. Dos: pericia, que suma el doble.</p>
    </section>
  );
}

function Rasgos({ f }: { f: Ficha5e }) {
  const c = clase(f.clase);
  const elegido = [
    ...ESTILOS.filter((x) => x.id === f.estilo),
    ...(ORDENES[c.id] ?? []).filter((x) => x.id === f.orden),
    ...INVOCACIONES.filter((x) => f.invocaciones.includes(x.id)),
  ];
  const esp = especie(f.especie);
  const linaje = esp.linajes?.opciones.find((l) => l.id === f.linaje);
  const conUsos = (id: string) => {
    const max = usosMax(f, id);
    return max > 0 ? { max, quedan: usosQuedan(f, id) } : null;
  };
  const grupos: [string, { id: string; nombre: string; texto: string; usos?: { max: number; quedan: number } | null }[]][] = [
    [f.nivel >= 3 ? `${c.nombre}, ${c.subclase.nombre}` : c.nombre, [...rasgosDe(f).filter((r) => !["mejora", "estilo"].includes(r.id)).map((r) => ({ ...r, usos: conUsos(r.id) })), ...elegido]],
    [linaje ? `${esp.nombre}, ${minuscula(linaje.nombre)}` : esp.nombre, [...esp.rasgos.filter((r) => (r.nivel ?? 1) <= f.nivel).map((r) => ({ ...r, usos: conUsos(r.id) })), ...(linaje ? [{ ...linaje, usos: f.especie === "goliat" ? conUsos("gigante") : null }] : [])]],
    [trasfondo(f.trasfondo).nombre, DOTES.filter((d) => f.dotes.includes(d.id)).map((d) => ({ ...d }))],
  ];
  const maestrias = f.maestrias.map((m) => arma(m)).filter((a) => a !== undefined);
  return (
    <section>
      <h3>Rasgos</h3>
      {grupos.map(([titulo, rasgos]) => (
        <details key={titulo} open={titulo === grupos[0]![0]}>
          <summary>
            {titulo} <Icono n="chevron" />
          </summary>
          <dl className="rasgos">
            {rasgos.map((r) => (
              <div key={r.id}>
                <dt>
                  {r.nombre}
                  {r.usos && <Usos {...r.usos} />}
                </dt>
                <dd>{r.id === "maestria" && maestrias.length ? `Con ${lista(maestrias.map((a) => `${minuscula(a.nombre)} (${minuscula(MAESTRIAS[a.maestria].nombre)})`))}.` : r.texto}</dd>
              </div>
            ))}
          </dl>
        </details>
      ))}
    </section>
  );
}

/** Usos que quedan: bolitas si son pocos, número si son muchos. */
export function Usos({ quedan, max }: { quedan: number; max: number }) {
  if (max > 6)
    return (
      <span className="usos-num">
        {quedan} de {max}
      </span>
    );
  return (
    <span className="usos" role="img" aria-label={`Quedan ${quedan} de ${max} usos`}>
      {Array.from({ length: max }, (_, i) => (
        <i key={i} className={i < quedan ? "si" : ""} />
      ))}
    </span>
  );
}
