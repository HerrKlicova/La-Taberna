import { DIFICULTADES, esCar, esDif, esHab } from "../../engine/srd5/datos/base";
import type { Ficha5e } from "../../engine/srd5/ficha";
import { actitudDe, fuentesPrueba, nombrePrueba, suma, ventajaDe } from "../../engine/srd5/tiradas";
import { minuscula, necesita, probabilidad, sig } from "../formato";
import type { Opcion, Pnj } from "../tipos";
import { Dado20, Icono } from "./Iconos";

/** Lo que hay que sacar en una opción con tirada, calculado con las mismas reglas que la resuelven. */
function anuncio(o: Opcion, f: Ficha5e, pnjs: Pnj[]) {
  if (!o.habilidad || !(esHab(o.habilidad) || esCar(o.habilidad))) return null;
  const pnj = o.pnj ? pnjs.find((p) => p.nombre === o.pnj) : undefined;
  const s = fuentesPrueba(f, o.habilidad, actitudDe(pnj?.confianza));
  const dif = DIFICULTADES[esDif(o.dificultad) ? o.dificultad : "media"];
  const mod = suma(s.partes);
  const ventaja = ventajaDe(s.ventajas, s.desventajas);
  const n = necesita(dif.cd, mod)!;
  return { n, prob: probabilidad(n, ventaja), ventaja, porque: ventaja === 1 ? s.ventajas : s.desventajas, texto: `${nombrePrueba(o.habilidad)} ${sig(mod)}, dificultad ${minuscula(dif.nombre)}` };
}

/** Lo que propone el director. Cada opción enseña la tirada antes de elegirla. */
export function Opciones({ opciones, ficha, pnjs, alElegir }: { opciones: Opcion[]; ficha: Ficha5e; pnjs: Pnj[]; alElegir: (o: Opcion, i: number) => void }) {
  return (
    <ol className="opciones">
      {opciones.map((o, i) => {
        const a = anuncio(o, ficha, pnjs);
        const riesgo = !a ? (o.habilidad ? "medio" : "sin") : a.prob >= 0.6 ? "bien" : a.prob >= 0.35 ? "medio" : "mal";
        return (
          <li key={i}>
            <button type="button" className={`opcion t-${riesgo}`} onClick={() => alElegir(o, i)}>
              {a ? (
                <Dado20 valor={a.n > 20 ? "–" : a.n === 20 ? "20" : `${a.n}+`} />
              ) : o.habilidad ? (
                <Dado20 valor="?" />
              ) : (
                <span className="paso">
                  <Icono n="enviar" />
                </span>
              )}
              <span className="que">
                {o.texto}
                {a && (
                  <small>
                    {a.texto}
                    {a.ventaja !== 0 && `. ${a.ventaja === 1 ? "Con ventaja" : "Con desventaja"}: ${a.porque.join(", ")}`}
                    {a.n > 20 && ". Ni con un 20"}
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
