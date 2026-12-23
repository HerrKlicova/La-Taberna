import { IcosahedronGeometry, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { simular } from "../src/client/dado/fisica";

describe("física del dado", () => {
  it("siempre acaba plano sobre una cara y en un tiempo razonable", () => {
    const pos = new IcosahedronGeometry(1, 0).getAttribute("position");
    const v: Vector3[] = [];
    const caras: number[][] = [];
    for (let i = 0; i < 20; i++)
      caras.push(
        [0, 1, 2].map((j) => {
          const p = new Vector3().fromBufferAttribute(pos, i * 3 + j);
          const k = v.findIndex((q) => q.distanceTo(p) < 1e-4);
          return k >= 0 ? k : v.push(p) - 1;
        }),
      );
    const normales = caras.map((c) => c.reduce((s, i) => s.add(v[i]!), new Vector3()).normalize().toArray());
    for (let i = 0; i < 25; i++) {
      const t = simular(v.map((x) => x.toArray()), caras, normales);
      // Altura del centro de un icosaedro apoyado en una cara: su radio interior.
      expect(t.pasos[(t.n - 1) * 7 + 1]!).toBeCloseTo(0.7947, 1);
      // El tope es de 480 pasos: 4 segundos justos.
      expect(t.n).toBeLessThanOrEqual(480);
      expect(t.golpes.length).toBeGreaterThan(1);
    }
  });
});
