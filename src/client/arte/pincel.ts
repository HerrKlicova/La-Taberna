// Herramientas de dibujo del «grabado»: todo se construye con líneas talladas
// de grosor variable, como en una plancha de madera entintada.

export type Color = readonly [l: number, c: number, h: number];
export type G = CanvasRenderingContext2D;

export const col = ([l, c, h]: Color, a = 1) => `oklch(${l.toFixed(3)} ${c.toFixed(3)} ${h.toFixed(1)}${a < 1 ? ` / ${a.toFixed(3)}` : ""})`;

/** Mezcla dos colores por el camino corto del tono. */
export function mezcla(a: Color, b: Color, t: number): Color {
  let dh = ((b[2] - a[2] + 540) % 360) - 180;
  if (a[1] < 0.004) dh = 0;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + dh * t];
}

export type Azar = () => number;

/** Generador con semilla de texto: el mismo lugar se dibuja siempre igual. */
export function azarDe(semilla: string): Azar {
  let h = 2166136261;
  for (let i = 0; i < semilla.length; i++) h = Math.imul(h ^ semilla.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const entre = (r: Azar, a: number, b: number) => a + (b - a) * r();
export const limita = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const suave = (a: number, b: number, x: number) => {
  const t = limita((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Ruido de valor en 2D, continuo, en [0, 1]. */
export function crearRuido(r: Azar): (x: number, y: number) => number {
  const n = 256;
  const tabla = Float32Array.from({ length: n * n }, r);
  const v = (x: number, y: number) => tabla[(((y % n) + n) % n) * n + (((x % n) + n) % n)]!;
  const base = (x: number, y: number) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const fx = suave(0, 1, x - xi);
    const fy = suave(0, 1, y - yi);
    const a = v(xi, yi) + (v(xi + 1, yi) - v(xi, yi)) * fx;
    const b = v(xi, yi + 1) + (v(xi + 1, yi + 1) - v(xi, yi + 1)) * fx;
    return a + (b - a) * fy;
  };
  return (x, y) => base(x, y) * 0.57 + base(x * 2.1 + 17, y * 2.1 + 5) * 0.28 + base(x * 4.3 + 3, y * 4.3 + 41) * 0.15;
}

/**
 * Líneas talladas: recorre filas de `y0` a `y1` y dibuja cada una con un grosor
 * que depende del tono (0 = nada, 1 = la línea ocupa todo el paso).
 */
export function tallar(
  g: G,
  o: {
    x0: number;
    x1: number;
    filas: number;
    /** Altura de la fila k en x. */
    fila: (k: number, x: number) => number;
    paso: number;
    tono: (x: number, y: number, k: number) => number;
    color: string;
    res?: number;
  },
) {
  const res = o.res ?? 7;
  g.fillStyle = o.color;
  g.beginPath();
  for (let k = 0; k < o.filas; k++) {
    let arriba: number[] = [];
    let abajo: number[] = [];
    const cerrar = () => {
      if (arriba.length >= 4) {
        g.moveTo(arriba[0]!, arriba[1]!);
        for (let i = 2; i < arriba.length; i += 2) g.lineTo(arriba[i]!, arriba[i + 1]!);
        for (let i = abajo.length - 2; i >= 0; i -= 2) g.lineTo(abajo[i]!, abajo[i + 1]!);
        g.closePath();
      }
      arriba = [];
      abajo = [];
    };
    for (let x = o.x0; x <= o.x1 + res; x += res) {
      const y = o.fila(k, x);
      const t = limita(o.tono(x, y, k), 0, 1) * o.paso * 0.5;
      if (t < 0.12) {
        // La línea acaba en punta.
        if (arriba.length) {
          arriba.push(x, y);
          abajo.push(x, y);
        }
        cerrar();
        continue;
      }
      arriba.push(x, y - t);
      abajo.push(x, y + t);
    }
    cerrar();
  }
  g.fill();
}

/** Trazo de gubia: una cuña que empieza ancha y acaba en punta. */
export function gubia(g: G, x: number, y: number, x2: number, y2: number, ancho: number) {
  const dx = x2 - x;
  const dy = y2 - y;
  const l = Math.hypot(dx, dy) || 1;
  const nx = (-dy / l) * ancho * 0.5;
  const ny = (dx / l) * ancho * 0.5;
  g.moveTo(x - dx * 0.08, y - dy * 0.08);
  g.quadraticCurveTo(x + dx * 0.2 + nx, y + dy * 0.2 + ny, x2, y2);
  g.quadraticCurveTo(x + dx * 0.2 - nx, y + dy * 0.2 - ny, x - dx * 0.08, y - dy * 0.08);
}

export function poli(g: G, puntos: number[]) {
  g.moveTo(puntos[0]!, puntos[1]!);
  for (let i = 2; i < puntos.length; i += 2) g.lineTo(puntos[i]!, puntos[i + 1]!);
  g.closePath();
}

export function lienzo(w: number, h: number): [HTMLCanvasElement, G] {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return [c, c.getContext("2d")!];
}
