// Piezas de las estampas: cielo, lomas, árboles, casas, torres, agua, fuego…
import { azarDe, col, crearRuido, entre, gubia, limita, mezcla, poli, suave, tallar, type Azar, type Color, type G } from "./pincel";
import type { Tintas } from "./paletas";
import type { Luz } from "../../comun/escenas";

/** Contexto de una estampa: medidas (en píxeles reales), tintas y azar. */
export interface K {
  W: number;
  H: number;
  /** Margen lateral para el desplazamiento de las capas. */
  M: number;
  /** Tamaño de referencia de los objetos. */
  s: number;
  T: Tintas;
  luz: Luz;
  r: Azar;
  ruido: (x: number, y: number) => number;
  /** Paso entre líneas talladas. */
  p: number;
}

export function contexto(W: number, H: number, T: Tintas, luz: Luz, semilla: string, dpr: number): K {
  const r = azarDe(semilla);
  const s = Math.min(H * 0.95, W * 1.05);
  return { W, H, M: Math.round(W * 0.05), s, T, luz, r, ruido: crearRuido(r), p: Math.max(3 * dpr, Math.min(5.2 * dpr, s / 95)) };
}

export type Cresta = (x: number) => number;

export function cielo(g: G, k: K, hy: number, astro: { x: number; y: number; r: number } | null) {
  const { W, H, M, T, p, ruido } = k;
  const fondo = g.createLinearGradient(0, 0, 0, hy);
  for (let i = 0; i <= 8; i++) fondo.addColorStop(i / 8, col(mezcla(T.alto, T.bajo, Math.pow(i / 8, 1.25))));
  g.fillStyle = fondo;
  g.fillRect(-M, 0, W + 2 * M, H);
  if (k.luz === "noche") {
    g.fillStyle = col(T.astro, 0.75);
    for (let i = 0; i < 70; i++) {
      const x = entre(k.r, -M, W + M);
      const y = Math.pow(k.r(), 1.4) * hy * 0.8;
      const t = entre(k.r, 0.4, 1.3) * (p / 4);
      g.beginPath();
      poli(g, [x, y - t * 1.7, x + t * 0.5, y, x, y + t * 1.7, x - t * 0.5, y]);
      poli(g, [x - t * 1.7, y, x, y + t * 0.5, x + t * 1.7, y, x, y - t * 0.5]);
      g.fill();
    }
  }
  if (astro) {
    const halo = g.createRadialGradient(astro.x, astro.y, astro.r * 0.7, astro.x, astro.y, astro.r * 6);
    halo.addColorStop(0, col(mezcla(T.bajo, T.astro, 0.6), 0.75));
    halo.addColorStop(0.35, col(mezcla(T.bajo, T.astro, 0.3), 0.3));
    halo.addColorStop(1, col(T.bajo, 0));
    g.fillStyle = halo;
    g.fillRect(-M, 0, W + 2 * M, hy);
  }
  const esc = 5.5 / Math.max(W, H * 1.2);
  tallar(g, {
    x0: -M,
    x1: W + M,
    filas: Math.ceil(hy / p),
    paso: p,
    fila: (f, x) => f * p + (ruido(x * esc * 1.2, f * 0.03 + 9) - 0.5) * p * 5,
    tono: (x, y) => {
      const nube = suave(0.4, 0.72, ruido(x * esc, y * esc * 3.4));
      const grad = 0.62 - 0.6 * suave(0, hy, y);
      let t = grad * 0.75 + nube * 0.55 - 0.08;
      if (astro) {
        const d = Math.hypot(x - astro.x, y - astro.y) / astro.r;
        if (d < 1.12) return 0;
        t -= 0.75 * Math.exp(-(d - 1) / 1.9);
      }
      return limita(t, 0, 0.8);
    },
    color: col(T.linea, k.luz === "dia" ? 0.5 : 0.72),
  });
  if (astro) {
    g.fillStyle = col(T.astro);
    g.beginPath();
    g.arc(astro.x, astro.y, astro.r, 0, Math.PI * 2);
    g.fill();
    if (k.luz === "noche") {
      // Mares de la luna.
      g.fillStyle = col(mezcla(T.astro, T.bajo, 0.45), 0.7);
      g.beginPath();
      for (let i = 0; i < 9; i++) {
        const a = -0.6 + i * 0.16;
        const y = astro.y + Math.sin(a) * astro.r * 0.9 + i * astro.r * 0.06;
        gubia(g, astro.x + astro.r * 0.75 - i * astro.r * 0.02, y, astro.x + astro.r * (0.05 + 0.25 * ((i * 7) % 3) / 3), y + astro.r * 0.05, astro.r * 0.1);
      }
      g.fill();
    }
  }
}

/** Una loma con su cresta y sus líneas de nivel talladas. */
export function loma(
  g: G,
  k: K,
  o: { y: number; amp: number; ondas: number; fase: number; color: Color; trazo: Color; alfa?: number; pico?: number; densidad?: number; hasta?: number; fuerza?: number },
): Cresta {
  const { W, H, M, ruido, p } = k;
  const f = o.ondas / W;
  const cresta: Cresta = (x) => {
    const n = ruido(x * f + o.fase, o.fase * 3.1) - 0.5;
    const pico = o.pico ? -Math.abs(ruido(x * f * 1.7 + o.fase * 2, 7.7) - 0.5) * o.pico : 0;
    return o.y + (n * 2 + pico) * o.amp;
  };
  g.fillStyle = col(o.color);
  g.beginPath();
  g.moveTo(-M, H);
  for (let x = -M; x <= W + M + 6; x += 6) g.lineTo(x, cresta(x));
  g.lineTo(W + M + 6, H);
  g.fill();
  const paso = p * (o.densidad ?? 1.15);
  const alto = (o.hasta ?? H) - o.y + o.amp;
  tallar(g, {
    x0: -M,
    x1: W + M,
    filas: Math.min(70, Math.ceil(alto / paso)),
    paso,
    fila: (i, x) => cresta(x) + (i + 0.9) * paso + (ruido(x * f * 5, i * 0.2 + o.fase) - 0.5) * paso * 2.2 - i * paso * 0.2 * (cresta(x) < o.y ? 0.4 : 0),
    tono: (x, y, i) => {
      // Más luz en las caras que miran al astro (derecha).
      const pend = (cresta(x + 9) - cresta(x - 9)) / 18;
      const cara = limita(0.5 + pend * 2.2);
      const n = ruido(x * f * 7 + i * 3.3, y * f * 5);
      return limita(cara * 0.75 + n * 0.75 - 0.62 - i * 0.008) * 1.1 * (o.fuerza ?? 1);
    },
    color: col(o.trazo, o.alfa ?? 0.75),
  });
  return cresta;
}

export function niebla(g: G, k: K, y: number, alto: number, alfa: number) {
  const n = g.createLinearGradient(0, y - alto, 0, y + alto * 0.7);
  n.addColorStop(0, col(k.T.niebla, 0));
  n.addColorStop(0.55, col(k.T.niebla, alfa));
  n.addColorStop(1, col(k.T.niebla, 0));
  g.fillStyle = n;
  g.fillRect(-k.M, y - alto, k.W + 2 * k.M, alto * 1.7);
}

export function pino(g: G, k: K, x: number, y: number, h: number, color: Color, trazo: Color, alfa = 0.8) {
  const r = k.r;
  const niveles = Math.max(4, Math.round(h / (k.p * 3.2)));
  const ancho = h * entre(r, 0.17, 0.23);
  const izq: number[] = [];
  const der: number[] = [];
  const ramas: [number, number, number, number][] = [];
  for (let i = 1; i <= niveles; i++) {
    const t = i / niveles;
    const yy = y - h + h * 0.94 * t;
    const a = ancho * Math.pow(t, 0.85) * entre(r, 0.82, 1.15);
    const b = ancho * Math.pow(t, 0.85) * entre(r, 0.82, 1.15);
    const cae = (h / niveles) * 0.35;
    izq.push(x - a, yy + cae, x - a * 0.42, yy - cae * 0.1);
    der.push(x + b, yy + cae, x + b * 0.42, yy - cae * 0.1);
    ramas.push([yy - (h / niveles) * 0.55, b, cae, a]);
  }
  g.fillStyle = col(color);
  g.beginPath();
  g.moveTo(x, y - h);
  for (let i = 0; i < der.length; i += 2) g.lineTo(der[i]!, der[i + 1]!);
  g.lineTo(x + h * 0.025, y - h * 0.06);
  g.lineTo(x + h * 0.025, y + h * 0.02);
  g.lineTo(x - h * 0.025, y + h * 0.02);
  g.lineTo(x - h * 0.025, y - h * 0.06);
  for (let i = izq.length - 2; i >= 0; i -= 2) {
    // Se recorre de abajo arriba y de dentro afuera.
    g.lineTo(izq[i]!, izq[i + 1]!);
  }
  g.closePath();
  g.fill();
  if (alfa <= 0) return;
  g.fillStyle = col(trazo, alfa);
  g.beginPath();
  const gr = Math.max(k.p * 0.32, h * 0.012);
  for (const [yy, b, cae] of ramas) {
    const n = Math.max(2, Math.round(b / (k.p * 1.1)));
    for (let j = 0; j < n; j++) {
      if (r() < 0.22) continue;
      const t = (j + 0.6) / n;
      const x1 = x + b * t * 0.8;
      gubia(g, x1, yy + cae * (0.3 + t), x1 + b * 0.24, yy + cae * (1.35 + t * 0.9), gr * entre(r, 0.7, 1.3));
    }
  }
  g.fill();
}

/** Árbol viejo sin hojas. */
export function arbolSeco(g: G, k: K, x: number, y: number, h: number, color: Color, inclina = 0) {
  const r = k.r;
  g.strokeStyle = col(color);
  g.lineCap = "round";
  const rama = (x0: number, y0: number, ang: number, l: number, gr: number, n: number) => {
    const x1 = x0 + Math.cos(ang) * l;
    const y1 = y0 + Math.sin(ang) * l;
    g.lineWidth = gr;
    g.beginPath();
    g.moveTo(x0, y0);
    g.quadraticCurveTo(x0 + Math.cos(ang + 0.25) * l * 0.5, y0 + Math.sin(ang + 0.25) * l * 0.5, x1, y1);
    g.stroke();
    if (n <= 0 || gr < 0.6) return;
    const hijos = n > 3 ? 2 : 2 + (r() < 0.4 ? 1 : 0);
    for (let i = 0; i < hijos; i++) rama(x1, y1, ang + entre(r, -0.75, 0.75) - Math.cos(ang) * 0.05, l * entre(r, 0.6, 0.82), gr * 0.62, n - 1);
  };
  rama(x, y, -Math.PI / 2 + inclina, h * 0.32, h * 0.055, 5);
}

export interface Ventana {
  x: number;
  y: number;
  w: number;
  h: number;
  arco?: boolean;
}

/** Casa en tres cuartos: hastial al frente y tejado en fuga hacia la derecha. */
export function casa(g: G, k: K, o: { x: number; y: number; a: number; p: number; h: number; t: number; color: Color; trazo: Color; chimenea?: boolean; ventanas: Ventana[]; humos?: [number, number][] }) {
  const { x, y, a, p, h, t } = o;
  const al = a * 0.1;
  const claro = mezcla(o.color, o.trazo, 0.16);
  if (o.chimenea) {
    const cx = x + a * 0.5 + p * 0.62;
    g.fillStyle = col(o.color);
    g.fillRect(cx, y - h - t * 1.3, a * 0.13, t * 0.8);
    o.humos?.push([cx + a * 0.065, y - h - t * 1.32]);
  }
  // Muro lateral.
  g.fillStyle = col(mezcla(o.color, o.trazo, 0.07));
  g.fillRect(x + a, y - h, p, h);
  // Hastial.
  g.fillStyle = col(o.color);
  g.beginPath();
  poli(g, [x, y, x, y - h, x + a / 2, y - h - t, x + a, y - h, x + a, y]);
  g.fill();
  // Entramado del hastial.
  g.strokeStyle = col(o.trazo, 0.38);
  g.lineWidth = Math.max(1, k.p * 0.22);
  g.beginPath();
  for (let i = 1; i < 7; i++) {
    const xx = x + (a * i) / 7;
    const top = y - h - t * (1 - Math.abs((i / 7) * 2 - 1)) + t * 0.14;
    g.moveTo(xx, y);
    g.lineTo(xx, top);
  }
  g.moveTo(x, y - h);
  g.lineTo(x + a, y - h);
  g.stroke();
  // Tejado.
  g.fillStyle = col(claro);
  g.beginPath();
  const cumbre = y - h - t - al * 0.4;
  poli(g, [x + a / 2, cumbre, x + a / 2 + p, cumbre, x + a + p + al, y - h + al, x + a + al, y - h + al]);
  g.fill();
  g.fillStyle = col(o.trazo, 0.85);
  g.beginPath();
  const n = Math.max(5, Math.round(p / (k.p * 0.95)));
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const x0 = x + a / 2 + p * u;
    const x1 = x + a + al + p * u;
    const largo = entre(k.r, 0.55, 0.98);
    gubia(g, x0 + 1, cumbre + 1, x0 + (x1 - x0) * largo, cumbre + (y - h + al - cumbre) * largo, k.p * entre(k.r, 0.4, 0.75));
  }
  g.fill();
  // Alero izquierdo.
  g.strokeStyle = col(claro);
  g.lineWidth = Math.max(2, al * 0.7);
  g.lineCap = "square";
  g.beginPath();
  g.moveTo(x - al, y - h + al);
  g.lineTo(x + a / 2, cumbre + al * 0.2);
  g.lineTo(x + a + al, y - h + al);
  g.stroke();
  const vw = a * 0.2;
  const vh = h * 0.36;
  o.ventanas.push({ x: x + a * 0.5 - vw / 2, y: y - h - t * 0.34, w: vw, h: vh * 0.8 });
  if (k.r() < 0.75) o.ventanas.push({ x: x + a * 0.18, y: y - h * 0.72, w: vw, h: vh });
  g.fillStyle = col(mezcla(o.color, [0.05, 0.01, 250], 0.6));
  g.fillRect(x + a * 0.56, y - h * 0.7, a * 0.24, h * 0.7);
  const nv = Math.max(1, Math.floor(p / (a * 0.6)));
  for (let i = 0; i < nv; i++) if (k.r() < 0.7) o.ventanas.push({ x: x + a + p * ((i + 0.5) / nv) - vw / 2, y: y - h * 0.66, w: vw, h: vh });
}

/** Cristal encendido con su cruceta. */
export function pintarVentanas(g: G, k: K, v: Ventana[], oscuro: Color) {
  const { T } = k;
  const dia = k.luz === "dia";
  for (const o of v) {
    g.fillStyle = dia ? col(mezcla(oscuro, T.trazo, 0.45)) : col(T.foco);
    g.beginPath();
    if (o.arco) {
      g.moveTo(o.x, o.y + o.h);
      g.lineTo(o.x, o.y + o.w / 2);
      g.arc(o.x + o.w / 2, o.y + o.w / 2, o.w / 2, Math.PI, 0);
      g.lineTo(o.x + o.w, o.y + o.h);
    } else g.rect(o.x, o.y, o.w, o.h);
    g.fill();
    g.fillStyle = col(oscuro);
    const b = Math.max(1, o.w * 0.11);
    g.fillRect(o.x + o.w / 2 - b / 2, o.y, b, o.h);
    g.fillRect(o.x, o.y + o.h * 0.45, o.w, b);
  }
}

/** Resplandor de ventanas y fuegos, para animar con un leve parpadeo. */
export function resplandor(g: G, k: K, x: number, y: number, r: number, a: number) {
  const q = g.createRadialGradient(x, y, 0, x, y, r);
  q.addColorStop(0, col(k.T.foco, 0.55 * a));
  q.addColorStop(0.3, col(k.T.foco, 0.2 * a));
  q.addColorStop(1, col(k.T.foco, 0));
  g.fillStyle = q;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

/** Humo o vapor: hebras talladas que ondulan. */
export function humo(g: G, k: K, x: number, y: number, h: number, t: number, a = 0.5) {
  g.fillStyle = col(mezcla(k.T.niebla, k.T.trazo, 0.4), a);
  g.beginPath();
  for (let j = 0; j < 3; j++) {
    const pasos = 14;
    const izq: number[] = [];
    const der: number[] = [];
    for (let i = 0; i <= pasos; i++) {
      const u = i / pasos;
      const o = Math.sin(u * 5.5 - t * 0.9 + j * 1.7) * h * 0.07 * u + u * u * h * 0.32 + (j - 1) * h * 0.03 * (0.4 + u);
      const gr = k.p * 0.5 * Math.sin(Math.PI * Math.min(1, u * 1.02)) * (1 - u * 0.4);
      izq.push(x + o - gr, y - u * h * (0.8 + j * 0.12));
      der.push(x + o + gr, y - u * h * (0.8 + j * 0.12));
    }
    g.moveTo(izq[0]!, izq[1]!);
    for (let i = 2; i < izq.length; i += 2) g.lineTo(izq[i]!, izq[i + 1]!);
    for (let i = der.length - 2; i >= 0; i -= 2) g.lineTo(der[i]!, der[i + 1]!);
    g.closePath();
  }
  g.fill();
}

/** Llamas: lenguas que suben y se deforman con el tiempo. */
export function fuego(g: G, k: K, x: number, y: number, a: number, h: number, t: number) {
  const { T } = k;
  const capas: [number, Color, number][] = [
    [1, mezcla(T.foco, [0.55, 0.2, 35], 0.7), 0],
    [0.72, T.foco, 1.3],
    [0.4, mezcla(T.foco, [0.98, 0.06, 95], 0.7), 2.1],
  ];
  for (const [e, c, f] of capas) {
    g.fillStyle = col(c);
    g.beginPath();
    g.moveTo(x - (a / 2) * e, y);
    const n = 5;
    for (let i = 0; i < n; i++) {
      const u0 = i / n;
      const u1 = (i + 1) / n;
      const um = (u0 + u1) / 2;
      const env = Math.sin(Math.PI * um);
      const alt = h * e * (0.35 + 0.65 * env) * (0.82 + 0.18 * Math.sin(t * 5.3 + i * 2.1 + f) + 0.1 * Math.sin(t * 9.7 + i * 4 + f));
      const bal = Math.sin(t * 3.1 + i * 1.7 + f) * a * 0.05;
      const xa = x + (u0 - 0.5) * a * e;
      const xb = x + (u1 - 0.5) * a * e;
      g.quadraticCurveTo(xa - a * 0.02, y - alt * 0.55, (xa + xb) / 2 + bal, y - alt);
      g.quadraticCurveTo(xb + a * 0.02, y - alt * 0.5, xb, y - (i === n - 1 ? 0 : alt * 0.22));
    }
    g.closePath();
    g.fill();
  }
}

export interface Copo {
  x: number;
  y: number;
  v: number;
  t: number;
  f: number;
}
export function copos(k: K, n: number): Copo[] {
  return Array.from({ length: n }, () => ({ x: k.r(), y: k.r(), v: entre(k.r, 0.03, 0.085), t: entre(k.r, 0.35, 1.25), f: k.r() * 6.28 }));
}
export function nevar(g: G, k: K, c: Copo[], t: number) {
  const claro = k.luz === "dia" || k.luz === "alba";
  g.fillStyle = col(claro ? [0.995, 0, 0] : mezcla(k.T.trazo, [0.97, 0.01, 220], 0.7), claro ? 0.95 : 0.8);
  g.beginPath();
  for (const o of c) {
    const y = ((o.y + t * o.v) % 1) * k.H;
    const x = ((((o.x + Math.sin(t * 0.5 + o.f) * 0.012 - t * o.v * 0.35) % 1) + 1) % 1) * k.W;
    const q = o.t * k.p * 0.36;
    g.moveTo(x + q, y);
    g.arc(x, y, q, 0, 6.29);
  }
  g.fill();
}

/** Agua con reflejo vertical del astro o de un foco. */
export function agua(g: G, k: K, y0: number, y1: number, brillos: { x: number; ancho: number; color: Color }[], t = 0) {
  const { W, M, T, p, ruido } = k;
  const q = g.createLinearGradient(0, y0, 0, y1);
  q.addColorStop(0, col(mezcla(T.bajo, T.lejos, 0.35)));
  q.addColorStop(1, col(mezcla(T.alto, T.cerca, 0.5)));
  g.fillStyle = q;
  g.fillRect(-M, y0, W + 2 * M, y1 - y0);
  const filas = Math.ceil((y1 - y0) / (p * 0.95));
  tallar(g, {
    x0: -M,
    x1: W + M,
    filas,
    paso: p * 0.95,
    fila: (f, x) => y0 + f * p * 0.95 + Math.sin(x * 0.02 + f * 1.3 + t) * p * 0.18,
    tono: (x, y, f) => limita(ruido(x * (4 / W) * (1.6 - (f / filas) * 0.9) + f * 5.1, f * 0.7) * 1.5 - 0.5) * 0.85,
    color: col(mezcla(T.linea, T.cerca, 0.5), 0.75),
  });
  for (const b of brillos)
    tallar(g, {
      x0: b.x - b.ancho * 2,
      x1: b.x + b.ancho * 2,
      filas,
      paso: p * 0.95,
      res: 4,
      fila: (f, x) => y0 + (f + 0.5) * p * 0.95 + Math.sin(x * 0.03 + f) * p * 0.12,
      tono: (x, _y, f) => limita(1.05 - Math.abs(x - b.x + (ruido(f * 1.9, b.x) - 0.5) * b.ancho * 1.4) / (b.ancho * (0.45 + (f / filas) * 0.8))) * 0.75,
      color: col(b.color, 0.9),
    });
}

/** Sillares o tablones: hiladas de juntas claras sobre un muro oscuro. */
export function sillares(g: G, k: K, poligono: number[], o: { color: Color; trazo: Color; alto: number; largo: number; alfa?: number; luz?: (x: number, y: number) => number }) {
  g.save();
  g.beginPath();
  poli(g, poligono);
  g.fillStyle = col(o.color);
  g.fill();
  g.clip();
  const xs = poligono.filter((_, i) => i % 2 === 0);
  const ys = poligono.filter((_, i) => i % 2 === 1);
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const y0 = Math.min(...ys);
  const y1 = Math.max(...ys);
  g.fillStyle = col(o.trazo, o.alfa ?? 0.5);
  g.beginPath();
  let fila = 0;
  for (let y = y0; y < y1; y += o.alto, fila++) {
    for (let x = x0 - (fila % 2) * o.largo * 0.5; x < x1; ) {
      const l = o.largo * entre(k.r, 0.75, 1.25);
      const lz = o.luz ? limita(o.luz(x + l / 2, y)) : 0.6;
      if (lz > 0.06) {
        // Canto iluminado de cada piedra: arriba y a la derecha.
        const gr = k.p * 0.62 * lz;
        gubia(g, x + l * 0.95, y + o.alto * 0.12, x + l * entre(k.r, 0.05, 0.4), y + o.alto * 0.14, gr);
        gubia(g, x + l * 0.95, y + o.alto * 0.12, x + l * 0.96, y + o.alto * 0.85, gr * 0.8);
        if (lz > 0.5 && k.r() < 0.5) gubia(g, x + l * 0.8, y + o.alto * 0.5, x + l * 0.35, y + o.alto * 0.52, gr * 0.6);
      }
      x += l;
    }
  }
  g.fill();
  g.restore();
}
