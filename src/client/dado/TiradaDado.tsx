import { useEffect, useRef, useState } from "react";
import type { ResultadoMecanico } from "../tipos";
import { NOMBRE_GRADO } from "../formato";

/** Ventana con el dado 3D: muestra lo que hay que sacar, lanza y enseña el resultado. */
export function TiradaDado({ r, alTerminar }: { r: ResultadoMecanico; alTerminar: () => void }) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const [fase, setFase] = useState<"tirando" | "hecho">("tirando");
  const d = r.dados as { d20: number; modificador: number; bonificacion: number; total: number; cd: number; dificultad: string };
  const aviso = useRef(alTerminar);
  aviso.current = alTerminar;
  const avisado = useRef(false);
  const terminar = useRef(() => {
    if (avisado.current) return;
    avisado.current = true;
    aviso.current();
  });

  useEffect(() => {
    let cancelado = false;
    let destruir = () => {};
    let espera: ReturnType<typeof setTimeout>;
    import("./d20")
      .then(({ crearDado }) => {
        if (cancelado || !lienzo.current) return;
        const dado = crearDado(lienzo.current);
        destruir = () => dado.destruir();
        return dado.tirar(d.d20);
      })
      .catch(() => undefined) // sin WebGL: se muestra solo el resultado
      .then(() => {
        if (cancelado) return;
        setFase("hecho");
        espera = setTimeout(() => terminar.current(), 1600);
      });
    return () => {
      cancelado = true;
      clearTimeout(espera);
      destruir();
    };
  }, [d.d20]);

  const sig = (n: number) => (n >= 0 ? `+${n}` : `${n}`);
  const mod = d.modificador + (d.bonificacion ?? 0);
  return (
    <div className="velo-dado" onClick={() => fase === "hecho" && terminar.current()}>
      <div className="caja-dado">
        <p className="dado-titulo">{r.nombreMovimiento}</p>
        <p className="dado-objetivo">
          Necesitas <strong>{d.cd}</strong> <span>({d.dificultad})</span>
        </p>
        <canvas ref={lienzo} className="lienzo-dado" />
        <p className="dado-cuenta">
          {fase === "hecho" ? (
            <>
              {d.d20} {sig(d.modificador)}
              {d.bonificacion ? ` ${sig(d.bonificacion)}` : ""} = <strong>{d.total}</strong>
            </>
          ) : (
            <>Modificador {sig(mod)}</>
          )}
        </p>
        <p className={`dado-grado ${fase === "hecho" ? r.grado : ""}`}>{fase === "hecho" ? NOMBRE_GRADO[r.grado] : "\u00a0"}</p>
      </div>
    </div>
  );
}
