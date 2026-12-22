import { esCar, NOMBRE_CAR, type Car } from "./datos/base.js";
import { conjuro, EFECTOS, type Conjuro, type Mecanica as MecConjuro } from "./datos/conjuros.js";
import { ataqueConjuros, carConjuros, cdConjuros, ErrorReglas, espacios, gratis, modDe, nivelesPara, sabeLlevar, tieneEfecto, tieneRasgo, usosQuedan, type Enemigo, type Ficha5e } from "./ficha.js";
import { Resolutor } from "./resolutor.js";
import { multiplicar } from "./tiradas.js";

// Lanzar conjuros: gastar espacios, atacar, pedir salvaciones, curar y mantener efectos.

/** Conjuros sin combate que se resisten: con qué característica. */
const SALVACION_SOCIAL: Record<string, Car> = {
  hechizar_persona: "sab",
  amistad_animales: "sab",
  sugestion: "sab",
  zona_verdad: "car",
  calmar_emociones: "car",
  detectar_pensamientos: "sab",
};
/** Conjuros que se descargan con el siguiente golpe que acierte. */
export const CASTIGOS = ["castigo_divino", "castigo_abrasador", "golpe_apresador"] as const;
export const esCastigo = (id: string | null | undefined): boolean => (CASTIGOS as readonly string[]).includes(id ?? "");
/** A cuántos enemigos alcanza un conjuro de área, sin tablero. */
const MAX_AREA = 4;

/** Dados de daño de un conjuro: los trucos crecen con el personaje y los demás con el espacio. */
export const danoConjuro = (f: Ficha5e, c: Conjuro, nivel: number, dano: string, porNivel?: string): string =>
  c.nivel === 0 ? (f.nivel >= 5 ? multiplicar(dano, 2) : dano) : porNivel && nivel > c.nivel ? `${dano}+${multiplicar(porNivel, nivel - c.nivel)}` : dano;
/** Cuántas tiradas de ataque hace un conjuro. */
export const rayosDe = (f: Ficha5e, c: Conjuro, nivel: number): number =>
  c.mec?.t !== "ataque" ? 1 : c.id === "descarga_sobrenatural" ? (f.nivel >= 5 ? 2 : 1) : (c.mec.rayos ?? 1) + (c.mec.rayosPorNivel ?? 0) * Math.max(0, nivel - c.nivel);

export interface Lanzamiento {
  id: string;
  /** Nivel del espacio; 0 sin gastar espacio; null, el más bajo posible. */
  nivel: number | null;
  /** Id del enemigo, característica (Mejorar característica) o nombre de alguien. */
  objetivo: string | null;
  potenciar?: boolean;
  intensificar?: boolean;
}

export class Conjurador extends Resolutor {
  /** Nivel de espacio que se usará, o un error que el jugador entienda. */
  nivelValido(id: string, pedido: number | null): number {
    const c = conjuro(id);
    if (!c) throw new ErrorReglas("Ese conjuro no existe.");
    const posibles = nivelesPara(this.f, id);
    if (!posibles.length) throw new ErrorReglas(`No puedes lanzar ${c.nombre} ahora: no lo tienes preparado o no te quedan espacios.`);
    const n = pedido === null || !posibles.includes(pedido) ? posibles[0]! : pedido;
    if (tieneEfecto(this.f, "furia")) throw new ErrorReglas("En furia no puedes lanzar conjuros.");
    if (this.f.forma) throw new ErrorReglas("En forma salvaje no puedes lanzar conjuros.");
    if (!sabeLlevar(this.f)) throw new ErrorReglas("Con una armadura que no dominas no puedes lanzar conjuros.");
    return n;
  }

  /** Una marca o un maleficio pasa gratis a otro enemigo cuando cae el primero. */
  protected mueveMarca(id: string): boolean {
    const e = tieneEfecto(this.f, id === "marca_cazador" ? "marca" : "maleficio");
    return (id === "marca_cazador" || id === "maleficio") && !!e && !this.vivos().some((x) => x.id === e.objetivo) && this.vivos().length > 0;
  }

  /** Paga el conjuro y devuelve el nivel con el que sale. */
  protected pagar(c: Conjuro, nivel: number): number {
    if (nivel > 0) {
      this.f.espaciosGastados[nivel - 1]! += 1;
      return nivel;
    }
    const g = gratis(this.f, c.id);
    const ritual = c.ritual && !this.f.combate;
    if (c.nivel > 0 && !ritual && g?.clave && g.quedan > 0) this.gastar(g.clave);
    // Los conjuros de pacto salen siempre al nivel del espacio; los gratuitos, al suyo.
    return c.nivel;
  }

  lanzar(l: Lanzamiento): void {
    const c = conjuro(l.id);
    if (!c) throw new ErrorReglas("Ese conjuro no existe.");
    if (c.tiempo === "reaccion") throw new ErrorReglas(`${c.nombre} se lanza como reacción: actívalo en «Reacciones» durante el combate.`);
    if (this.f.combate && c.tiempo === "largo") throw new ErrorReglas(`${c.nombre} tarda demasiado para lanzarlo en combate.`);
    const pagado = this.nivelValido(l.id, l.nivel);
    const nivel = this.pagar(c, pagado);
    if (c.conc) this.soltarConcentracion();
    const oculto = tieneEfecto(this.f, "invisible");
    this.suceso(`Lanzas ${c.nombre}${pagado > c.nivel ? ` con un espacio de nivel ${pagado}` : ""}.`);
    this.hecho(`Lanzas ${c.nombre}: ${c.texto}`);
    if (c.mec) this.mecanicaConjuro(c, c.mec, nivel, l);
    else this.utilidad(c, l);
    if (c.conc && !this.concentracion()) this.ponerEfecto({ id: c.id, nombre: c.nombre, dura: this.f.combate ? "combate" : "larga", conc: true, nivel, objetivo: l.objetivo });
    if (oculto && c.id !== "invisibilidad") this.quitarEfecto("invisible");
    this.quitarEfecto("escondido");
  }

  private utilidad(c: Conjuro, l: Lanzamiento): void {
    const car = SALVACION_SOCIAL[c.id];
    if (c.id === "restablecimiento_menor") {
      const mala = this.f.condiciones.find((x) => ["cegado", "ensordecido", "envenenado", "paralizado"].includes(x));
      if (mala) {
        this.quitarCondicion(mala);
        this.suceso(`Dejas de estar ${mala}.`, "bueno");
      }
    }
    if (!car) return;
    const cd = cdConjuros(this.f);
    const tira = this.rng.dado(20) + 1;
    const quien = l.objetivo || "La víctima";
    this.suceso(`${quien} · salvación de ${NOMBRE_CAR[car]}: ${tira} contra CD ${cd}, ${tira >= cd ? "la supera" : "falla"}.`, tira >= cd ? "malo" : "bueno");
    this.hecho(tira >= cd ? `${quien} se resiste al conjuro: no le afecta.` : `${quien} cae bajo el efecto del conjuro.`);
  }

  protected blanco(id: string | null): Enemigo | undefined {
    const v = this.vivos();
    return v.find((e) => e.id === id) ?? v[0];
  }

  private mecanicaConjuro(c: Conjuro, m: MecConjuro, nivel: number, l: Lanzamiento): void {
    const extra = nivel - c.nivel;
    const car = modDe(this.f, carConjuros(this.f));
    const truco = c.nivel === 0;
    const crecer = (dano: string, porNivel?: string) => danoConjuro(this.f, c, nivel, dano, porNivel);
    let repetir = 0;
    if (l.potenciar && ["ataque", "salvacion", "dardos"].includes(m.t) && usosQuedan(this.f, "puntos_hechiceria") >= 1) {
      this.gastar("puntos_hechiceria");
      repetir = Math.max(1, car);
    }

    if (m.t === "cura") {
      const propio = !l.objetivo || l.objetivo === "yo";
      const dados = extra > 0 && m.porNivel !== "0" ? `${m.dados}+${multiplicar(m.porNivel, extra)}` : m.dados;
      const mas = c.id === "buenas_bayas" ? 0 : car;
      const vida = tieneRasgo(this.f, "discipulo_vida") ? 2 + nivel : 0;
      const n = this.dados(dados) + mas + vida;
      if (propio) this.curar(n, c.nombre);
      else {
        this.suceso(`${l.objetivo} recupera ${n} puntos de golpe.`, "bueno");
        this.hecho(`${l.objetivo} se recupera de sus heridas gracias al conjuro.`);
      }
      return;
    }
    if (m.t === "temporales") {
      const n = this.f.invocaciones.includes("vigor_infernal") && c.id === "falsa_vida" ? 12 : this.dados(m.dados) + extra * m.porNivel;
      this.temporales(n, c.nombre);
      return;
    }
    if (m.t === "efecto") {
      this.efectoConjuro(c, m, nivel, l);
      return;
    }

    if (!this.f.combate) {
      this.hecho("No hay un enemigo en combate: cuenta el efecto visible del conjuro sobre lo que apuntabas.");
      return;
    }
    if (m.t === "dardos") {
      const e = this.blanco(l.objetivo);
      if (!e) return;
      let total = 0;
      for (let i = 0; i < m.n + extra; i++) total += this.dados(m.dado, { repetirBajos: i === 0 ? repetir : 0 });
      this.suceso(`${c.nombre}: ${m.n + extra} impactos seguros, ${total} de daño a ${e.nombre}.`, "bueno");
      this.hecho(`Los proyectiles alcanzan a ${e.nombre} sin fallar.`);
      this.danar(e, total, m.tipo);
      return;
    }
    if (m.t === "ataque") {
      const n = rayosDe(this.f, c, nivel);
      const dano = c.id === "descarga_sobrenatural" ? m.dano : crecer(m.dano, m.porNivel);
      for (let i = 0; i < n; i++) {
        const e = this.blanco(l.objetivo);
        if (!e) break;
        this.rayo(c, m, e, dano, car, i === 0 ? repetir : 0);
      }
      return;
    }
    // Salvación.
    const cd = cdConjuros(this.f);
    let blancos = m.area ? [...this.vivos()].sort((a) => (a.id === l.objetivo ? -1 : 0)).slice(0, MAX_AREA) : [this.blanco(l.objetivo)].filter((e) => !!e);
    if (m.soloHumanoides) {
      blancos = blancos.filter((e) => this.perfil(e).tipo === "humanoide");
      if (!blancos.length) this.hecho("El conjuro solo afecta a personas y no hace nada.");
    }
    const dano = m.dano ? this.dados(crecer(m.dano, m.porNivel), { repetirBajos: repetir }) : 0;
    blancos.forEach((e, i) => {
      let desventaja = false;
      if (i === 0 && l.intensificar && usosQuedan(this.f, "puntos_hechiceria") >= 2) {
        this.gastar("puntos_hechiceria", 2);
        desventaja = true;
      }
      const supera = this.salvaEnemigo(e, m.car, cd, { desventaja });
      if (dano) {
        const n = supera ? (m.mitad || (truco && tieneRasgo(this.f, "truco_potente")) ? Math.floor(dano / 2) : 0) : dano;
        const real = n ? this.danar(e, n, m.tipo!) : 0;
        if (real) this.suceso(`${e.nombre} sufre ${real} de daño.`, "bueno");
        this.hecho(supera ? `${e.nombre} ${real ? "se lleva solo parte del golpe" : "lo esquiva"}.` : `${c.nombre} alcanza de lleno a ${e.nombre}.`);
      } else this.hecho(supera ? `${e.nombre} resiste ${c.nombre}.` : `${e.nombre} no resiste ${c.nombre}.`);
      if (supera || e.estado !== "vivo") return;
      if (m.condicion) this.condicionEnemigo(e, m.condicion, { ...(m.repite ? { cd, car: m.car } : {}), ...(c.conc ? { conc: true } : {}) });
      if (m.pierdeTurno) e.marcas.push("pierde_turno");
      if (m.marca) e.marcas.push(m.marca);
    });
  }

  private rayo(c: Conjuro, m: Extract<MecConjuro, { t: "ataque" }>, e: Enemigo, dano: string, car: number, repetir: number): void {
    const v = this.ventajasAtaque(e, !m.cuerpo);
    if (tieneEfecto(this.f, "hechiceria")) v.ventajas.push("hechicería innata");
    const t = this.d20({ tipo: "ataque", titulo: c.nombre, detalle: `contra ${e.nombre}`, partes: [{ nombre: NOMBRE_CAR[carConjuros(this.f)], valor: car }, { nombre: "Competencia", valor: ataqueConjuros(this.f) - car }], ...v, objetivo: this.perfil(e).ca, contra: "CA" });
    this.trasAtacar(e);
    if (t.grado === "fallo" || t.grado === "pifia") {
      this.anotar(t);
      const mitad = c.nivel === 0 && tieneRasgo(this.f, "truco_potente") ? Math.floor(this.dados(dano) / 2) : 0;
      this.hecho(mitad ? `${c.nombre} apenas roza a ${e.nombre}.` : `${c.nombre} falla y no alcanza a ${e.nombre}.`);
      if (mitad) this.danar(e, mitad, m.tipo);
      return;
    }
    const critico = t.grado === "critico" || this.criticoSeguro(e, !m.cuerpo);
    if (critico) t.grado = "critico";
    let total = this.dados(dano, { critico, repetirBajos: repetir }) + (c.id === "descarga_sobrenatural" && this.f.invocaciones.includes("descarga_agonizante") ? car : 0);
    const mal = tieneEfecto(this.f, "maleficio");
    if (mal && mal.objetivo === e.id) total += this.dados("1d6", { critico });
    const real = this.danoReal(e, total, m.tipo);
    t.dano = { total: real, tipo: m.tipo, dados: dano };
    this.anotar(t);
    this.hecho(`${c.nombre} ${critico ? "alcanza de lleno, con una precisión terrible, a" : "alcanza a"} ${e.nombre}.`);
    this.danar(e, total, m.tipo, { critico });
    if (m.siguienteConVentaja && e.estado === "vivo") e.marcas.push("senalado");
    if (m.condicion) this.condicionEnemigo(e, m.condicion, { breve: true });
    if (c.id === "toque_vampirico") this.curar(Math.floor(real / 2), c.nombre);
  }

  private efectoConjuro(c: Conjuro, m: Extract<MecConjuro, { t: "efecto" }>, nivel: number, l: Lanzamiento): void {
    const base = { id: m.efecto as string, nombre: c.nombre, dura: this.f.combate ? m.dura : ("larga" as const), conc: c.conc, nivel };
    switch (m.efecto) {
      case "marca":
      case "maleficio":
      case "luna":
      case "esfera": {
        const e = this.blanco(l.objetivo);
        if (!e) this.hecho("No hay ningún enemigo a la vista al que dirigirlo.");
        this.ponerEfecto({ ...base, objetivo: e?.id ?? null });
        break;
      }
      case "mejora":
        this.ponerEfecto({ ...base, objetivo: esCar(l.objetivo) ? l.objetivo : (["car", "sab", "des"] as Car[])[0]! });
        break;
      case "auxilio":
        this.quitarEfecto("auxilio");
        this.f.pgMax += 5;
        this.f.pg += 5;
        this.ponerEfecto(base);
        break;
      case "imagenes":
        this.ponerEfecto({ ...base, usos: 3 });
        break;
      case "heroismo":
        this.quitarCondicion("asustado");
        this.ponerEfecto(base);
        this.temporales(Math.max(1, modDe(this.f, carConjuros(this.f))), c.nombre);
        break;
      default:
        this.ponerEfecto(base);
    }
    this.suceso(EFECTOS[m.efecto], "bueno");
  }

  // Lo concreta el combate.
  protected ventajasAtaque(_e: Enemigo, _distancia: boolean): { ventajas: string[]; desventajas: string[] } {
    return { ventajas: [], desventajas: [] };
  }
  protected criticoSeguro(_e: Enemigo, _distancia: boolean): boolean {
    return false;
  }
  protected trasAtacar(_e: Enemigo): void {}

  /** Espacio más alto que queda, si hay. */
  protected mejorEspacio(): number {
    return Math.max(0, ...espacios(this.f).filter((e) => e.quedan > 0).map((e) => e.nivel));
  }
}
