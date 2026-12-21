import { bonoConfianza, HABILIDADES_CON_CONFIANZA } from "../../comun/confianza";
import { necesita, NOMBRE_DIFICULTAD, sig } from "../formato";
import type { FichaD20, Opcion, Pnj } from "../tipos";
import { Dado20, Icono } from "./Iconos";

/** Lo que propone el director. Cada opción enseña la tirada antes de elegirla. */
export function Opciones({
  opciones,
  ficha,
  pnjs,
  nombres,
  alElegir,
}: {
  opciones: Opcion[];
  ficha: FichaD20 | null;
  pnjs: Pnj[];
  nombres: Record<string, string>;
  alElegir: (o: Opcion, i: number) => void;
}) {
  return (
    <ol className="opciones">
      {opciones.map((o, i) => {
        const dif = o.dificultad ? NOMBRE_DIFICULTAD[o.dificultad] : null;
        const hab = o.habilidad && ficha ? (nombres[o.habilidad] ?? o.habilidad) : null;
        const mod = hab ? (ficha!.habilidades[o.habilidad!]?.mod ?? 0) : 0;
        const pnj = o.pnj ? pnjs.find((p) => p.nombre === o.pnj) : undefined;
        const conf = pnj && HABILIDADES_CON_CONFIANZA.includes(o.habilidad ?? "") ? bonoConfianza(pnj.confianza ?? 0) : 0;
        const n = hab && dif ? necesita(dif[1], mod + conf) : null;
        const prob = n ? (21 - n) / 20 : 1;
        const riesgo = !hab ? "sin" : prob >= 0.6 ? "bien" : prob >= 0.35 ? "medio" : "mal";
        return (
          <li key={i}>
            <button type="button" className={`opcion t-${riesgo}`} onClick={() => alElegir(o, i)}>
              {n ? (
                <Dado20 valor={n === 20 ? "20" : `${n}+`} />
              ) : hab ? (
                <Dado20 valor="?" />
              ) : (
                <span className="paso">
                  <Icono n="enviar" />
                </span>
              )}
              <span className="que">
                {o.texto}
                {hab && (
                  <small>
                    {hab} {sig(mod)}
                    {conf !== 0 && `, confianza ${sig(conf)}`}
                    {dif && `, ${dif[0].toLocaleLowerCase("es")}`}
                  </small>
                )}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
