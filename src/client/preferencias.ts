import { useSyncExternalStore } from "react";
import type { Luz } from "../comun/escenas";

// Preferencias de este dispositivo (no se guardan en el servidor).
export interface Preferencias {
  luz: "historia" | "oscura" | "clara";
  letra: "normal" | "grande" | "enorme";
  tirarSolo: boolean;
  sonido: boolean;
}

const CLAVE = "taberna.preferencias";
const INICIAL: Preferencias = { luz: "historia", letra: "normal", tirarSolo: false, sonido: true };

let actual: Preferencias = (() => {
  try {
    return { ...INICIAL, ...(JSON.parse(localStorage.getItem(CLAVE) ?? "{}") as Partial<Preferencias>) };
  } catch {
    return INICIAL;
  }
})();
const oyentes = new Set<() => void>();

export const preferencias = () => actual;

export function cambiarPreferencias(p: Partial<Preferencias>) {
  actual = { ...actual, ...p };
  try {
    localStorage.setItem(CLAVE, JSON.stringify(actual));
  } catch {
    // Navegación privada: valen hasta recargar.
  }
  oyentes.forEach((f) => f());
}

export const usarPreferencias = () =>
  useSyncExternalStore(
    (f) => {
      oyentes.add(f);
      return () => oyentes.delete(f);
    },
    () => actual,
  );

const OSCURA: Record<Luz, Luz> = { alba: "ocaso", dia: "noche", ocaso: "ocaso", noche: "noche" };
const CLARA: Record<Luz, Luz> = { alba: "alba", dia: "dia", ocaso: "alba", noche: "dia" };

/** Luz de la interfaz: la de la historia, salvo que el jugador haya fijado otra. */
export const luzInterfaz = (l: Luz, p: Preferencias): Luz => (p.luz === "oscura" ? OSCURA[l] : p.luz === "clara" ? CLARA[l] : l);

/** Luz según la hora real, para la entrada. */
export function luzDeReloj(h = new Date().getHours()): Luz {
  return h < 6 || h >= 21 ? "noche" : h < 9 ? "alba" : h < 18 ? "dia" : "ocaso";
}
