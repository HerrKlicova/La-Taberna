// Dado de 20 caras en three.js: hueso tallado sobre una mesa de madera grabada.
// El resultado lo decide el servidor; aquí se lanza con física real y se orienta
// el dibujo para que la cara de arriba sea la correcta.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { Luz } from "../../comun/escenas";
import { TINTAS } from "../arte/paletas";
import { azarDe, col, crearRuido, entre, gubia, lienzo, limita, tallar } from "../arte/pincel";
import { simular } from "./fisica";
import { golpe } from "./sonido";

const FUENTE = '"Grenze Gotisch Variable", "Grenze Gotisch", Georgia, serif';
const TAM = 256;

/** Cara del dado: hueso con sombreado de gubia y el número en negro. */
function texturaCara(n: number): { mapa: THREE.CanvasTexture; brillo: THREE.CanvasTexture } {
  const r = azarDe(`cara${n}`);
  const [c, g] = lienzo(TAM, TAM);
  g.fillStyle = "#e9dcc0";
  g.fillRect(0, 0, TAM, TAM);
  g.fillStyle = "rgba(120,82,44,.5)";
  g.beginPath();
  for (let i = 0; i < 46; i++) {
    // Rayado en la base y el lado izquierdo del triángulo.
    const u = r();
    if (i % 3) gubia(g, u * TAM, TAM - r() * 6, u * TAM + entre(r, -5, 5), TAM - entre(r, 14, 40), entre(r, 2, 4.5));
    else gubia(g, u * TAM * 0.5, TAM * (1 - u), u * TAM * 0.5 + entre(r, 14, 30), TAM * (1 - u) + 6, entre(r, 2, 4));
  }
  g.fill();
  const numero = (ctx: CanvasRenderingContext2D, color: string) => {
    ctx.fillStyle = color;
    ctx.font = `700 118px ${FUENTE}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    const m = ctx.measureText(String(n));
    const alto = m.actualBoundingBoxAscent;
    ctx.fillText(String(n), TAM / 2, TAM * (2 / 3) + alto / 2 - 2);
    if (n === 6 || n === 9) ctx.fillRect(TAM / 2 - 20, TAM * (2 / 3) + alto / 2 + 8, 40, 6);
  };
  numero(g, n === 20 ? "#a8620c" : n === 1 ? "#a3271c" : "#2a1a10");
  const mapa = new THREE.CanvasTexture(c);
  mapa.colorSpace = THREE.SRGBColorSpace;
  mapa.anisotropy = 8;
  const [c2, g2] = lienzo(TAM, TAM);
  g2.fillStyle = "#000";
  g2.fillRect(0, 0, TAM, TAM);
  numero(g2, "#fff");
  const brillo = new THREE.CanvasTexture(c2);
  brillo.anisotropy = 8;
  return { mapa, brillo };
}

/** Tablero de la mesa: tablones con veta tallada. */
function texturaMesa(luz: Luz): THREE.CanvasTexture {
  const T = TINTAS[luz];
  const N = 1024;
  const r = azarDe("mesa");
  const ruido = crearRuido(r);
  const [c, g] = lienzo(N, N);
  g.fillStyle = col([0.2, 0.035, T.cerca[2]]);
  g.fillRect(0, 0, N, N);
  const tablones = 5;
  for (let i = 0; i < tablones; i++) {
    const y0 = (i / tablones) * N;
    const h = N / tablones;
    g.save();
    g.beginPath();
    g.rect(0, y0, N, h);
    g.clip();
    g.fillStyle = col([0.17 + 0.035 * ((i * 3) % 4) / 3, 0.034, T.cerca[2]]);
    g.fillRect(0, y0, N, h);
    const nudo = { x: entre(r, 0.2, 0.8) * N, y: y0 + h * entre(r, 0.35, 0.65) };
    tallar(g, {
      x0: 0,
      x1: N,
      filas: 24,
      paso: h / 22,
      // Periódica en x para que la textura se repita sin costuras.
      fila: (k, x) => {
        const dx = (x - nudo.x) / 90;
        const dy = y0 + (k * h) / 22 - nudo.y;
        return y0 + (k * h) / 22 + Math.sign(dy || 1) * 22 * Math.exp(-dx * dx) * Math.exp(-Math.abs(dy) / 60) + Math.sin((x / N) * Math.PI * 2 + k) * 2;
      },
      tono: (x, _y, k) => {
        const u = x / N;
        const n = ruido(u * 9, k * 1.3 + i * 40) * (1 - u) + ruido(u * 9 - 9, k * 1.3 + i * 40) * u;
        return limita(n * 1.7 - 0.62) * 0.55;
      },
      color: col([0.46, 0.055, T.trazo[2]], 0.62),
      res: 9,
    });
    g.fillStyle = "rgba(0,0,0,.7)";
    g.fillRect(0, y0, N, 5);
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(5, 5);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

interface Cara {
  v: [number, number, number];
  centro: THREE.Vector3;
  normal: THREE.Vector3;
  /** Dirección del centro al vértice superior del número. */
  arriba: THREE.Vector3;
}

function icosaedro(): { vertices: THREE.Vector3[]; caras: Cara[] } {
  const pos = new THREE.IcosahedronGeometry(1, 0).getAttribute("position");
  const vertices: THREE.Vector3[] = [];
  const indice = (p: THREE.Vector3) => {
    let i = vertices.findIndex((q) => q.distanceTo(p) < 1e-4);
    if (i < 0) i = vertices.push(p) - 1;
    return i;
  };
  const caras: Cara[] = [];
  for (let i = 0; i < 20; i++) {
    const v = [0, 1, 2].map((j) => indice(new THREE.Vector3().fromBufferAttribute(pos, i * 3 + j))) as Cara["v"];
    const centro = v.reduce((s, x) => s.add(vertices[x]!), new THREE.Vector3()).divideScalar(3);
    caras.push({ v, centro, normal: centro.clone().normalize(), arriba: vertices[v[2]]!.clone().sub(centro).normalize() });
  }
  return { vertices, caras };
}

/** Reparte los números: caras opuestas suman 21 y los consecutivos quedan lejos. */
function numerar(caras: Cara[]): number[] {
  const num = new Array<number>(20).fill(0);
  let previa = 0;
  for (let n = 1; n <= 10; n++) {
    let mejor = -1;
    let punt = Infinity;
    for (let i = 0; i < 20; i++) {
      if (num[i]) continue;
      const d = n === 1 ? 0 : Math.abs(caras[i]!.normal.dot(caras[previa]!.normal) + 0.35);
      if (d < punt) [punt, mejor] = [d, i];
    }
    const op = caras.findIndex((c) => c.normal.dot(caras[mejor]!.normal) < -0.999);
    num[mejor] = n;
    num[op] = 21 - n;
    previa = mejor;
  }
  return num;
}

/** Dado con cantos y esquinas matados, para que coja luz en los bordes. */
function geometria(vertices: THREE.Vector3[], caras: Cara[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const geo = new THREE.BufferGeometry();
  const mete = (p: THREE.Vector3, n: THREE.Vector3, u = 0.5, w = 0.95) => {
    pos.push(p.x, p.y, p.z);
    nor.push(n.x, n.y, n.z);
    uv.push(u, w);
  };
  const K = 0.93;
  const dentro = (c: Cara, v: number) => vertices[v]!.clone().sub(c.centro).multiplyScalar(K).add(c.centro);
  const UV: [number, number][] = [[0, 0], [1, 0], [0.5, 1]];
  caras.forEach((c, i) => {
    geo.addGroup(pos.length / 3, 3, i);
    c.v.forEach((v, j) => mete(dentro(c, v), c.normal, ...UV[j]!));
  });
  const inicio = pos.length / 3;
  const tri = (a: [THREE.Vector3, THREE.Vector3], b: [THREE.Vector3, THREE.Vector3], c: [THREE.Vector3, THREE.Vector3]) => {
    // Orienta hacia fuera.
    const n = b[0].clone().sub(a[0]).cross(c[0].clone().sub(a[0]));
    const [x, y, z] = n.dot(a[0]) >= 0 ? [a, b, c] : [a, c, b];
    for (const q of [x, y, z]) mete(q[0], q[1]);
  };
  for (let i = 0; i < 20; i++)
    for (let j = i + 1; j < 20; j++) {
      const comunes = caras[i]!.v.filter((v) => caras[j]!.v.includes(v));
      if (comunes.length !== 2) continue;
      const [p, q] = comunes as [number, number];
      const [A, B] = [caras[i]!, caras[j]!];
      const a1: [THREE.Vector3, THREE.Vector3] = [dentro(A, p), A.normal];
      const a2: [THREE.Vector3, THREE.Vector3] = [dentro(A, q), A.normal];
      const b1: [THREE.Vector3, THREE.Vector3] = [dentro(B, p), B.normal];
      const b2: [THREE.Vector3, THREE.Vector3] = [dentro(B, q), B.normal];
      tri(a1, a2, b1);
      tri(a2, b2, b1);
    }
  vertices.forEach((v, vi) => {
    const suyas = caras.filter((c) => c.v.includes(vi));
    const eje = v.clone().normalize();
    const ref = suyas[0]!.normal.clone().sub(eje.clone().multiplyScalar(eje.dot(suyas[0]!.normal))).normalize();
    const otro = eje.clone().cross(ref);
    const ang = (c: Cara) => Math.atan2(c.normal.dot(otro), c.normal.dot(ref));
    suyas.sort((a, b) => ang(a) - ang(b));
    const punta: [THREE.Vector3, THREE.Vector3] = [suyas.reduce((s, c) => s.add(dentro(c, vi)), new THREE.Vector3()).divideScalar(5).multiplyScalar(1.008), eje];
    suyas.forEach((c, k) => {
      const d = suyas[(k + 1) % 5]!;
      tri(punta, [dentro(c, vi), c.normal], [dentro(d, vi), d.normal]);
    });
  });
  geo.addGroup(inicio, pos.length / 3 - inicio, 20);
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  return geo;
}

export interface DadoD20 {
  /** Lanza el dado. Resuelve cuando se ha parado en la cara indicada. */
  lanzar(): Promise<void>;
  destruir(): void;
}

export async function crearDado(lz: HTMLCanvasElement, o: { resultado: number; luz: Luz; sonido: boolean; tinte: string }): Promise<DadoD20> {
  await document.fonts.load(`700 100px ${FUENTE}`, "0123456789").catch(() => undefined);
  const renderer = new THREE.WebGLRenderer({ canvas: lz, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  const escena = new THREE.Scene();
  const fondo = new THREE.Color(0x07080c);
  escena.background = fondo;
  escena.fog = new THREE.Fog(fondo, 9, 17);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const entorno = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  escena.environment = entorno;
  escena.environmentIntensity = 0.2;

  const camara = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
  const calida = new THREE.SpotLight(0xffcf96, 150, 0, 0.62, 0.85, 1.7);
  calida.castShadow = true;
  calida.shadow.mapSize.set(1024, 1024);
  calida.shadow.radius = 5;
  calida.shadow.bias = -0.0006;
  calida.shadow.normalBias = 0.02;
  const fria = new THREE.DirectionalLight(0x9fc4ff, 0.4);
  escena.add(calida, calida.target, fria, fria.target);

  const texMesa = texturaMesa(o.luz);
  const matMesa = new THREE.MeshStandardMaterial({ map: texMesa, roughness: 0.72, metalness: 0, envMapIntensity: 0.4 });
  const mesa = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), matMesa);
  mesa.rotation.x = -Math.PI / 2;
  mesa.receiveShadow = true;
  escena.add(mesa);

  const { vertices, caras } = icosaedro();
  const numeros = numerar(caras);
  const geo = geometria(vertices, caras);
  const base = { roughness: 0.6, metalness: 0, clearcoat: 0.16, clearcoatRoughness: 0.5 };
  const materiales = numeros.map((n) => {
    const { mapa, brillo } = texturaCara(n);
    return new THREE.MeshPhysicalMaterial({ ...base, map: mapa, emissiveMap: brillo, emissive: new THREE.Color(0xffd9a0), emissiveIntensity: 0 });
  });
  const canto = new THREE.MeshPhysicalMaterial({ ...base, color: 0xe2d2b0, roughness: 0.34 });
  const dado = new THREE.Mesh(geo, [...materiales, canto]);
  dado.castShadow = true;
  escena.add(dado);

  // --- Trayectoria orientada al resultado ---
  const tr = simular(
    vertices.map((v) => v.toArray()),
    caras.map((c) => c.v),
    caras.map((c) => c.normal.toArray()),
  );
  const cuadro = (i: number, p: THREE.Vector3, q: THREE.Quaternion) => {
    const k = Math.max(0, Math.min(tr.n - 1, i)) * 7;
    const d = tr.pasos;
    p.set(d[k]!, d[k + 1]!, d[k + 2]!);
    q.set(d[k + 3]!, d[k + 4]!, d[k + 5]!, d[k + 6]!);
  };
  const pFin = new THREE.Vector3();
  const qFin = new THREE.Quaternion();
  cuadro(tr.n - 1, pFin, qFin);
  let arriba = 0;
  let alto = -2;
  caras.forEach((c, i) => {
    const y = c.normal.clone().applyQuaternion(qFin).y;
    if (y > alto) [alto, arriba] = [y, i];
  });
  const cara = numeros.indexOf(Math.max(1, Math.min(20, o.resultado)));
  const marco = (c: Cara) => new THREE.Matrix4().makeBasis(c.normal, c.arriba, c.normal.clone().cross(c.arriba));
  // Giro de simetría que lleva la cara del resultado a la que quedó arriba.
  const giro = new THREE.Quaternion().setFromRotationMatrix(marco(caras[arriba]!).multiply(marco(caras[cara]!).transpose()));
  // Y giro de toda la escena sobre la vertical, para que el número acabe derecho.
  const dir = caras[cara]!.arriba.clone().applyQuaternion(giro).applyQuaternion(qFin);
  const guinada = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(dir.x, dir.z) * -1 + Math.PI);
  const pose = (i: number, p: THREE.Vector3, q: THREE.Quaternion) => {
    cuadro(i, p, q);
    p.sub(new THREE.Vector3(pFin.x, 0, pFin.z)).applyQuaternion(guinada);
    q.premultiply(guinada).multiply(giro);
  };

  const foco = new THREE.Vector3();
  const p0 = new THREE.Vector3();
  const q0 = new THREE.Quaternion();
  pose(0, p0, q0);
  foco.set(p0.x, 0, p0.z);

  function camaraEn(cerca: number) {
    // cerca: 0 = vista de la mesa, 1 = sobre el dado parado.
    const lejos = camara.aspect < 1 ? 1.5 : 1.22;
    const h = (8.6 - 3.1 * cerca) * lejos;
    const z = (4.4 - 2.9 * cerca) * lejos;
    camara.position.set(foco.x, h, foco.z + z);
    camara.lookAt(foco.x, 0.45, foco.z + 0.02);
    calida.position.set(foco.x + 4.2, 7, foco.z - 3.1);
    calida.target.position.copy(foco);
    fria.position.set(foco.x - 5, 5, foco.z + 5);
    fria.target.position.copy(foco);
  }

  function ajustar() {
    const w = lz.clientWidth || 300;
    const h = lz.clientHeight || 300;
    renderer.setSize(w, h, false);
    camara.aspect = w / h;
    camara.updateProjectionMatrix();
  }
  ajustar();
  const obs = new ResizeObserver(ajustar);
  obs.observe(lz);

  let vivo = true;
  let raf = 0;
  let fase: "mano" | "rueda" | "quieto" = "mano";
  let t0 = performance.now();
  let previo = t0;
  let desde = 0;
  let siguiente = 0;
  let alFin = () => {};
  const p = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const p2 = new THREE.Vector3();
  const q2 = new THREE.Quaternion();
  const blanco = new THREE.Color(1, 1, 1);
  const tinte = new THREE.Color(o.tinte);
  const eje = new THREE.Vector3(0.25, 1, 0.1).normalize();
  const LEVANTAR = 170;

  const fotograma = (ahora: number) => {
    if (!vivo) return;
    raf = requestAnimationFrame(fotograma);
    // La cámara sigue al dado igual de rápido a 30, 60 o 120 imágenes por segundo.
    const sigue = 1 - Math.exp((-10 * Math.max(0, ahora - previo)) / 1000);
    previo = ahora;
    if (fase === "mano") {
      const t = (ahora - t0) / 1000;
      dado.position.set(p0.x, 1.75 + Math.sin(t * 1.6) * 0.09, p0.z);
      dado.quaternion.copy(q0).premultiply(q2.setFromAxisAngle(eje, t * 0.75));
      camaraEn(0.35);
    } else if (fase === "rueda") {
      const ms = ahora - desde;
      if (ms < LEVANTAR) {
        const u = ms / LEVANTAR;
        dado.position.lerp(p0, u * 0.6);
        dado.quaternion.slerp(q0, u * 0.6);
        camaraEn(0.35 * (1 - u));
      } else {
        const f = (ms - LEVANTAR) / 1000 / tr.dt;
        const i = Math.floor(f);
        while (siguiente < tr.golpes.length && tr.golpes[siguiente]!.paso <= f) {
          const g = tr.golpes[siguiente++]!;
          if (o.sonido) golpe(g.fuerza);
        }
        pose(i, p, q);
        pose(i + 1, p2, q2);
        dado.position.copy(p.lerp(p2, f - i));
        dado.quaternion.copy(q.slerp(q2, f - i));
        foco.lerp(p2.set(dado.position.x, 0, dado.position.z), sigue);
        const resto = tr.n - f;
        camaraEn(Math.max(0, 1 - resto / 70) ** 2);
        if (f >= tr.n - 1) {
          fase = "quieto";
          t0 = ahora;
          alFin();
        }
      }
    } else {
      const t = Math.min(1, (ahora - t0) / 500);
      foco.lerp(p2.set(0, 0, 0), sigue);
      camaraEn(1);
      // La cara que manda se tiñe del color del resultado y su número se enciende.
      const e = 1 - (1 - t) ** 3;
      materiales[cara]!.color.copy(blanco).lerp(tinte, e);
      materiales[cara]!.emissiveIntensity = e * (1.5 + 0.25 * Math.sin((ahora - t0) / 380));
    }
    renderer.render(escena, camara);
  };
  raf = requestAnimationFrame(fotograma);

  return {
    lanzar: () =>
      new Promise((fin) => {
        if (fase !== "mano") return fin();
        fase = "rueda";
        desde = performance.now();
        alFin = fin;
      }),
    destruir() {
      vivo = false;
      cancelAnimationFrame(raf);
      obs.disconnect();
      geo.dispose();
      mesa.geometry.dispose();
      matMesa.dispose();
      texMesa.dispose();
      canto.dispose();
      for (const m of materiales) {
        m.map?.dispose();
        m.emissiveMap?.dispose();
        m.dispose();
      }
      entorno.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
