// Composición de cada tipo de lugar en capas con profundidad.
import type { Escena, Luz } from "../../comun/escenas";
import { TINTAS } from "./paletas";
import { col, entre, gubia, lienzo, limita, mezcla, poli, tallar, type Color, type G } from "./pincel";
import {
  agua,
  arbolSeco,
  casa,
  cielo,
  contexto,
  copos,
  fuego,
  humo,
  loma,
  nevar,
  niebla,
  pino,
  pintarVentanas,
  resplandor,
  sillares,
  type K,
  type Ventana,
} from "./piezas";

export interface Capa {
  img?: HTMLCanvasElement;
  anim?: (g: G, t: number) => void;
  /** 0 = fondo (quieta), 1 = primer plano (se mueve más). */
  prof: number;
}

export interface Cuadro {
  W: number;
  H: number;
  M: number;
  capas: Capa[];
}

type Montaje = (k: K, m: { capa: (prof: number, f: (g: G) => void) => void; anim: (prof: number, f: (g: G, t: number) => void) => void }) => void;

const NEGRO: Color = [0.05, 0.012, 260];
/** Trazo iluminado por el fuego. */
const CALIDO: Color = [0.76, 0.115, 66];

const tono = (k: K, d: number) => mezcla(k.T.cerca, k.T.lejos, d);

function astroDe(k: K, x = 0.74, y = 0.27) {
  const r = k.s * (k.luz === "noche" ? 0.075 : 0.085);
  return { x: k.W * x, y: k.H * y, r };
}

const exterior = (k: K, m: Parameters<Montaje>[1], hy: number, astro = astroDe(k), picos = 0.5) => {
  m.capa(0, (g) => {
    cielo(g, k, hy + k.s * 0.1, astro);
    loma(g, k, { y: hy - k.s * 0.08, amp: k.s * 0.13, ondas: 2.6, fase: 3.2, color: mezcla(k.T.lejos, k.T.bajo, 0.45), trazo: k.T.trazo, alfa: 0.45, pico: picos * 2, hasta: hy + k.s * 0.1 });
    niebla(g, k, hy, k.s * 0.18, 0.75);
  });
  m.capa(0.18, (g) => {
    const c = loma(g, k, { y: hy + k.s * 0.02, amp: k.s * 0.09, ondas: 2, fase: 8.4, color: k.T.lejos, trazo: k.T.trazo, alfa: 0.4, hasta: hy + k.s * 0.2 });
    for (let x = -k.M; x < k.W + k.M; x += k.s * entre(k.r, 0.018, 0.06)) {
      if (k.ruido(x * 0.006, 4) > 0.46) pino(g, k, x, c(x) + k.s * 0.01, k.s * entre(k.r, 0.05, 0.1), k.T.lejos, k.T.trazo, 0);
    }
    niebla(g, k, hy + k.s * 0.14, k.s * 0.13, 0.7);
  });
};

const tierra = (k: K, g: G, y: number, d = 0, amp = 0.04, fase = 1.3) =>
  loma(g, k, { y, amp: k.s * amp, ondas: 1.6, fase, color: tono(k, d), trazo: k.T.trazo, alfa: 0.62, densidad: 1.5, fuerza: 1 });

const encender = (k: K, m: Parameters<Montaje>[1], prof: number, ventanas: () => Ventana[], radio = 2.6) =>
  m.anim(prof, (g, t) => {
    const b = k.T.brillo;
    if (b < 0.2) return;
    ventanas().forEach((v, i) => {
      const p = 0.82 + 0.12 * Math.sin(t * 2.3 + i * 1.9) + 0.06 * Math.sin(t * 7.1 + i);
      resplandor(g, k, v.x + v.w / 2, v.y + v.h / 2, Math.max(v.w, v.h) * radio, b * p);
    });
  });

const MONTAJES: Record<Escena, Montaje> = {
  pueblo(k, m) {
    const { W, H, s, T } = k;
    const hy = H * 0.6;
    exterior(k, m, hy, astroDe(k, 0.8, 0.24));
    const v: Ventana[] = [];
    const humos: [number, number][] = [];
    const suelo = hy + s * 0.2;
    const c1 = tono(k, 0.42);
    const c2 = tono(k, 0.12);
    const tx = W * 0.56;
    const ta = s * 0.13;
    const th = s * 0.46;
    m.capa(0.34, (g) => {
      tierra(k, g, suelo - s * 0.05, 0.42, 0.03, 5.1);
      for (const [fx, e] of [[0.02, 0.8], [0.2, 0.95], [0.4, 0.75], [0.72, 0.9], [0.93, 0.8]] as const)
        casa(g, k, { x: W * fx - s * 0.04, y: suelo - s * 0.02, a: s * 0.085 * e, p: s * 0.13 * e, h: s * 0.055 * e, t: s * 0.075 * e, color: c1, trazo: T.trazo, chimenea: k.r() < 0.7, ventanas: v, humos });
      pintarVentanas(g, k, v, c1);
      niebla(g, k, suelo + s * 0.03, s * 0.09, 0.45);
    });
    m.capa(0.52, (g) => {
      // Campanario de madera.
      const y = suelo + s * 0.06;
      g.fillStyle = col(c2);
      g.beginPath();
      poli(g, [tx - ta * 0.62, y, tx - ta * 0.42, y - th * 0.62, tx + ta * 0.42, y - th * 0.62, tx + ta * 0.62, y]);
      g.fill();
      g.fillStyle = col(T.trazo, 0.6);
      g.beginPath();
      for (let i = 1; i < 9; i++) {
        const u = i / 9;
        const xb = tx - ta * 0.62 + ta * 1.24 * u;
        const xt = tx - ta * 0.42 + ta * 0.84 * u;
        for (let j = 0; j < 3; j++) {
          const a = entre(k.r, 0, 0.7);
          const b = a + entre(k.r, 0.12, 0.3);
          gubia(g, xb + (xt - xb) * b, y - th * 0.62 * b, xb + (xt - xb) * a, y - th * 0.62 * a, k.p * (0.25 + u * 0.5));
        }
      }
      g.fill();
      g.strokeStyle = col(c2);
      g.lineWidth = ta * 0.1;
      g.beginPath();
      for (const q of [-0.4, 0.4]) {
        g.moveTo(tx + ta * q, y - th * 0.6);
        g.lineTo(tx + ta * q, y - th * 0.86);
      }
      g.stroke();
      g.fillStyle = col(c2);
      g.fillRect(tx - ta * 0.56, y - th * 0.65, ta * 1.12, th * 0.035);
      g.beginPath();
      poli(g, [tx - ta * 0.66, y - th * 0.83, tx - ta * 0.2, y - th * 1.02, tx, y - th * 1.22, tx + ta * 0.2, y - th * 1.02, tx + ta * 0.66, y - th * 0.83]);
      g.fill();
      g.fillStyle = col(T.trazo, 0.9);
      g.beginPath();
      for (let i = 0; i < 6; i++) gubia(g, tx + ta * 0.03 + i * ta * 0.02, y - th * (1.13 - i * 0.02), tx + ta * (0.1 + i * 0.09), y - th * (0.85 + (i % 2) * 0.02), k.p * 0.55);
      g.fill();
    });
    m.anim(0.52, (g, t) => {
      // La campana se mueve sola.
      const y = suelo + s * 0.06 - th * 0.83;
      const a = Math.sin(t * 1.7) * 0.34;
      g.save();
      g.translate(tx, y);
      g.rotate(a);
      const q = ta * 0.24;
      g.fillStyle = col(c2);
      g.beginPath();
      g.moveTo(-q * 0.4, 0);
      g.quadraticCurveTo(-q * 0.6, q * 1.2, -q, q * 1.7);
      g.lineTo(q, q * 1.7);
      g.quadraticCurveTo(q * 0.6, q * 1.2, q * 0.4, 0);
      g.fill();
      g.beginPath();
      g.arc(-a * q, q * 1.85, q * 0.24, 0, 7);
      g.fill();
      g.restore();
    });
    const v2: Ventana[] = [];
    m.capa(0.7, (g) => {
      const c = tierra(k, g, suelo + s * 0.07, 0.1, 0.035, 2.2);
      const cs: [number, number][] = W > H ? [[0.06, 1.15], [0.3, 1], [0.8, 1.2]] : [[-0.1, 1.1], [0.72, 1.15]];
      for (const [fx, e] of cs) {
        const x = W * fx;
        casa(g, k, { x, y: c(x + s * 0.1) + s * 0.03, a: s * 0.14 * e, p: s * 0.2 * e, h: s * 0.09 * e, t: s * 0.12 * e, color: c2, trazo: T.trazo, chimenea: true, ventanas: v2, humos });
      }
      pintarVentanas(g, k, v2, c2);
    });
    encender(k, m, 0.7, () => v2);
    m.anim(0.6, (g, t) => humos.forEach(([x, y], i) => i % 2 === 0 && humo(g, k, x, y, s * 0.2, t + i * 2, 0.4)));
    m.capa(1, (g) => {
      const c = tierra(k, g, H * 0.93, 0, 0.05, 7.7);
      // Empalizada y pinos en primer término.
      g.fillStyle = col(T.cerca);
      g.beginPath();
      for (let x = -k.M; x < W * 0.34; x += s * 0.026) {
        const y = c(x);
        const a = s * 0.02;
        const h = s * entre(k.r, 0.1, 0.13);
        poli(g, [x, y + s * 0.03, x, y - h, x + a / 2, y - h - a, x + a, y - h, x + a, y + s * 0.03]);
      }
      g.fill();
      g.fillStyle = col(T.trazo, 0.6);
      g.beginPath();
      for (let x = -k.M; x < W * 0.34; x += s * 0.026) gubia(g, x + s * 0.016, c(x) - s * 0.09, x + s * 0.016, c(x) - s * entre(k.r, 0, 0.05), k.p * 0.4);
      g.fill();
      pino(g, k, W * 0.97, c(W * 0.97) + s * 0.03, s * 0.42, T.cerca, T.trazo);
      pino(g, k, W * 0.88, c(W * 0.88) + s * 0.04, s * 0.27, T.cerca, T.trazo);
    });
  },

  ciudad(k, m) {
    const { W, H, s, T } = k;
    const hy = H * 0.58;
    exterior(k, m, hy, astroDe(k, 0.24, 0.24));
    const grupos: Ventana[][] = [];
    [0.4, 0.2, 0.02].forEach((d, i) => {
      const v: Ventana[] = [];
      grupos.push(v);
      m.capa(0.35 + i * 0.27, (g) => {
        const c = tono(k, d);
        const y = hy + s * (0.13 + i * 0.13);
        const e = 0.8 + i * 0.35;
        for (let x = -k.M - s * 0.1; x < W + k.M; x += s * entre(k.r, 0.11, 0.19) * e) {
          if (k.r() < 0.16 && i < 2) {
            // Torre estrecha.
            const a = s * 0.05 * e;
            const h = s * entre(k.r, 0.3, 0.42);
            g.fillStyle = col(c);
            g.beginPath();
            poli(g, [x, H, x, y - h, x + a / 2, y - h - a * 2.4, x + a, y - h, x + a, H]);
            g.fill();
            v.push({ x: x + a * 0.36, y: y - h * 0.92, w: a * 0.28, h: a * 0.5, arco: true });
            continue;
          }
          casa(g, k, { x, y: y + s * 0.03, a: s * 0.1 * e, p: s * 0.12 * e, h: s * entre(k.r, 0.08, 0.2) * e, t: s * 0.11 * e, color: c, trazo: T.trazo, chimenea: k.r() < 0.4, ventanas: v });
        }
        g.fillStyle = col(c);
        g.fillRect(-k.M, y + s * 0.02, W + 2 * k.M, H);
        pintarVentanas(g, k, v, c);
        if (i < 2) niebla(g, k, y, s * 0.12, 0.45);
      });
      if (i) encender(k, m, 0.35 + i * 0.27, () => v, 2);
    });
  },

  bosque(k, m) {
    const { W, H, s, T } = k;
    const hy = H * 0.66;
    m.capa(0, (g) => cielo(g, k, H * 0.95, astroDe(k, 0.6, 0.26)));
    [0.95, 0.62, 0.32].forEach((d, i) =>
      m.capa(0.15 + i * 0.22, (g) => {
        const color = i === 0 ? mezcla(T.lejos, T.bajo, 0.35) : tono(k, d);
        const y = hy + s * (0.02 + i * 0.08);
        for (let x = -k.M; x < W + k.M; x += s * (0.045 + i * 0.045) * entre(k.r, 0.6, 1.5)) {
          // Un claro de luz bajo el astro.
          const claro = Math.exp(-(((x - W * 0.6) / (s * 0.22)) ** 2));
          if (k.r() < claro * 0.9) continue;
          pino(g, k, x, y + s * 0.05, s * (0.42 + i * 0.13) * entre(k.r, 0.7, 1.25), color, T.trazo, i === 0 ? 0.25 : 0.55);
        }
        tierra(k, g, y + s * 0.03, i === 0 ? 1 : d, 0.03, i * 2.3 + 1);
        niebla(g, k, y + s * 0.02, s * 0.16, 0.6 - i * 0.12);
      }),
    );
    m.capa(1, (g) => {
      const c = tierra(k, g, H * 0.9, 0, 0.05, 4.4);
      // Troncos viejos que enmarcan la escena.
      for (const [fx, a, inc] of [[0.03, 0.1, 0.03], [0.96, 0.13, -0.04], [0.84, 0.05, 0.02], [0.19, 0.045, -0.02]] as const) {
        const x = W * fx;
        const w = s * a;
        g.fillStyle = col(T.cerca);
        g.beginPath();
        g.moveTo(x - w * 0.9, c(x) + s * 0.06);
        g.quadraticCurveTo(x - w * 0.5, c(x) - s * 0.06, x - w * 0.42 + inc * H, -10);
        g.lineTo(x + w * 0.42 + inc * H, -10);
        g.quadraticCurveTo(x + w * 0.5, c(x) - s * 0.06, x + w * 1.05, c(x) + s * 0.06);
        g.fill();
        g.fillStyle = col(T.trazo, 0.6);
        g.beginPath();
        const n = Math.round(H / (k.p * 2.2));
        for (let i = 0; i < n; i++) {
          const u = k.r();
          const y = c(x) * u;
          const ladoLuz = x < W * 0.6 ? 1 : -1;
          const q = Math.pow(k.r(), 0.6) * 0.4 * ladoLuz;
          const xx = x + inc * H * (1 - u) + w * q;
          gubia(g, xx, y, xx - inc * 30 + entre(k.r, -1, 1) * w * 0.04, y + s * entre(k.r, 0.03, 0.12), k.p * entre(k.r, 0.25, 0.7) * Math.abs(q) * 2.4);
        }
        g.fill();
      }
      for (let i = 0; i < 26; i++) {
        // Helechos.
        const x = entre(k.r, -k.M, W + k.M);
        const y = c(x) + s * 0.01;
        g.fillStyle = col(T.cerca);
        g.beginPath();
        for (let j = -3; j <= 3; j++) gubia(g, x, y, x + j * s * 0.017, y - s * (0.055 - Math.abs(j) * 0.009), k.p * 1.1);
        g.fill();
      }
    });
  },

  tumulo(k, m) {
    const { W, H, s, T } = k;
    const hy = H * 0.58;
    exterior(k, m, hy, astroDe(k, 0.28, 0.25), 0.3);
    const cx = W * 0.58;
    const R = s * 0.36;
    const y = hy + s * 0.2;
    m.capa(0.45, (g) => {
      const c = tono(k, 0.22);
      g.fillStyle = col(c);
      g.beginPath();
      g.moveTo(cx - R * 1.35, y + s * 0.06);
      g.bezierCurveTo(cx - R * 0.8, y - R * 0.25, cx - R * 0.55, y - R * 0.82, cx, y - R * 0.84);
      g.bezierCurveTo(cx + R * 0.55, y - R * 0.82, cx + R * 0.8, y - R * 0.25, cx + R * 1.35, y + s * 0.06);
      g.fill();
      const filas = Math.round((R * 0.9) / (k.p * 1.1));
      tallar(g, {
        x0: cx - R * 1.3,
        x1: cx + R * 1.3,
        filas,
        paso: k.p * 1.1,
        fila: (f, x) => {
          const u = (x - cx) / (R * 1.3);
          const cima = y + s * 0.06 - R * 1.02 * Math.pow(Math.max(0, 1 - u * u), 1.35);
          return cima + (f + 1) * k.p * 1.1 * (1 + f * 0.012);
        },
        tono: (x, yy, f) => {
          const u = (cx - x) / R;
          if (yy > y + s * 0.05 || Math.abs(x - cx) > R * 1.2) return 0;
          return limita(0.3 + u * 0.45 + (k.ruido(x * 0.02, f) - 0.5) * 1.1);
        },
        color: col(T.trazo, 0.75),
      });
      tierra(k, g, y + s * 0.03, 0.18, 0.02, 2.9);
      // Portal de losas.
      const a = s * 0.15;
      const h = s * 0.17;
      const by = y + s * 0.055;
      const piedra = tono(k, 0.32);
      sillares(g, k, [cx - a * 0.85, by, cx - a * 0.78, by - h, cx - a * 0.36, by - h, cx - a * 0.4, by], { color: piedra, trazo: T.trazo, alto: h * 0.33, largo: a * 0.5, alfa: 0.75 });
      sillares(g, k, [cx + a * 0.4, by, cx + a * 0.36, by - h, cx + a * 0.78, by - h, cx + a * 0.85, by], { color: piedra, trazo: T.trazo, alto: h * 0.33, largo: a * 0.5, alfa: 0.6 });
      sillares(g, k, [cx - a * 1.05, by - h, cx - a * 0.95, by - h * 1.32, cx + a * 0.98, by - h * 1.36, cx + a * 1.06, by - h * 0.99], { color: piedra, trazo: T.trazo, alto: h * 0.36, largo: a * 1.1, alfa: 0.85 });
      g.fillStyle = col(NEGRO);
      g.beginPath();
      poli(g, [cx - a * 0.4, by, cx - a * 0.36, by - h, cx + a * 0.36, by - h, cx + a * 0.4, by]);
      g.fill();
    });
    m.anim(0.45, (g, t) => {
      const by = y + s * 0.055;
      const frio: Color = [0.82, 0.1, 185];
      const q = g.createRadialGradient(cx, by - s * 0.05, 0, cx, by - s * 0.05, s * 0.12);
      const a = 0.4 + 0.18 * Math.sin(t * 0.9);
      q.addColorStop(0, col(frio, a));
      q.addColorStop(1, col(frio, 0));
      g.fillStyle = q;
      g.fillRect(cx - s * 0.057, by - s * 0.165, s * 0.114, s * 0.165);
    });
    m.capa(0.85, (g) => {
      const c = tierra(k, g, H * 0.88, 0, 0.05, 6.1);
      for (const [fx, h, a, inc] of [[0.07, 0.36, 0.085, 0.04], [0.21, 0.24, 0.07, -0.05], [0.93, 0.3, 0.09, -0.06], [0.8, 0.16, 0.06, 0.05]] as const) {
        const x = W * fx;
        const by = c(x) + s * 0.03;
        const A = s * a;
        const h2 = s * h;
        const d = inc * h2 * 3;
        sillares(g, k, [x - A * 0.6, by, x - A * 0.5 + d, by - h2 * 0.9, x - A * 0.05 + d, by - h2, x + A * 0.45 + d, by - h2 * 0.86, x + A * 0.62, by], { color: T.cerca, trazo: T.trazo, alto: h2 * 0.11, largo: A * 0.8, alfa: 0.7, luz: (xx) => 0.75 - (xx - x) / A });
        // Runa.
        g.strokeStyle = col([0.82, 0.1, 185], k.luz === "dia" ? 0 : 0.75);
        g.lineWidth = k.p * 0.5;
        const ry = by - h2 * 0.62;
        g.beginPath();
        g.moveTo(x + d * 0.6, ry - A * 0.3);
        g.lineTo(x + d * 0.6, ry + A * 0.35);
        g.moveTo(x + d * 0.6, ry - A * 0.05);
        g.lineTo(x + d * 0.6 + A * 0.2, ry - A * 0.3);
        g.stroke();
      }
    });
  },

  torre(k, m) {
    const { W, H, s, T } = k;
    const hy = H * 0.66;
    exterior(k, m, hy, astroDe(k, 0.26, 0.24), 0.9);
    const x = W * 0.62;
    const base = hy - s * 0.02;
    const a = s * 0.16;
    const h = s * 0.44;
    m.capa(0.5, (g) => {
      const c = tono(k, 0.12);
      // Risco.
      g.save();
      g.beginPath();
      const risco = [x - s * 0.52, H, x - s * 0.34, hy + s * 0.13, x - s * 0.2, hy + s * 0.07, x - s * 0.13, base, x + s * 0.13, base, x + s * 0.19, hy + s * 0.04, x + s * 0.3, hy + s * 0.12, x + s * 0.46, H];
      poli(g, risco);
      g.fillStyle = col(c);
      g.fill();
      g.clip();
      g.fillStyle = col(T.trazo, 0.7);
      g.beginPath();
      for (let i = 0; i < 130; i++) {
        const xx = x + entre(k.r, -0.5, 0.35) * s;
        const yy = entre(k.r, base, H);
        const l = entre(k.r, 0.03, 0.09) * s;
        gubia(g, xx, yy, xx - l * 0.3, yy + l, k.p * entre(k.r, 0.3, 0.95) * (xx < x ? 1 : 0.45));
      }
      g.fill();
      g.restore();
      const top = base - h;
      sillares(
        g,
        k,
        [x - a * 0.58, base + 2, x - a * 0.5, top, x - a * 0.36, top - a * 0.12, x - a * 0.28, top + a * 0.16, x - a * 0.08, top + a * 0.1, x + a * 0.05, top - a * 0.3, x + a * 0.22, top - a * 0.42, x + a * 0.3, top - a * 0.2, x + a * 0.5, top - a * 0.34, x + a * 0.58, base + 2],
        { color: c, trazo: T.trazo, alto: k.p * 2.7, largo: a * 0.26, alfa: 0.75, luz: (xx) => 0.75 - ((xx - x) / a) * 1.3 },
      );
      g.fillStyle = col(NEGRO);
      g.fillRect(x - a * 0.04, base - h * 0.5, a * 0.11, a * 0.26);
      g.beginPath();
      g.moveTo(x - a * 0.16, base);
      g.lineTo(x - a * 0.16, base - a * 0.24);
      g.arc(x, base - a * 0.24, a * 0.16, Math.PI, 0);
      g.lineTo(x + a * 0.16, base);
      g.fill();
      pintarVentanas(g, k, [{ x: x + a * 0.02, y: base - h * 0.84, w: a * 0.15, h: a * 0.32, arco: true }], c);
    });
    encender(k, m, 0.5, () => [{ x: x + a * 0.02, y: base - h * 0.84, w: a * 0.15, h: a * 0.32 }], 4);
    m.anim(0.55, (g, t) => {
      // Cuervos.
      g.strokeStyle = col(tono(k, 0.1));
      g.lineWidth = k.p * 0.55;
      g.beginPath();
      for (let i = 0; i < 5; i++) {
        const q = t * 0.22 + i * 1.3;
        const cx = x + Math.cos(q) * s * (0.2 + i * 0.035);
        const cy = base - h * 0.95 + Math.sin(q * 1.3) * s * 0.07 - i * s * 0.02;
        const al = Math.sin(t * 5 + i * 2) * s * 0.008;
        g.moveTo(cx - s * 0.018, cy - al);
        g.quadraticCurveTo(cx - s * 0.008, cy - s * 0.008, cx, cy);
        g.quadraticCurveTo(cx + s * 0.008, cy - s * 0.008, cx + s * 0.018, cy - al);
      }
      g.stroke();
    });
    m.capa(1, (g) => {
      const c = tierra(k, g, H * 0.93, 0, 0.05, 3.1);
      arbolSeco(g, k, W * 0.09, c(W * 0.09) + s * 0.03, s * 0.55, T.cerca, 0.12);
      for (const f of [0.86, 0.95]) pino(g, k, W * f, c(W * f) + s * 0.03, s * entre(k.r, 0.18, 0.3), T.cerca, T.trazo);
    });
  },

  montana(k, m) {
    const { W, H, s, T } = k;
    const hy = H * 0.6;
    m.capa(0, (g) => cielo(g, k, hy + s * 0.2, astroDe(k, 0.76, 0.22)));
    const pico = (g: G, x: number, y: number, a: number, h: number, c: Color) => {
      const iz: number[] = [];
      const de: number[] = [];
      for (let i = 0; i <= 8; i++) {
        const u = i / 8;
        iz.push(x - a * u * entre(k.r, 0.85, 1.1), y - h * (1 - u));
        de.push(x + a * u * entre(k.r, 0.85, 1.1), y - h * (1 - u));
      }
      g.save();
      g.beginPath();
      g.moveTo(x, y - h);
      for (let i = 0; i < de.length; i += 2) g.lineTo(de[i]!, de[i + 1]!);
      for (let i = iz.length - 2; i >= 0; i -= 2) g.lineTo(iz[i]!, iz[i + 1]!);
      g.closePath();
      g.fillStyle = col(c);
      g.fill();
      g.clip();
      g.fillStyle = col(T.trazo, 0.85);
      g.beginPath();
      for (let i = 0; i < 90; i++) {
        const u = Math.pow(k.r(), 1.2);
        const q = Math.pow(k.r(), 1.3);
        const lado = k.r() < 0.8 ? 1 : -1;
        const xx = x + lado * a * u * q;
        const yy = y - h * (1 - u);
        const l = h * entre(k.r, 0.06, 0.2) * (1 - u * 0.4);
        gubia(g, xx, yy, xx + lado * l * 0.55, yy + l, k.p * (lado > 0 ? 1.5 : 0.6) * (1 - u * 0.75));
      }
      g.fill();
      g.restore();
    };
    m.capa(0.15, (g) => {
      const c = mezcla(T.lejos, T.bajo, 0.25);
      pico(g, W * 0.15, hy + s * 0.12, s * 0.34, s * 0.42, c);
      pico(g, W * 0.85, hy + s * 0.12, s * 0.36, s * 0.36, c);
      pico(g, W * 0.5, hy + s * 0.12, s * 0.42, s * 0.6, T.lejos);
      niebla(g, k, hy + s * 0.06, s * 0.2, 0.75);
    });
    m.capa(0.5, (g) => {
      const c = tierra(k, g, hy + s * 0.16, 0.35, 0.1, 5.6);
      for (let x = -k.M; x < W + k.M; x += s * entre(k.r, 0.03, 0.08)) if (k.ruido(x * 0.005, 2) > 0.5) pino(g, k, x, c(x) + s * 0.02, s * entre(k.r, 0.09, 0.17), tono(k, 0.3), T.trazo, 0.45);
      niebla(g, k, hy + s * 0.26, s * 0.12, 0.35);
    });
    m.capa(1, (g) => {
      const c = tierra(k, g, H * 0.9, 0, 0.09, 1.9);
      pino(g, k, W * 0.07, c(W * 0.07) + s * 0.03, s * 0.44, T.cerca, T.trazo);
      pino(g, k, W * 0.16, c(W * 0.16) + s * 0.03, s * 0.3, T.cerca, T.trazo);
    });
  },

  camino(k, m) {
    const { W, H, s, T } = k;
    const hy = H * 0.6;
    exterior(k, m, hy, astroDe(k, 0.68, 0.26));
    m.capa(0.55, (g) => {
      const y0 = hy + s * 0.13;
      tierra(k, g, y0, 0.22, 0.03, 3.8);
      // Camino en fuga, con roderas.
      const eje = (u: number) => W * 0.6 + Math.sin(u * 4.2) * s * 0.1 * (1 - u) - u * u * W * 0.12;
      const an = (u: number) => s * (0.008 + u * u * 0.42);
      const iz: number[] = [];
      const de: number[] = [];
      for (let i = 0; i <= 24; i++) {
        const u = i / 24;
        const y = y0 + s * 0.015 + (H - y0) * Math.pow(u, 1.25);
        iz.push(eje(u) - an(u), y);
        de.push(eje(u) + an(u), y);
      }
      g.fillStyle = col(mezcla(tono(k, 0.35), T.trazo, 0.35));
      g.beginPath();
      g.moveTo(iz[0]!, iz[1]!);
      for (let i = 2; i < iz.length; i += 2) g.lineTo(iz[i]!, iz[i + 1]!);
      for (let i = de.length - 2; i >= 0; i -= 2) g.lineTo(de[i]!, de[i + 1]!);
      g.fill();
      g.fillStyle = col(T.cerca, 0.75);
      g.beginPath();
      for (let i = 0; i < 150; i++) {
        const u = Math.sqrt(k.r());
        const y = y0 + s * 0.015 + (H - y0) * Math.pow(u, 1.25);
        const q = (k.r() < 0.5 ? -0.45 : 0.45) + entre(k.r, -0.28, 0.28);
        gubia(g, eje(u) + an(u) * q, y, eje(Math.min(1, u + 0.06)) + an(Math.min(1, u + 0.06)) * q, y + (H - y0) * 0.08 * (0.3 + u), k.p * u * 0.9);
      }
      g.fill();
    });
    m.capa(1, (g) => {
      const c = tierra(k, g, H * 0.97, 0, 0.05, 9.3);
      // Poste con dos tablas.
      const x = W * 0.2;
      const by = c(x) + s * 0.04;
      const h = s * 0.4;
      g.fillStyle = col(T.cerca);
      g.beginPath();
      poli(g, [x - s * 0.013, by, x - s * 0.01, by - h, x + s * 0.012, by - h * 1.02, x + s * 0.016, by]);
      poli(g, [x - s * 0.05, by - h * 0.92, x + s * 0.17, by - h * 0.98, x + s * 0.21, by - h * 0.88, x + s * 0.17, by - h * 0.79, x - s * 0.05, by - h * 0.76]);
      poli(g, [x + s * 0.05, by - h * 0.7, x - s * 0.14, by - h * 0.67, x - s * 0.18, by - h * 0.6, x - s * 0.14, by - h * 0.53, x + s * 0.05, by - h * 0.55]);
      g.fill();
      g.fillStyle = col(T.trazo, 0.7);
      g.beginPath();
      for (let i = 0; i < 4; i++) {
        gubia(g, x + s * 0.17, by - h * (0.95 - i * 0.045), x - s * entre(k.r, 0, 0.04), by - h * (0.9 - i * 0.04), k.p * 0.5);
        gubia(g, x + s * 0.04, by - h * (0.68 - i * 0.035), x - s * entre(k.r, 0.08, 0.13), by - h * (0.65 - i * 0.032), k.p * 0.45);
      }
      g.fill();
      arbolSeco(g, k, W * 0.93, c(W * 0.93) + s * 0.03, s * 0.6, T.cerca, -0.15);
    });
  },

  rio(k, m) {
    const { W, H, s, T } = k;
    const hy = H * 0.56;
    const a = astroDe(k, 0.64, 0.26);
    exterior(k, m, hy, a);
    m.capa(0.35, (g) => {
      agua(g, k, hy + s * 0.1, H, [{ x: a.x, ancho: a.r * 1.3, color: k.T.astro }]);
      niebla(g, k, hy + s * 0.12, s * 0.09, 0.7);
    });
    m.capa(0.6, (g) => {
      // Lengua de tierra y barca.
      const y = hy + s * 0.25;
      g.fillStyle = col(tono(k, 0.15));
      g.beginPath();
      g.moveTo(-k.M, y - s * 0.09);
      g.bezierCurveTo(W * 0.12, y - s * 0.12, W * 0.28, y - s * 0.02, W * 0.4, y + s * 0.01);
      g.bezierCurveTo(W * 0.25, y + s * 0.05, W * 0.1, y + s * 0.03, -k.M, y + s * 0.09);
      g.fill();
      for (let i = 0; i < 6; i++) pino(g, k, W * (0.02 + i * 0.045) + entre(k.r, -5, 5), y - s * (0.06 - i * 0.008), s * entre(k.r, 0.13, 0.3), tono(k, 0.12), T.trazo, 0.55);
    });
    m.anim(0.7, (g, t) => {
      const x = W * 0.6;
      const y = hy + s * 0.36 + Math.sin(t * 0.8) * s * 0.004;
      g.save();
      g.translate(x, y);
      g.rotate(Math.sin(t * 0.7) * 0.015);
      g.fillStyle = col(T.cerca);
      g.beginPath();
      g.moveTo(-s * 0.16, -s * 0.03);
      g.quadraticCurveTo(0, s * 0.015, s * 0.17, -s * 0.045);
      g.quadraticCurveTo(s * 0.12, s * 0.04, 0, s * 0.04);
      g.quadraticCurveTo(-s * 0.12, s * 0.04, -s * 0.16, -s * 0.03);
      g.fill();
      g.strokeStyle = col(T.cerca);
      g.lineWidth = s * 0.008;
      g.beginPath();
      g.moveTo(s * 0.12, -s * 0.03);
      g.lineTo(s * 0.12, -s * 0.15);
      g.quadraticCurveTo(s * 0.15, -s * 0.17, s * 0.17, -s * 0.14);
      g.stroke();
      g.fillStyle = col(T.foco);
      g.fillRect(s * 0.157, -s * 0.14, s * 0.026, s * 0.035);
      if (T.brillo > 0.2) resplandor(g, k, s * 0.17, -s * 0.12, s * 0.15, T.brillo * (0.85 + 0.1 * Math.sin(t * 6)));
      g.restore();
    });
    m.capa(1, (g) => {
      g.fillStyle = col(T.cerca);
      g.beginPath();
      for (let i = 0; i < 90; i++) {
        const lado = k.r() < 0.55;
        const x = lado ? entre(k.r, -k.M, W * 0.2) : entre(k.r, W * 0.82, W + k.M);
        const h = s * entre(k.r, 0.1, 0.32);
        const d = entre(k.r, -0.04, 0.07) * s;
        gubia(g, x, H + 4, x + d, H - h, k.p * 1.3);
        if (k.r() < 0.3) g.ellipse(x + d * 0.95, H - h * 0.96, k.p * 0.85, s * 0.02, 0.15, 0, 7);
      }
      g.fill();
    });
  },

  templo(k, m) {
    const { W, H, s, T } = k;
    const hy = H * 0.6;
    exterior(k, m, hy, astroDe(k, 0.27, 0.23));
    const x = W * 0.56;
    const y = hy + s * 0.2;
    const v: Ventana[] = [];
    m.capa(0.5, (g) => {
      const c = tono(k, 0.14);
      tierra(k, g, y - s * 0.01, 0.2, 0.03, 4.9);
      const a = s * 0.24;
      const h = s * 0.22;
      // Nave.
      sillares(g, k, [x - a / 2, y + s * 0.03, x - a / 2, y - h, x, y - h - a * 0.62, x + a / 2, y - h, x + a / 2, y + s * 0.03], { color: c, trazo: T.trazo, alto: k.p * 2.9, largo: a * 0.17, alfa: 0.6, luz: (xx) => 0.6 - ((xx - x) / a) * 0.9 });
      g.strokeStyle = col(mezcla(c, T.trazo, 0.3));
      g.lineWidth = k.p * 1.6;
      g.beginPath();
      g.moveTo(x - a * 0.58, y - h + a * 0.07);
      g.lineTo(x, y - h - a * 0.66);
      g.lineTo(x + a * 0.58, y - h + a * 0.07);
      g.stroke();
      // Espadaña.
      g.fillStyle = col(c);
      g.fillRect(x - a * 0.1, y - h - a * 1.02, a * 0.2, a * 0.42);
      g.beginPath();
      poli(g, [x - a * 0.14, y - h - a, x, y - h - a * 1.3, x + a * 0.14, y - h - a]);
      g.fill();
      // Puerta y ventanas.
      g.fillStyle = col(NEGRO);
      g.beginPath();
      g.moveTo(x - a * 0.12, y + s * 0.03);
      g.lineTo(x - a * 0.12, y - h * 0.32);
      g.arc(x, y - h * 0.32, a * 0.12, Math.PI, 0);
      g.lineTo(x + a * 0.12, y + s * 0.03);
      g.fill();
      v.push({ x: x - a * 0.07, y: y - h - a * 0.12, w: a * 0.14, h: a * 0.27, arco: true }, { x: x - a * 0.35, y: y - h * 0.72, w: a * 0.1, h: a * 0.27, arco: true }, { x: x + a * 0.25, y: y - h * 0.72, w: a * 0.1, h: a * 0.27, arco: true });
      pintarVentanas(g, k, v, c);
    });
    encender(k, m, 0.5, () => v, 3);
    m.capa(1, (g) => {
      const c = tierra(k, g, H * 0.91, 0, 0.05, 2.6);
      for (let i = 0; i < 9; i++) {
        // Lápidas.
        const xx = W * (0.05 + i * 0.115) + entre(k.r, -0.02, 0.02) * W;
        const a = s * entre(k.r, 0.03, 0.045);
        const h = s * entre(k.r, 0.06, 0.11);
        const by = c(xx) + s * 0.02;
        const d = entre(k.r, -0.15, 0.15) * h;
        g.fillStyle = col(T.cerca);
        g.beginPath();
        g.moveTo(xx - a, by);
        g.lineTo(xx - a + d, by - h);
        g.quadraticCurveTo(xx + d, by - h - a * 1.5, xx + a + d, by - h);
        g.lineTo(xx + a, by);
        g.fill();
        g.fillStyle = col(T.trazo, 0.7);
        g.beginPath();
        gubia(g, xx - a * 0.75 + d, by - h, xx - a * 0.75, by - h * 0.2, k.p * 0.6);
        g.fill();
      }
      arbolSeco(g, k, W * 0.93, c(W * 0.93) + s * 0.03, s * 0.62, T.cerca, -0.12);
    });
  },

  campamento(k, m) {
    const { W, H, s, T } = k;
    const hy = H * 0.64;
    m.capa(0, (g) => cielo(g, k, hy + s * 0.1, astroDe(k, 0.8, 0.2)));
    [0.75, 0.35].forEach((d, i) =>
      m.capa(0.2 + i * 0.2, (g) => {
        const y = hy + s * (0.03 + i * 0.07);
        for (let x = -k.M; x < W + k.M; x += s * entre(k.r, 0.04, 0.11)) pino(g, k, x, y + s * 0.03, s * entre(k.r, 0.25, 0.46), tono(k, d), T.trazo, 0.35);
        tierra(k, g, y, d, 0.02, i + 6);
        niebla(g, k, y, s * 0.13, 0.4);
      }),
    );
    const fx = W * 0.52;
    const fy = hy + s * 0.27;
    m.capa(0.7, (g) => {
      tierra(k, g, hy + s * 0.18, 0.06, 0.02, 1.1);
      // Tienda.
      const x = W * 0.52 + s * 0.31;
      const y = fy - s * 0.02;
      const h = s * 0.21;
      g.fillStyle = col(tono(k, 0.2));
      g.beginPath();
      poli(g, [x - h * 0.62, y, x, y - h, x + h * 0.45, y - h * 0.95, x + h * 1.05, y - s * 0.02, x + h * 0.55, y + s * 0.01]);
      g.fill();
      g.fillStyle = col(CALIDO, 0.8);
      g.beginPath();
      for (let i = 0; i < 11; i++) gubia(g, x - (i / 11) * h * 0.04, y - h * 0.95, x - h * 0.55 + (i / 11) * h * 0.5, y - s * 0.005, k.p * 0.75);
      g.fill();
      g.fillStyle = col(NEGRO);
      g.beginPath();
      poli(g, [x - h * 0.06, y - h * 0.72, x + h * 0.16, y, x - h * 0.22, y]);
      g.fill();
      // Tronco para sentarse y leños.
      g.fillStyle = col(T.cerca);
      g.beginPath();
      g.ellipse(fx - s * 0.27, fy + s * 0.02, s * 0.11, s * 0.026, -0.05, 0, 7);
      g.fill();
      g.beginPath();
      for (const q of [-0.6, -0.2, 0.25, 0.6]) gubia(g, fx + q * s * 0.11, fy + s * 0.022, fx - q * s * 0.05, fy - s * 0.022, s * 0.024);
      g.fill();
    });
    m.anim(0.7, (g, t) => {
      resplandor(g, k, fx, fy - s * 0.04, s * 0.5, 0.8 * (0.9 + 0.08 * Math.sin(t * 8) + 0.05 * Math.sin(t * 13)));
      fuego(g, k, fx, fy + s * 0.01, s * 0.1, s * 0.16, t);
      humo(g, k, fx, fy - s * 0.16, s * 0.4, t, 0.25);
    });
    m.capa(1, (g) => {
      const c = tierra(k, g, H * 0.97, 0, 0.04, 8.8);
      for (const f of [0.02, 0.1, 0.98]) pino(g, k, W * f, c(W * f) + s * 0.05, s * entre(k.r, 0.6, 0.85), T.cerca, CALIDO);
    });
  },

  cueva(k, m) {
    const { W, H, s, T } = k;
    const cx = W * 0.55;
    m.capa(0, (g) => {
      cielo(g, k, H * 0.75, astroDe(k, 0.55, 0.34));
      loma(g, k, { y: H * 0.6, amp: s * 0.12, ondas: 2.4, fase: 3, color: T.lejos, trazo: T.trazo, alfa: 0.5, pico: 0.8 });
      niebla(g, k, H * 0.66, s * 0.15, 0.6);
    });
    [0.3, 0.12, 0].forEach((d, i) =>
      m.capa(0.35 + i * 0.32, (g) => {
        const R = s * (0.34 + i * 0.14);
        const c = tono(k, d);
        const boca = (q: number) => {
          const n = k.ruido(Math.cos(q) * 2.2 + i * 9, Math.sin(q) * 2.2 + 5) - 0.5;
          const di = Math.sin(q) < 0 ? 1 + Math.max(0, k.ruido(q * 9 + i * 3, 2) - 0.62) * -1.3 : 0.72;
          return R * (1 + n * 0.55) * di;
        };
        g.fillStyle = col(c);
        g.beginPath();
        g.rect(-k.M - 5, -5, W + 2 * k.M + 10, H + 10);
        for (let j = 0; j <= 90; j++) {
          const q = (-j / 90) * Math.PI * 2;
          const x = cx + Math.cos(q) * boca(q) * 1.15;
          const y = H * 0.52 + Math.sin(q) * boca(q);
          if (j) g.lineTo(x, y);
          else g.moveTo(x, y);
        }
        g.closePath();
        g.fill("evenodd");
        g.fillStyle = col(T.trazo, 0.7 - i * 0.12);
        g.beginPath();
        for (let j = 0; j < 260; j++) {
          const q = k.r() * Math.PI * 2;
          const u = Math.pow(k.r(), 1.8);
          const b = boca(q) * (1.03 + u * 0.7);
          const x = cx + Math.cos(q) * b * 1.15;
          const y = H * 0.52 + Math.sin(q) * b;
          const l = s * entre(k.r, 0.03, 0.09);
          gubia(g, x, y, x + Math.cos(q) * l + entre(k.r, -0.01, 0.01) * s, y + Math.sin(q) * l, k.p * 0.95 * (1 - u));
        }
        g.fill();
      }),
    );
  },

  cripta(k, m) {
    const { W, H, s, T } = k;
    const cx = W * 0.5;
    const py = H * 0.5;
    const antorchas: [number, number][] = [];
    m.capa(0, (g) => {
      g.fillStyle = col(NEGRO);
      g.fillRect(-k.M, 0, W + 2 * k.M, H);
    });
    [0.2, 0.42, 0.75, 1.25].forEach((e, i) =>
      m.capa(0.08 + i * 0.26, (g) => {
        // Arcos de piedra que se repiten hacia el fondo.
        const a = s * 0.46 * e;
        const alto = s * 0.62 * e;
        const suelo = py + s * 0.36 * e;
        const gr = a * 0.34;
        const c = mezcla(mezcla(T.cerca, NEGRO, 0.2), T.lejos, 0.3 - i * 0.07);
        const luz = (x: number, y: number) => 1.05 - Math.abs(Math.abs(x - cx) - a * 0.9) / (a * 1.4) - Math.abs(y - (suelo - alto * 0.55)) / (alto * 1.5);
        const trazo = CALIDO;
        g.save();
        g.beginPath();
        g.rect(-k.M - 5, -5, W + 2 * k.M + 10, H + 10);
        g.moveTo(cx - a, suelo);
        g.lineTo(cx + a, suelo);
        g.lineTo(cx + a, suelo - alto + a);
        g.arc(cx, suelo - alto + a, a, 0, Math.PI, true);
        g.closePath();
        g.clip("evenodd");
        sillares(g, k, [-k.M - 5, 0, W + k.M + 5, 0, W + k.M + 5, suelo, -k.M - 5, suelo], { color: c, trazo, alto: Math.max(k.p * 3, gr * 0.42), largo: gr * 0.95, alfa: 0.55, luz });
        g.restore();
        // Dovelas.
        g.fillStyle = col(trazo, 0.8);
        g.beginPath();
        for (let j = 0; j <= 14; j++) {
          const q = Math.PI + (j / 14) * Math.PI;
          gubia(g, cx + Math.cos(q) * a * 1.02, suelo - alto + a + Math.sin(q) * a * 1.02, cx + Math.cos(q) * (a + gr), suelo - alto + a + Math.sin(q) * (a + gr), k.p * 0.7);
        }
        g.fill();
        g.fillStyle = col(mezcla(c, NEGRO, 0.45));
        g.fillRect(-k.M - 5, suelo, W + 2 * k.M + 10, H);
        tallar(g, {
          x0: cx - a * 2,
          x1: cx + a * 2,
          filas: Math.ceil((s * 0.36 * e) / (k.p * 1.6)),
          paso: k.p * 1.6,
          fila: (f) => suelo + (f + 1) * k.p * 1.6,
          tono: (x, _y, f) => limita(k.ruido(x * 0.03, f * 2.2 + i * 5) * 1.6 - 0.75 - (Math.abs(x - cx) / a) * 0.2) * 0.6,
          color: col(trazo, 0.6),
        });
        if (i === 1 || i === 2) antorchas.push([cx - a - gr * 0.5, suelo - alto * 0.5], [cx + a + gr * 0.5, suelo - alto * 0.5]);
      }),
    );
    m.anim(0.55, (g, t) =>
      antorchas.forEach(([x, y], i) => {
        const e = i < 2 ? 0.6 : 1;
        resplandor(g, k, x, y, s * 0.42 * e, 0.9 * (0.9 + 0.1 * Math.sin(t * 7 + i * 2)));
        g.fillStyle = col(T.cerca);
        g.fillRect(x - s * 0.008 * e, y, s * 0.016 * e, s * 0.11 * e);
        fuego(g, k, x, y + s * 0.005, s * 0.045 * e, s * 0.09 * e, t + i * 3);
      }),
    );
  },

  posada(k, m) {
    interior(k, m, true);
  },
  interior(k, m) {
    interior(k, m, false);
  },
};

/** Sala con vigas. En la posada, gran chimenea y mesas; si no, vela y estantería. */
function interior(k: K, m: Parameters<Montaje>[1], posada: boolean) {
  const { W, H, s } = k;
  const calido = CALIDO;
  // Dentro manda el fuego: la sala es parda a cualquier hora, algo más clara de día.
  const pared: Color = k.luz === "dia" || k.luz === "alba" ? [0.36, 0.05, 42] : [0.24, 0.042, 38];
  const madera: Color = mezcla(pared, NEGRO, 0.45);
  // En vertical el suelo sube para que la chimenea quede en el centro y no debajo de los textos.
  const sy = H * (H > W * 1.3 ? 0.66 : 0.74);
  const fx = W * (posada ? 0.6 : 0.66);
  const fa = s * 0.36;
  const fh = s * 0.3;
  const luzDesde = (x: number, y: number) => Math.exp(-(Math.hypot(x - fx, (y - sy + fh * 0.5) * 1.1) / (s * 0.62)));
  m.capa(0.12, (g) => {
    g.fillStyle = col(pared);
    g.fillRect(-k.M, 0, W + 2 * k.M, H);
    // Tablones verticales de la pared.
    const paso = s * 0.075;
    g.fillStyle = col(calido, 0.55);
    g.beginPath();
    for (let x = -k.M; x < W + k.M; x += paso) {
      for (let y = 0; y < sy; y += s * entre(k.r, 0.05, 0.1)) {
        const l = luzDesde(x, y);
        if (l < 0.13) continue;
        gubia(g, x + entre(k.r, 0, 3), y, x + entre(k.r, 0, 4), y + s * entre(k.r, 0.05, 0.13), k.p * 0.9 * l);
        if (k.r() < 0.5) gubia(g, x + paso * entre(k.r, 0.25, 0.8), y, x + paso * entre(k.r, 0.25, 0.8), y + s * entre(k.r, 0.03, 0.09), k.p * 0.5 * l);
      }
    }
    g.fill();
    // Ventana al exterior.
    const vx = W * 0.17;
    const vy = sy - s * 0.44;
    const va = s * 0.17;
    const vh = s * 0.22;
    g.save();
    g.beginPath();
    g.rect(vx - va / 2, vy, va, vh);
    g.clip();
    g.translate(vx - va / 2 - W * 0.62, vy - H * 0.2);
    cielo(g, k, H * 0.62, null);
    g.restore();
    g.strokeStyle = col(madera);
    g.lineWidth = s * 0.018;
    g.strokeRect(vx - va / 2, vy, va, vh);
    g.lineWidth = s * 0.009;
    g.beginPath();
    g.moveTo(vx, vy);
    g.lineTo(vx, vy + vh);
    g.moveTo(vx - va / 2, vy + vh * 0.48);
    g.lineTo(vx + va / 2, vy + vh * 0.48);
    g.stroke();
    // Suelo.
    g.fillStyle = col(mezcla(pared, NEGRO, 0.28));
    g.fillRect(-k.M, sy, W + 2 * k.M, H);
    tallar(g, {
      x0: -k.M,
      x1: W + k.M,
      filas: Math.ceil((H - sy) / (k.p * 1.9)),
      paso: k.p * 1.9,
      fila: (f) => sy + (f + 0.8) * k.p * 1.9,
      tono: (x, y, f) => limita((k.ruido(x * 0.012, f * 3.3) * 1.5 - 0.4) * luzDesde(x, sy + (y - sy) * 0.6) * 1.1) * 0.6,
      color: col(calido, 0.8),
    });
  });
  m.capa(0.3, (g) => {
    // Estante con jarras y platos.
    const ex = W * (posada ? 0.3 : 0.36);
    for (let n = 0; n < (posada ? 1 : 3); n++) {
      const ey = sy - s * (0.42 - n * 0.13);
      g.fillStyle = col(madera);
      g.fillRect(ex, ey, s * 0.2, s * 0.012);
      for (let i = 0; i < 6; i++) {
        const x = ex + s * (0.012 + i * 0.031);
        const h = s * entre(k.r, 0.035, 0.07);
        g.fillStyle = col(madera);
        g.fillRect(x, ey - h, s * 0.022, h);
        g.fillStyle = col(calido, 0.8);
        g.beginPath();
        gubia(g, x + s * 0.018, ey - h * 0.95, x + s * 0.018, ey - h * 0.1, k.p * 0.5);
        g.fill();
      }
    }
    // Chimenea de piedra.
    const c = mezcla(pared, NEGRO, 0.22);
    const luz = (x: number, y: number) => 0.25 + luzDesde(x, y) * 0.9;
    const campana = [fx - fa * 0.72, sy, fx - fa * 0.72, sy - fh * 1.32, fx - fa * 0.42, sy - fh * 1.7, fx - fa * 0.36, -5, fx + fa * 0.36, -5, fx + fa * 0.42, sy - fh * 1.7, fx + fa * 0.72, sy - fh * 1.32, fx + fa * 0.72, sy];
    sillares(g, k, campana, { color: c, trazo: calido, alto: s * 0.048, largo: s * 0.095, alfa: 0.8, luz });
    g.fillStyle = col(madera);
    g.fillRect(fx - fa * 0.82, sy - fh * 1.4, fa * 1.64, s * 0.034);
    g.fillStyle = col(calido, 0.8);
    g.beginPath();
    for (let i = 0; i < 5; i++) gubia(g, fx + fa * entre(k.r, -0.2, 0.75), sy - fh * 1.4 + s * (0.006 + i * 0.006), fx - fa * entre(k.r, 0.2, 0.7), sy - fh * 1.4 + s * (0.006 + i * 0.006), k.p * 0.45);
    g.fill();
    // Boca.
    g.fillStyle = col(NEGRO);
    g.beginPath();
    g.moveTo(fx - fa * 0.46, sy);
    g.lineTo(fx - fa * 0.46, sy - fh * 0.62);
    g.quadraticCurveTo(fx, sy - fh * 1.28, fx + fa * 0.46, sy - fh * 0.62);
    g.lineTo(fx + fa * 0.46, sy);
    g.fill();
    g.fillStyle = col(calido, 0.9);
    g.beginPath();
    for (let i = 0; i <= 12; i++) {
      const u = i / 12;
      const x = fx - fa * 0.46 + fa * 0.92 * u;
      const y = sy - fh * 0.62 - 4 * u * (1 - u) * fh * 0.33;
      gubia(g, x, y, x + (u - 0.5) * fa * 0.14, y - s * 0.036, k.p * 0.85);
    }
    g.fill();
    // Cosas de la repisa.
    for (const [q, h] of [[-0.62, 0.05], [-0.5, 0.075], [0.3, 0.04], [0.55, 0.085], [0.66, 0.05]] as const) {
      g.fillStyle = col(madera);
      g.fillRect(fx + fa * q, sy - fh * 1.4 - s * h, s * 0.024, s * h);
    }
    // Leños.
    g.fillStyle = col(mezcla(madera, NEGRO, 0.3));
    g.beginPath();
    for (const q of [-0.8, -0.35, 0.3, 0.8]) gubia(g, fx + q * fa * 0.32, sy + s * 0.004, fx - q * fa * 0.12, sy - s * 0.045, s * 0.03);
    g.fill();
  });
  m.anim(0.3, (g, t) => {
    const b = 0.92 + 0.06 * Math.sin(t * 6.1) + 0.05 * Math.sin(t * 11.3);
    resplandor(g, k, fx, sy - s * 0.08, s * 0.75, 0.75 * b);
    fuego(g, k, fx, sy - s * 0.012, fa * 0.62, fh * 0.72, t);
  });
  const lx = W * 0.36;
  m.anim(0.5, (g, t) => {
    // Farol que se mece en la viga.
    const l = H * 0.17;
    g.save();
    g.translate(lx, 0);
    g.rotate(Math.sin(t * 0.9) * 0.035);
    g.strokeStyle = col(NEGRO);
    g.lineWidth = s * 0.006;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, l);
    g.stroke();
    resplandor(g, k, 0, l + s * 0.035, s * 0.3, 0.8 + 0.06 * Math.sin(t * 5));
    g.fillStyle = col(k.T.brillo < 0.5 ? CALIDO : k.T.foco);
    g.fillRect(-s * 0.018, l + s * 0.012, s * 0.036, s * 0.05);
    g.fillStyle = col(NEGRO);
    g.beginPath();
    poli(g, [-s * 0.03, l + s * 0.014, 0, l - s * 0.014, s * 0.03, l + s * 0.014]);
    g.rect(-s * 0.027, l + s * 0.06, s * 0.054, s * 0.01);
    g.rect(-s * 0.021, l + s * 0.012, s * 0.005, s * 0.05);
    g.rect(s * 0.016, l + s * 0.012, s * 0.005, s * 0.05);
    g.fill();
    g.restore();
  });
  m.capa(0.75, (g) => {
    // Viga del techo.
    g.fillStyle = col(mezcla(madera, NEGRO, 0.12));
    g.fillRect(-k.M, 0, W + 2 * k.M, s * 0.055);
    g.fillStyle = col(calido, 0.6);
    g.beginPath();
    for (let i = 0; i < 26; i++) {
      const x = entre(k.r, -k.M, W + k.M);
      gubia(g, x, s * 0.05, x + s * entre(k.r, 0.05, 0.16), s * 0.047, k.p * 0.7);
    }
    g.fill();
    if (!posada) {
      const x = W * 0.33;
      g.fillStyle = col(NEGRO);
      g.fillRect(x - s * 0.25, H * 0.88, s * 0.62, s * 0.028);
      g.fillRect(x - s * 0.21, H * 0.88, s * 0.03, H);
      g.fillRect(x + s * 0.3, H * 0.88, s * 0.03, H);
      g.fillRect(x - s * 0.12, H * 0.88 - s * 0.03, s * 0.16, s * 0.03);
      g.fillRect(x - s * 0.1, H * 0.88 - s * 0.052, s * 0.13, s * 0.022);
      return;
    }
    const mesa = (x: number, y: number, e: number) => {
      const o = mezcla(madera, NEGRO, 0.55);
      g.fillStyle = col(o);
      g.fillRect(x - s * 0.2 * e, y, s * 0.4 * e, s * 0.03 * e);
      g.beginPath();
      poli(g, [x - s * 0.16 * e, y, x - s * 0.19 * e, H + 5, x - s * 0.155 * e, H + 5, x - s * 0.13 * e, y]);
      poli(g, [x + s * 0.13 * e, y, x + s * 0.155 * e, H + 5, x + s * 0.19 * e, H + 5, x + s * 0.16 * e, y]);
      g.fill();
      // Jarras.
      for (const q of [-0.1, 0.04, 0.12]) {
        const w = s * 0.034 * e;
        const h = s * 0.052 * e;
        const xx = x + q * s * e;
        g.fillRect(xx, y - h, w, h);
        g.strokeStyle = col(o);
        g.lineWidth = w * 0.2;
        g.beginPath();
        g.arc(xx + w * 1.08, y - h * 0.5, w * 0.32, -1.4, 1.4);
        g.stroke();
      }
      g.fillStyle = col(calido, 0.85);
      g.beginPath();
      const haciaFuego = fx > x ? 1 : -1;
      for (const q of [-0.1, 0.04, 0.12]) gubia(g, x + q * s * e + s * 0.017 * e * (1 + haciaFuego * 0.8), y - s * 0.048 * e, x + q * s * e + s * 0.017 * e * (1 + haciaFuego * 0.8), y - s * 0.008, k.p * 0.6);
      gubia(g, x + haciaFuego * s * 0.19 * e, y + s * 0.004, x - haciaFuego * s * 0.12 * e, y + s * 0.004, k.p * 0.7);
      g.fill();
    };
    mesa(W * 0.12, H * 0.86, 1.15);
    mesa(W * 0.94, H * 0.88, 1);
  });
}

/** Borde inferior mordido: la tinta se rompe en golpes de gubia y deja ver la página. */
function mordida(k: K): HTMLCanvasElement {
  const alto = k.s * 0.13;
  const [c, g] = lienzo(k.W, alto);
  g.fillStyle = "#000";
  g.beginPath();
  g.moveTo(0, alto);
  for (let x = 0; x <= k.W + 8; x += 8) g.lineTo(x, alto * (0.86 + 0.14 * k.ruido(x * 0.02, 3)));
  g.lineTo(k.W, alto);
  g.fill();
  g.beginPath();
  const n = Math.round(k.W / (k.p * 0.55));
  for (let i = 0; i < n; i++) {
    const x = k.r() * k.W;
    const y = alto * (0.94 - Math.pow(k.r(), 2.1) * 0.8);
    const l = k.s * entre(k.r, 0.05, 0.16);
    gubia(g, x, y, x + l * (k.r() < 0.5 ? -1 : 1), y + entre(k.r, -0.04, 0.04) * alto, k.p * entre(k.r, 0.4, 1.1) * (0.4 + (y / alto) * 0.8));
  }
  g.fill();
  return c;
}

export function montar(o: { W: number; H: number; dpr: number; escena: Escena; luz: Luz; semilla: string; nieve: boolean; borde: boolean }): Cuadro & { pintar: (g: G, t: number, px: number, py: number) => void } {
  const k = contexto(o.W, o.H, TINTAS[o.luz], o.luz, `${o.semilla}|${o.escena}`, o.dpr);
  const capas: Capa[] = [];
  MONTAJES[o.escena](k, {
    capa(prof, f) {
      const [img, g] = lienzo(k.W + 2 * k.M, k.H);
      g.translate(k.M, 0);
      f(g);
      capas.push({ img, prof });
    },
    anim: (prof, f) => capas.push({ anim: f, prof }),
  });
  const cerrado = ["posada", "interior", "cripta", "cueva"].includes(o.escena);
  if (o.nieve && !cerrado) {
    const c = copos(k, Math.round(Math.min(170, (o.W * o.H) / (o.dpr * o.dpr) / 2600)));
    // La nieve cae por delante de todo menos del primer término.
    capas.splice(Math.max(1, capas.length - 1), 0, { anim: (g, t) => nevar(g, k, c, t), prof: 0 });
  }
  const muerde = o.borde ? mordida(k) : null;
  return {
    W: k.W,
    H: k.H,
    M: k.M,
    capas,
    pintar(g, t, px, py) {
      g.globalCompositeOperation = "source-over";
      g.clearRect(0, 0, k.W, k.H);
      for (const c of capas) {
        const dx = -px * c.prof * k.M * 0.95;
        const dy = -py * c.prof * k.M * 0.25;
        if (c.img) g.drawImage(c.img, dx - k.M, dy);
        else {
          g.save();
          g.translate(dx, dy);
          c.anim!(g, t);
          g.restore();
        }
      }
      if (muerde) {
        g.globalCompositeOperation = "destination-out";
        g.drawImage(muerde, 0, k.H - muerde.height);
        g.globalCompositeOperation = "source-over";
      }
    },
  };
}
