import { useState } from "react";
import { CARACTERISTICAS, HABILIDADES, NOMBRE_HAB, type Car, type Hab } from "../../engine/srd5/datos/base";
import { clase, ESTILOS, INVOCACIONES } from "../../engine/srd5/datos/clases";
import { decisionesNivel, type EleccionesNivel, type Ficha5e } from "../../engine/srd5/ficha";
import { Dialogo, Elegir } from "./Ajustes";
import { cosaConjuro, Escoger } from "./Escoger";

const cosaHab = (h: Hab) => ({ id: h, nombre: NOMBRE_HAB[h], texto: HABILIDADES.find((x) => x.id === h)!.para });

export function SubirNivel({ f, alSubir, alCerrar }: { f: Ficha5e; alSubir: (e: EleccionesNivel) => Promise<void>; alCerrar: () => void }) {
  const d = decisionesNivel(f);
  const c = clase(f.clase);
  const preferida = c.prioridad.find((x) => f.caracteristicas[x] <= 18)!;
  const [dos, setDos] = useState<Car>(preferida);
  const [uno, setUno] = useState<Car>(preferida);
  const [e, setE] = useState({
    pericias: d.pericias.lista.slice(0, d.pericias.n) as string[],
    habilidades: d.habilidades.lista.slice(0, d.habilidades.n) as string[],
    estilo: "defensa" as string,
    invocaciones: d.invocaciones.lista.slice(0, d.invocaciones.n),
    trucos: [...(c.conjuros?.trucosRecomendados ?? []).filter((x) => d.trucos.lista.includes(x)), ...d.trucos.lista].filter((x, i, l) => l.indexOf(x) === i).slice(0, d.trucos.n),
    conjuros: [...d.conjuros.recomendados, ...d.conjuros.lista].filter((x, i, l) => l.indexOf(x) === i).slice(0, Math.max(0, d.conjuros.n)),
  });
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const cambia = (x: Partial<typeof e>) => setE({ ...e, ...x });

  const subir = async () => {
    setEnviando(true);
    setError("");
    try {
      await alSubir({ ...e, estilo: d.estilo ? e.estilo : null, mejoras: d.mejora ? (dos === uno ? { [dos]: 2 } : { [dos]: 1, [uno]: 1 }) : null });
      alCerrar();
    } catch (err) {
      setError((err as Error).message);
      setEnviando(false);
    }
  };
  const caben = CARACTERISTICAS.filter((x) => f.caracteristicas[x.id] < 20).map((x) => [x.id, x.nombre] as [Car, string]);

  return (
    <Dialogo titulo={`Nivel ${d.nivel}`} alCerrar={alCerrar}>
      <p>
        Ganas {d.pg} puntos de vida{d.rasgos.some((r) => r.id !== "mejora") ? " y aprendes esto:" : "."}
      </p>
      <dl className="rasgos">
        {d.rasgos
          .filter((r) => r.id !== "mejora")
          .map((r) => (
            <div key={r.id}>
              <dt>{r.nombre}</dt>
              <dd>{r.texto}</dd>
            </div>
          ))}
      </dl>
      {d.mejora && (
        <>
          <p>Reparte 2 puntos. Si eliges la misma dos veces, sube 2.</p>
          <Elegir titulo="Un punto" valor={dos} opciones={caben} alCambiar={setDos} />
          <Elegir titulo="Otro punto" valor={uno} opciones={caben.filter(([x]) => x !== dos || f.caracteristicas[x] <= 18)} alCambiar={setUno} />
        </>
      )}
      {d.estilo && <Escoger titulo="Estilo de combate" n={1} elegidas={[e.estilo]} opciones={ESTILOS.map((x) => ({ ...x }))} alCambiar={([estilo]) => cambia({ estilo: estilo! })} />}
      {d.pericias.n > 0 && <Escoger titulo="Pericia (competencia doble)" n={d.pericias.n} elegidas={e.pericias} opciones={d.pericias.lista.map(cosaHab)} alCambiar={(pericias) => cambia({ pericias })} />}
      {d.habilidades.n > 0 && <Escoger titulo="Habilidades nuevas" n={d.habilidades.n} elegidas={e.habilidades} opciones={d.habilidades.lista.map(cosaHab)} alCambiar={(habilidades) => cambia({ habilidades })} />}
      {d.invocaciones.n > 0 && (
        <Escoger titulo="Invocaciones" n={d.invocaciones.n} elegidas={e.invocaciones} opciones={INVOCACIONES.filter((i) => d.invocaciones.lista.includes(i.id)).map((i) => ({ id: i.id, nombre: i.nombre, texto: i.texto }))} alCambiar={(invocaciones) => cambia({ invocaciones })} />
      )}
      {d.trucos.n > 0 && <Escoger titulo="Trucos nuevos" n={d.trucos.n} elegidas={e.trucos} opciones={d.trucos.lista.map((x) => cosaConjuro(x))} alCambiar={(trucos) => cambia({ trucos })} />}
      {d.conjuros.n > 0 && <Escoger titulo="Conjuros nuevos" n={d.conjuros.n} elegidas={e.conjuros} opciones={d.conjuros.lista.map((x) => cosaConjuro(x, true))} alCambiar={(conjuros) => cambia({ conjuros })} />}
      {error && <p className="aviso t-mal">{error}</p>}
      <button type="button" className="boton grande" disabled={enviando} onClick={() => void subir()}>
        Subir al nivel {d.nivel}
      </button>
    </Dialogo>
  );
}
