import { randomInt, randomBytes } from "node:crypto";
import type { Rng } from "./tipos.js";

/** RNG criptográfico para producción. */
export function rngSeguro(): Rng {
  return {
    semilla: `crypto:${randomBytes(4).toString("hex")}`,
    dado: (caras) => randomInt(1, caras + 1),
  };
}

/** RNG determinista (mulberry32) para tests. */
export function rngConSemilla(semilla: number): Rng {
  let a = semilla >>> 0;
  const siguiente = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    semilla: `mulberry32:${semilla}`,
    dado: (caras) => 1 + Math.floor(siguiente() * caras),
  };
}

/** RNG que devuelve una secuencia fija (útil para probar casos concretos). */
export function rngFijo(valores: number[]): Rng {
  let i = 0;
  return {
    semilla: `fijo:${valores.join(",")}`,
    dado: () => {
      const v = valores[i++];
      if (v === undefined) throw new Error("rngFijo: no quedan valores");
      return v;
    },
  };
}
