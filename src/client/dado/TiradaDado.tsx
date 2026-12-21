import { useCallback, useEffect, useRef, useState } from "react";
import type { Luz } from "../../comun/escenas";
import { Dado20 } from "../comp/Iconos";
import { EXPLICA_GRADO, necesita, NOMBRE_GRADO, sig, TONO_GRADO } from "../formato";
import { preferencias } from "../preferencias";
import type { DadosD20, ResultadoMecanico } from "../tipos";
import type { DadoD20 } from "./d20";
import { prepararSonido } from "./sonido";

const TINTE: Record<string, string> = { oro: "#8a5a08", bien: "#0f5e4c", medio: "#8a4a0c", mal: "#8a1d12" };

/**
 * El momento de la tirada: enseña qué hay que sacar y por qué, deja que el
 * jugador lance el dado y cuenta el resultado.
 */
export function TiradaDado({ r, luz, alTerminar }: { r: ResultadoMecanico; luz: Luz; alTerminar: () => void }) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const dado = useRef<DadoD20 | null>(null);
  const [fase, setFase] = useState<"mano" | "rueda" | "hecho">("mano");
  const [sin3d, setSin3d] = useState(false);
  const d = r.dados as unknown as DadosD20;
  const tono = TONO_GRADO[r.grado] ?? "medio";
  const avisado = useRef(false);
  const aviso = useRef(alTerminar);
  aviso.current = alTerminar;

  const terminar = useCallback(() => {
    if (avisado.current) return;
    avisado.current = true;
    aviso.current();
  }, []);

  const lanzado = useRef(false);
  const lanzar = useCallback(() => {
    if (lanzado.current) return;
    lanzado.current = true;
    if (preferencias().sonido) prepararSonido();
    setFase("rueda");
    const fin = () => setFase("hecho");
    if (dado.current) void dado.current.lanzar().then(fin);
    else setTimeout(fin, 500);
  }, []);

  useEffect(() => {
    let vivo = true;
    let mio: DadoD20 | null = null;
    import("./d20")
      .then((m) => (vivo && lienzo.current ? m.crearDado(lienzo.current, { resultado: d.d20, luz, sonido: preferencias().sonido, tinte: TINTE[tono]! }) : null))
      .then((x) => {
        if (!vivo) return x?.destruir();
        mio = dado.current = x;
        if (preferencias().tirarSolo) setTimeout(() => vivo && lanzar(), 700);
      })
      .catch(() => {
        // Sin WebGL: se muestra el número sin animación.
        if (!vivo) return;
        setSin3d(true);
        if (preferencias().tirarSolo) lanzar();
      });
    boton.current?.focus({ preventScroll: true });
    // Los modos de desarrollo de React montan dos veces.
    lanzado.current = false;
    return () => {
      vivo = false;
      dado.current = null;
      mio?.destruir();
    };
    // La tirada no cambia mientras la ventana está abierta.
  }, []);

  useEffect(() => {
    // El resultado espera a que el jugador lo lea, salvo que haya pedido tiradas automáticas.
    if (fase !== "hecho" || !preferencias().tirarSolo) return;
    const t = setTimeout(terminar, 4200);
    return () => clearTimeout(t);
  }, [fase, terminar]);

  const extra = d.bonificacion || 0;
  const conf = d.confianza || 0;
  const n = necesita(d.cd, d.modificador + extra + conf);
  const pulsar = () => (fase === "mano" ? lanzar() : fase === "hecho" ? terminar() : undefined);

  return (
    <div className={`tirada-dado fase-${fase} t-${tono}`} role="dialog" aria-modal="true" aria-label={`Tirada de ${r.nombreMovimiento}`} onClick={pulsar}>
      <canvas ref={lienzo} />
      {sin3d && fase === "hecho" && <Dado20 valor={d.d20} lleno clase="dado-plano" />}
      <header>
        <h2>{r.nombreMovimiento}</h2>
        {d.motivo && <p>{d.motivo}</p>}
      </header>
      <footer>
        {fase === "hecho" ? (
          <div className="resultado" aria-live="assertive">
            <p className="grado">{NOMBRE_GRADO[r.grado]}</p>
            <p className="explica">{EXPLICA_GRADO[r.grado]}</p>
            <p className="suma">
              <span>
                <b>{d.d20}</b> dado
              </span>
              <span>
                <b>{sig(d.modificador)}</b> {r.nombreMovimiento.toLocaleLowerCase("es")}
              </span>
              {conf !== 0 && (
                <span>
                  <b>{sig(conf)}</b> confianza
                </span>
              )}
              {extra !== 0 && (
                <span>
                  <b>{sig(extra)}</b> situación
                </span>
              )}
              <span className="total">
                <b>{d.total}</b> de {d.cd}
              </span>
            </p>
            {d.mejora != null && (
              <p className="mejora">
                {r.nombreMovimiento} mejora a {sig(d.mejora)}
              </p>
            )}
          </div>
        ) : (
          <div className="objetivo">
            <p className="falta">
              Saca <b>{n}</b> {n < 20 && "o más"}
            </p>
            <p className="cuenta">
              Dificultad {d.dificultad.toLocaleLowerCase("es")}, {d.cd}. Tienes {sig(d.modificador)} en {r.nombreMovimiento.toLocaleLowerCase("es")}
              {conf !== 0 && `, ${sig(conf)} por la confianza de ${d.pnj}`}
              {extra !== 0 && `, ${sig(extra)} por la situación`}.
            </p>
          </div>
        )}
        <button ref={boton} className="boton" disabled={fase === "rueda"}>
          {fase === "mano" ? "Tirar el dado" : fase === "rueda" ? "Rodando…" : "Seguir"}
        </button>
      </footer>
    </div>
  );
}
