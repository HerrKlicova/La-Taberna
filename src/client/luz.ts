import { useLayoutEffect } from "react";
import type { Luz } from "../comun/escenas";
import { luzInterfaz, usarPreferencias } from "./preferencias";

const FONDO: Record<Luz, string> = { noche: "#07131d", ocaso: "#1d1730", dia: "#e4eeef", alba: "#ece4ef" };

/** Pone a la interfaz los colores de una luz (y el tamaño de letra elegido). */
export function usarLuz(luz: Luz | null) {
  const p = usarPreferencias();
  useLayoutEffect(() => {
    document.documentElement.dataset.letra = p.letra;
    if (!luz) return;
    const l = luzInterfaz(luz, p);
    document.documentElement.dataset.luz = l;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", FONDO[l]);
  }, [luz, p]);
}
