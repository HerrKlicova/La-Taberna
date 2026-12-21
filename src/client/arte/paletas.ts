import type { Luz } from "../../comun/escenas";
import type { Color } from "./pincel";

/** Tintas de cada luz. Los colores de la interfaz (estilos/luz.css) van a juego. */
export interface Tintas {
  alto: Color;
  bajo: Color;
  /** Líneas del cielo. */
  linea: Color;
  lejos: Color;
  cerca: Color;
  /** Trazo claro tallado sobre las masas oscuras. */
  trazo: Color;
  niebla: Color;
  /** Ventanas, fuegos y faroles. */
  foco: Color;
  astro: Color;
  /** Cuánto lucen los focos. */
  brillo: number;
}

export const TINTAS: Record<Luz, Tintas> = {
  noche: {
    alto: [0.2, 0.045, 252],
    bajo: [0.43, 0.065, 220],
    linea: [0.13, 0.035, 256],
    lejos: [0.33, 0.05, 232],
    cerca: [0.11, 0.022, 250],
    trazo: [0.62, 0.06, 214],
    niebla: [0.47, 0.055, 218],
    foco: [0.84, 0.13, 76],
    astro: [0.94, 0.03, 200],
    brillo: 1,
  },
  ocaso: {
    alto: [0.36, 0.085, 292],
    bajo: [0.77, 0.125, 52],
    linea: [0.24, 0.07, 290],
    lejos: [0.46, 0.085, 315],
    cerca: [0.16, 0.04, 288],
    trazo: [0.74, 0.1, 42],
    niebla: [0.66, 0.095, 25],
    foco: [0.88, 0.14, 80],
    astro: [0.93, 0.09, 72],
    brillo: 0.9,
  },
  dia: {
    alto: [0.76, 0.035, 218],
    bajo: [0.94, 0.012, 190],
    linea: [0.5, 0.04, 226],
    lejos: [0.71, 0.028, 205],
    cerca: [0.26, 0.028, 228],
    trazo: [0.91, 0.014, 190],
    niebla: [0.94, 0.01, 190],
    foco: [0.6, 0.155, 36],
    astro: [0.99, 0.01, 100],
    brillo: 0.12,
  },
  alba: {
    alto: [0.66, 0.06, 288],
    bajo: [0.9, 0.065, 38],
    linea: [0.46, 0.07, 290],
    lejos: [0.67, 0.05, 305],
    cerca: [0.27, 0.05, 296],
    trazo: [0.92, 0.04, 30],
    niebla: [0.91, 0.035, 25],
    foco: [0.84, 0.13, 68],
    astro: [0.98, 0.05, 60],
    brillo: 0.55,
  },
};
