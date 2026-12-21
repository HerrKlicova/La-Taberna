import { useEffect, useRef } from "react";
import type { Escena, Luz } from "../../comun/escenas";
import { montar } from "./estampas";

interface Props {
  escena: Escena;
  luz: Luz;
  /** Texto que fija el dibujo: el mismo lugar sale siempre igual. */
  semilla: string;
  nieve?: boolean;
  /** Animada (nieve, fuego, humo…) o quieta. */
  viva?: boolean;
  borde?: boolean;
  className?: string;
}

const sinMovimiento = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Ilustración de un lugar. Solo se pinta cuando está cerca de la pantalla. */
export function Estampa({ escena, luz, semilla, nieve = false, viva = false, borde = false, className = "" }: Props) {
  const caja = useRef<HTMLDivElement>(null);
  const lz = useRef<HTMLCanvasElement>(null);
  const previa = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = lz.current!;
    const el = caja.current!;
    const g = c.getContext("2d")!;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const anima = viva && !sinMovimiento();
    let cuadro: ReturnType<typeof montar> | null = null;
    let raf = 0;
    let espera = 0;
    let visible = false;
    let ultimo = 0;
    let px = 0;
    let py = 0;
    let mx = 0;
    let my = 0;

    const pinta = (t: number) => cuadro?.pintar(g, t, px, py);
    const paso = (ahora: number) => {
      raf = requestAnimationFrame(paso);
      if (ahora - ultimo < 32) return;
      ultimo = ahora;
      px += (mx - px) * 0.06;
      py += (my - py) * 0.06;
      pinta(ahora / 1000);
    };
    const arranca = () => {
      cancelAnimationFrame(raf);
      if (cuadro && visible && anima && !document.hidden) raf = requestAnimationFrame(paso);
    };
    const prepara = () => {
      const w = Math.round(el.clientWidth * dpr);
      const h = Math.round(el.clientHeight * dpr);
      if (!visible || !w || !h || (cuadro && cuadro.W === w && cuadro.H === h)) return;
      clearTimeout(espera);
      espera = window.setTimeout(() => {
        if (c.width > 1 && cuadro === null && previa.current && c.dataset.pintado) {
          // Funde la ilustración anterior con la nueva.
          const p = previa.current;
          p.width = c.width;
          p.height = c.height;
          p.getContext("2d")!.drawImage(c, 0, 0);
          p.getAnimations().forEach((a) => a.cancel());
          p.animate([{ opacity: 1 }, { opacity: 0 }], { duration: sinMovimiento() ? 0 : 1100, easing: "ease-in-out", fill: "forwards" });
        }
        c.width = w;
        c.height = h;
        cuadro = montar({ W: w, H: h, dpr, escena, luz, semilla, nieve, borde });
        c.dataset.pintado = "1";
        pinta(performance.now() / 1000);
        arranca();
      }, 0);
    };

    const io = new IntersectionObserver(
      ([e]) => {
        visible = e!.isIntersecting;
        if (visible) prepara();
        else if (cuadro) {
          // Lejos de la pantalla se suelta la memoria.
          cancelAnimationFrame(raf);
          cuadro = null;
          c.width = c.height = 1;
          delete c.dataset.pintado;
        }
        arranca();
      },
      { rootMargin: "500px" },
    );
    io.observe(el);
    const ro = new ResizeObserver(prepara);
    ro.observe(el);
    const raton = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      mx = (e.clientX / innerWidth) * 2 - 1;
      my = (e.clientY / innerHeight) * 2 - 1;
    };
    if (anima) addEventListener("pointermove", raton, { passive: true });
    document.addEventListener("visibilitychange", arranca);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(espera);
      io.disconnect();
      ro.disconnect();
      removeEventListener("pointermove", raton);
      document.removeEventListener("visibilitychange", arranca);
    };
  }, [escena, luz, semilla, nieve, viva, borde]);

  return (
    <div ref={caja} className={`estampa ${className}`} aria-hidden="true">
      <canvas ref={lz} />
      <canvas ref={previa} />
    </div>
  );
}
