// Física del lanzamiento: se simula entero antes de mostrarlo (cannon-es) y se
// guarda la trayectoria. Como un icosaedro es simétrico, después se gira el
// dibujo del dado para que la cara que queda arriba sea la que dijo el servidor.
import { Body, ContactMaterial, ConvexPolyhedron, Material, Plane, Quaternion, Vec3, World } from "cannon-es";

export interface Trayectoria {
  /** x, y, z, qx, qy, qz, qw por paso. */
  pasos: Float32Array;
  n: number;
  dt: number;
  /** Golpes contra la mesa: paso y fuerza (0-1). */
  golpes: { paso: number; fuerza: number }[];
}

const DT = 1 / 120;

export function simular(vertices: number[][], caras: number[][], normales: number[][]): Trayectoria {
  let ultima: Trayectoria | null = null;
  for (let intento = 0; intento < 6; intento++) {
    const mundo = new World({ gravity: new Vec3(0, -38, 0), allowSleep: false });
    const mDado = new Material();
    const mMesa = new Material();
    mundo.addContactMaterial(new ContactMaterial(mDado, mMesa, { friction: 0.32, restitution: 0.42 }));
    const mesa = new Body({ mass: 0, shape: new Plane(), material: mMesa });
    mesa.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    mundo.addBody(mesa);
    const dado = new Body({
      mass: 1,
      material: mDado,
      shape: new ConvexPolyhedron({ vertices: vertices.map((v) => new Vec3(v[0], v[1], v[2])), faces: caras }),
      angularDamping: 0.12,
      linearDamping: 0.08,
    });
    const az = Math.random() * Math.PI * 2;
    dado.position.set(0, 3.1, 0);
    dado.velocity.set(Math.cos(az) * 7.5, 3, Math.sin(az) * 7.5);
    const w = 15 + Math.random() * 7;
    // Gira hacia delante, con algo de efecto.
    dado.angularVelocity.set(Math.sin(az) * w + (Math.random() - 0.5) * 7, (Math.random() - 0.5) * 12, -Math.cos(az) * w + (Math.random() - 0.5) * 7);
    dado.quaternion.copy(new Quaternion(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize());
    mundo.addBody(dado);

    const golpes: Trayectoria["golpes"] = [];
    let paso = 0;
    dado.addEventListener("collide", (e: { contact: { getImpactVelocityAlongNormal(): number } }) => {
      const v = Math.abs(e.contact.getImpactVelocityAlongNormal());
      const previo = golpes.at(-1);
      if (v > 0.7 && (!previo || paso - previo.paso > 5)) golpes.push({ paso, fuerza: Math.min(1, v / 13) });
    });

    const datos: number[] = [];
    let quieto = 0;
    while (paso < 480 && quieto < 14) {
      const { position: p, quaternion: q } = dado;
      datos.push(p.x, p.y, p.z, q.x, q.y, q.z, q.w);
      mundo.step(DT);
      paso++;
      // Al final se amortigua más para que no se eternice.
      if (paso > 170) dado.angularDamping = 0.5;
      quieto = dado.velocity.length() < 0.12 && dado.angularVelocity.length() < 0.16 ? quieto + 1 : 0;
    }
    ultima = { pasos: Float32Array.from(datos), n: datos.length / 7, dt: DT, golpes };
    // ¿Ha quedado plano? La normal de la cara superior debe apuntar hacia arriba.
    const arriba = Math.max(...normales.map((n) => dado.quaternion.vmult(new Vec3(n[0], n[1], n[2])).y));
    if (arriba > 0.997 && quieto >= 14) break;
  }
  return ultima!;
}
