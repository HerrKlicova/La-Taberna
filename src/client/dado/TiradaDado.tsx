import { useCallback, useEffect, useRef, useState } from "react";
import type { Luz } from "../../comun/escenas";
import { suma, type Tirada } from "../../engine/srd5/tiradas";
import { Dado20 } from "../comp/Iconos";
import { mayuscula, minuscula, necesita, nombreDano, partesFijas, sig, veredicto } from "../formato";
import { preferencias } from "../preferencias";
import type { DadoD20 } from "./d20";
import { prepararSonido } from "./sonido";

const TINTE: Record<string, string> = { oro: "#8a5a08", bien: "#0f5e4c", medio: "#8a4a0c", mal: "#8a1d12" };

/** Motivos de ventaja o desventaja: se saben antes de tirar. */
const esPrevia = (n: string) => /^(Ventaja|Desventaja|Se anulan):/.test(n);

/** Lo que hay que sacar, en palabras. */
function falta(t: Tirada): React.ReactNode {
  if (t.tipo === "muerte")
    return (
      <>
        Saca <b>10</b> o más
      </>
    );
  const n = necesita(t.objetivo, suma(partesFijas(t)), t.tipo === "ataque");
  if (n === null) return "A ver quién es más rápido";
  if (n > 20) return "Ni un 20 basta";
  if (n <= 1) return "Con cualquier número";
  return (
    <>
      Saca <b>{n}</b> {n < 20 && "o más"}
    </>
  );
}

/**
 * El momento de la tirada: enseña qué hay que sacar y por qué, deja que el
 * jugador lance el dado y cuenta el resultado.
 */
export function TiradaDado({ t, luz, quedan, alTerminar, alSaltar }: { t: Tirada; luz: Luz; /** Tiradas que vienen detrás de esta. */ quedan: number; alTerminar: () => void; alSaltar: () => void }) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const dado = useRef<DadoD20 | null>(null);
  const [fase, setFase] = useState<"mano" | "rueda" | "hecho">("mano");
  const [sin3d, setSin3d] = useState(false);
  const v = veredicto(t);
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
      .then((m) => (vivo && lienzo.current ? m.crearDado(lienzo.current, { resultado: t.d20, descartado: t.descartado, luz, sonido: preferencias().sonido, tinte: TINTE[v.tono]! }) : null))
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
    const x = setTimeout(terminar, 4200);
    return () => clearTimeout(x);
  }, [fase, terminar]);

  const fijas = partesFijas(t);
  const previas = t.notas.filter(esPrevia);
  const despues = t.notas.filter((n) => !esPrevia(n));
  const pulsar = () => (fase === "mano" ? lanzar() : fase === "hecho" ? terminar() : undefined);

  return (
    <div className={`tirada-dado fase-${fase} t-${v.tono}`} role="dialog" aria-modal="true" aria-label={`Tirada: ${t.titulo}`} onClick={pulsar}>
      <canvas ref={lienzo} />
      {sin3d && fase === "hecho" && <Dado20 valor={t.d20} lleno clase="dado-plano" />}
      <header>
        <h2>{t.tipo === "ataque" ? `Ataque: ${minuscula(t.titulo)}` : t.titulo}</h2>
        {t.detalle && <p>{mayuscula(t.detalle)}</p>}
      </header>
      <footer>
        {fase === "hecho" ? (
          <div className="resultado" aria-live="assertive">
            <p className="grado">{v.titulo}</p>
            {t.dano ? (
              <p className="explica">
                {t.dano.total} de daño {nombreDano(t.dano.tipo)}. {t.grado === "critico" && v.explica}
              </p>
            ) : (
              <p className="explica">{v.explica}</p>
            )}
            <p className="suma">
              <span>
                <b>{t.d20}</b> dado
              </span>
              {t.partes
                .filter((p) => p.valor !== 0)
                .map((p, i) => (
                  <span key={i}>
                    <b>{sig(p.valor)}</b> {minuscula(p.nombre)}
                  </span>
                ))}
              {t.tipo !== "muerte" && (
                <span className="total">
                  <b>{t.total}</b> {t.objetivo === null ? "en total" : `de ${t.objetivo}`}
                </span>
              )}
            </p>
            {t.descartado !== null && <p className="explica">El otro dado, {t.descartado}, no cuenta.</p>}
            {despues.map((n, i) => (
              <p key={i} className="explica">
                {n}
              </p>
            ))}
          </div>
        ) : (
          <div className="objetivo">
            <p className="falta">{falta(t)}</p>
            <p className="cuenta">
              {t.objetivo !== null && t.tipo !== "muerte" && `${t.contra === "CA" ? "Armadura" : "Dificultad"} ${t.objetivo}. `}
              {fijas.length > 0 &&
                `${fijas.some((p) => p.valor < 0) ? "Tienes" : "Sumas"} ${fijas
                  .filter((p) => p.valor !== 0 || fijas.length === 1)
                  .map((p) => `${sig(p.valor)} de ${minuscula(p.nombre)}`)
                  .join(" y ")}.`}
              {t.tipo === "muerte" && "Tres aciertos y te estabilizas. Tres fallos y se acabó."}
            </p>
            {previas.map((n) => (
              <p key={n} className="ventaja">
                {n}
                {t.ventaja === 1 ? ". Dos dados, vale el más alto." : t.ventaja === -1 ? ". Dos dados, vale el más bajo." : "."}
              </p>
            ))}
          </div>
        )}
        <button ref={boton} className="boton" disabled={fase === "rueda"}>
          {fase === "mano" ? (t.ventaja ? "Tirar los dados" : "Tirar el dado") : fase === "rueda" ? "Rodando…" : quedan ? "Siguiente tirada" : "Seguir"}
        </button>
        {quedan > 0 && fase !== "rueda" && (
          <button
            type="button"
            className="enlace"
            onClick={(e) => {
              e.stopPropagation();
              alSaltar();
            }}
          >
            {fase === "mano" ? "Saltar las tiradas de este turno" : `Saltar ${quedan === 1 ? "la que queda" : `las ${quedan} que quedan`}`}
          </button>
        )}
      </footer>
    </div>
  );
}
