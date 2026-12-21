// Dado de 20 caras en three.js. El resultado lo decide el servidor: aquí solo
// se anima el dado y se deja la cara correcta mirando a la cámara.
import * as THREE from "three";

const COLOR_CARA = "#2a1f17";
const COLOR_NUMERO = "#f1d6a6";
const COLOR_BORDE = 0xd19a4b;

function texturaNumero(n: number): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = COLOR_CARA;
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = n === 20 ? "#ffd27a" : n === 1 ? "#ff8a73" : COLOR_NUMERO;
  g.font = "bold 96px Georgia, serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  // Centroide del triángulo con el vértice superior arriba: (0.5, 2/3 de alto en canvas).
  g.fillText(String(n), 128, 256 * (2 / 3) - 4);
  if (n === 6 || n === 9) g.fillRect(128 - 22, 256 * (2 / 3) + 34, 44, 6);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export interface DadoD20 {
  /** Lanza el dado y lo deja en el número indicado. Resuelve al terminar. */
  tirar(resultado: number): Promise<void>;
  destruir(): void;
}

export function crearDado(lienzo: HTMLCanvasElement): DadoD20 {
  const renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const escena = new THREE.Scene();
  const camara = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  camara.position.set(0, 0, 5.2);

  escena.add(new THREE.AmbientLight(0xffffff, 0.9));
  const luz = new THREE.DirectionalLight(0xffe2b0, 2.2);
  luz.position.set(2, 3, 4);
  escena.add(luz);

  // Geometría sin índices: 20 triángulos de 3 vértices.
  const geo = new THREE.IcosahedronGeometry(1, 0).toNonIndexed();
  const pos = geo.getAttribute("position");
  const uvs: number[] = [];
  const normales: THREE.Vector3[] = [];
  const vertices: THREE.Vector3[] = [];
  const centros: THREE.Vector3[] = [];
  const materiales: THREE.Material[] = [];
  for (let i = 0; i < 20; i++) {
    const a = new THREE.Vector3().fromBufferAttribute(pos, i * 3);
    const b = new THREE.Vector3().fromBufferAttribute(pos, i * 3 + 1);
    const c = new THREE.Vector3().fromBufferAttribute(pos, i * 3 + 2);
    // a y b abajo, c es el vértice superior del número.
    uvs.push(0, 0, 1, 0, 0.5, 1);
    const centro = a.clone().add(b).add(c).divideScalar(3);
    centros.push(centro);
    normales.push(centro.clone().normalize());
    vertices.push(c);
    geo.addGroup(i * 3, 3, i);
    materiales.push(new THREE.MeshStandardMaterial({ map: texturaNumero(i + 1), roughness: 0.45, metalness: 0.15, flatShading: true }));
  }
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  const dado = new THREE.Mesh(geo, materiales);
  const bordes = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: COLOR_BORDE }));
  dado.add(bordes);
  escena.add(dado);

  /** Orientación que deja la cara n mirando a la cámara y con el número derecho. */
  function orientacion(n: number): THREE.Quaternion {
    const i = n - 1;
    const q1 = new THREE.Quaternion().setFromUnitVectors(normales[i]!, new THREE.Vector3(0, 0, 1));
    const arriba = vertices[i]!.clone().sub(centros[i]!).applyQuaternion(q1);
    const angulo = Math.atan2(arriba.x, arriba.y);
    const q2 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), angulo);
    return q2.multiply(q1);
  }

  function ajustar() {
    const w = lienzo.clientWidth || 200;
    const h = lienzo.clientHeight || 200;
    renderer.setSize(w, h, false);
    camara.aspect = w / h;
    camara.updateProjectionMatrix();
  }
  ajustar();

  let marco = 0;
  let vivo = true;
  dado.quaternion.copy(orientacion(20));
  renderer.render(escena, camara);

  return {
    tirar(resultado) {
      ajustar();
      const final = orientacion(Math.max(1, Math.min(20, resultado)));
      const eje = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
      const vueltas = 5 + Math.random() * 3;
      const duracion = 1700;
      const asentar = 550;
      const inicio = performance.now();
      return new Promise((fin) => {
        const paso = (ahora: number) => {
          if (!vivo) return fin();
          const t = Math.min(1, (ahora - inicio) / duracion);
          // Giro que se frena (ease-out) alrededor de un eje al azar, y al final se asienta en la cara.
          const frenado = 1 - Math.pow(1 - t, 3);
          const giro = new THREE.Quaternion().setFromAxisAngle(eje, (1 - frenado) * vueltas * Math.PI * 2);
          const q = giro.multiply(final.clone());
          const restante = duracion - (ahora - inicio);
          if (restante < asentar) q.slerp(final, 1 - Math.max(0, restante) / asentar);
          dado.quaternion.copy(q);
          // Pequeño bote.
          dado.position.y = Math.abs(Math.sin(t * Math.PI * 3)) * (1 - t) * 0.5;
          const s = 1 + 0.06 * Math.sin(Math.min(1, t * 1.3) * Math.PI);
          dado.scale.setScalar(s);
          renderer.render(escena, camara);
          if (t < 1) marco = requestAnimationFrame(paso);
          else {
            dado.quaternion.copy(final);
            dado.position.y = 0;
            dado.scale.setScalar(1);
            renderer.render(escena, camara);
            fin();
          }
        };
        marco = requestAnimationFrame(paso);
      });
    },
    destruir() {
      vivo = false;
      cancelAnimationFrame(marco);
      geo.dispose();
      for (const m of materiales) {
        (m as THREE.MeshStandardMaterial).map?.dispose();
        m.dispose();
      }
      renderer.dispose();
    },
  };
}
