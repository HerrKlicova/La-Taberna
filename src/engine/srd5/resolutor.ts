import type { Rng } from "../tipos.js";
import { condicion, esCondicion, NOMBRE_CAR, NOMBRE_DANO, nivelPorPx, PX_NIVEL, NIVEL_MAX, type Car, type Hab, type TipoDano } from "./datos/base.js";
import { clase } from "./datos/clases.js";
import { conjuro } from "./datos/conjuros.js";
import { claseArmadura, competencia, ErrorReglas, iniciativa, modDe, resistencias, tieneEfecto, tieneEspecial, tieneRasgo, usosQuedan, type Efecto, type Enemigo, type Ficha5e } from "./ficha.js";
import { monstruo, type Monstruo } from "./datos/monstruos.js";
import { fuentesPrueba, fuentesSalvacion, nombrePrueba, suma, tirarDados, ventajaDe, type Actitud, type Mecanica, type Parte, type Suceso, type Tirada } from "./tiradas.js";

// Base de todo lo que tira o cambia la ficha durante un turno: el d20, el daño,
// las curas, las condiciones y la experiencia. Trabaja sobre una copia de la ficha.

export type Letalidad = "baja" | "media" | "alta";

export interface ContextoReglas {
  /** Nombre del personaje. */
  nombre: string;
  letalidad: Letalidad;
  /** Gastar la inspiración heroica en la primera tirada fallida. */
  inspiracion?: boolean;
  /** Reacciones con coste que el jugador ha permitido este turno. */
  reacciones?: string[];
}

export class Resolutor {
  f: Ficha5e;
  mecanica: Mecanica[] = [];
  /** Lo ocurrido, en orden y sin números, para que el narrador lo cuente. */
  hechos: string[] = [];
  protected reaccionUsada = false;

  constructor(
    ficha: Ficha5e,
    public rng: Rng,
    public ctx: ContextoReglas,
    protected alAnotar: (m: Mecanica) => void = () => {},
  ) {
    this.f = structuredClone(ficha);
  }

  protected anotar(m: Mecanica): void {
    this.mecanica.push(m);
    this.alAnotar(m);
  }
  suceso(texto: string, tono: Suceso["tono"] = "neutro"): void {
    this.anotar({ clase: "suceso", tono, texto });
  }
  hecho(texto: string): void {
    this.hechos.push(texto);
  }

  // ---------- d20 ----------

  /** Tira el d20 del personaje. No anota: lo hace quien la llama, para añadir el daño. */
  protected d20(p: {
    tipo: Tirada["tipo"];
    titulo: string;
    detalle: string;
    partes: Parte[];
    ventajas?: string[];
    desventajas?: string[];
    objetivo: number | null;
    contra?: "CD" | "CA";
    critico?: number;
  }): Tirada {
    const a = p.ventajas ?? [];
    const d = p.desventajas ?? [];
    const v = ventajaDe(a, d);
    const partes = [...p.partes];
    const notas: string[] = [];
    if (v === 1) notas.push(`Ventaja: ${a.join(", ")}`);
    else if (v === -1) notas.push(`Desventaja: ${d.join(", ")}`);
    else if (a.length) notas.push(`Se anulan: ${a.join(", ")} y ${d.join(", ")}`);
    const uno = () => {
      const x = this.rng.dado(20);
      if (x === 1 && tieneEspecial(this.f, "suerte")) {
        notas.push("Suerte de mediano: repite un 1");
        return this.rng.dado(20);
      }
      return x;
    };
    const elegir = (x: number, y: number | null): [number, number | null] => (y === null ? [x, null] : v === 1 ? [Math.max(x, y), Math.min(x, y)] : [Math.min(x, y), Math.max(x, y)]);
    let [d20, descartado] = elegir(uno(), v === 0 ? null : uno());

    if ((p.tipo === "ataque" || p.tipo === "salvacion") && tieneEfecto(this.f, "bendecido")) partes.push({ nombre: "Bendecir (1d4)", valor: this.rng.dado(4) });
    if (p.tipo === "prueba" && tieneEfecto(this.f, "orientacion")) {
      partes.push({ nombre: "Orientación (1d4)", valor: this.rng.dado(4) });
      this.quitarEfecto("orientacion");
    }

    const grado = (): Tirada["grado"] => {
      if (p.tipo === "ataque" && d20 === 1) return "pifia";
      if (p.tipo === "ataque" && d20 >= (p.critico ?? 20)) return "critico";
      if (p.objetivo === null) return "exito";
      return d20 + suma(partes) >= p.objetivo ? "exito" : "fallo";
    };
    let g = grado();
    const mal = () => g === "fallo" || g === "pifia";
    if (mal() && this.ctx.inspiracion && this.f.inspiracion && p.objetivo !== null) {
      this.f.inspiracion = false;
      const antes = d20;
      [d20, descartado] = elegir(this.rng.dado(20), descartado);
      notas.push(`Inspiración heroica: repite el ${antes}`);
      g = grado();
    }
    if (mal() && p.tipo === "prueba" && tieneRasgo(this.f, "mente_tactica") && usosQuedan(this.f, "tomar_aliento") > 0) {
      const x = this.rng.dado(10);
      if (d20 + suma(partes) + x >= p.objetivo!) {
        partes.push({ nombre: "Mente táctica (1d10)", valor: x });
        this.gastar("tomar_aliento");
        g = grado();
      }
    }
    return { clase: "tirada", tipo: p.tipo, titulo: p.titulo, detalle: p.detalle, d20, descartado, ventaja: v, notas, partes, total: d20 + suma(partes), objetivo: p.objetivo, contra: p.contra ?? "CD", grado: g };
  }

  /** Prueba de habilidad o de característica contra una CD. */
  prueba(que: Hab | Car, cd: number, motivo: string, o: { actitud?: Actitud | null; persona?: string | null; ventajas?: string[]; desventajas?: string[] } = {}): Tirada {
    const s = fuentesPrueba(this.f, que, o.actitud);
    const t = this.d20({ tipo: "prueba", titulo: nombrePrueba(que), detalle: motivo, partes: s.partes, ventajas: [...s.ventajas, ...(o.ventajas ?? [])], desventajas: [...s.desventajas, ...(o.desventajas ?? [])], objetivo: cd });
    this.anotar(t);
    return t;
  }

  salvar(car: Car, cd: number, motivo: string, contra = ""): boolean {
    const s = fuentesSalvacion(this.f, car, contra);
    if (s.fallaSola) {
      this.suceso(`${this.ctx.nombre} no puede evitarlo: falla la salvación de ${NOMBRE_CAR[car]} (${motivo}).`, "malo");
      return false;
    }
    const t = this.d20({ tipo: "salvacion", titulo: `Salvación de ${NOMBRE_CAR[car]}`, detalle: motivo, partes: s.partes, ventajas: s.ventajas, desventajas: s.desventajas, objetivo: cd });
    this.anotar(t);
    return t.grado === "exito";
  }

  protected tirarIniciativa(sorprendido: boolean): number {
    const v: string[] = [];
    if (tieneRasgo(this.f, "atleta")) v.push("atleta excepcional");
    if (tieneEfecto(this.f, "invisible")) v.push("invisible");
    const total = iniciativa(this.f);
    const des = modDe(this.f, "des");
    const t = this.d20({ tipo: "iniciativa", titulo: "Iniciativa", detalle: "quién actúa antes", partes: [{ nombre: "Destreza", valor: des }, ...(total !== des ? [{ nombre: "Alerta", valor: total - des }] : [])], ventajas: v, desventajas: sorprendido ? ["te pillan por sorpresa"] : [], objetivo: null });
    this.anotar(t);
    return t.total;
  }

  // ---------- Recursos y efectos ----------

  gastar(id: string, n = 1): void {
    this.f.gastados[id] = (this.f.gastados[id] ?? 0) + n;
  }
  /** Gasta un uso o explica por qué no se puede. */
  gastarUso(id: string, nombre: string, n = 1): void {
    if (usosQuedan(this.f, id) < n) throw new ErrorReglas(`No te quedan usos de ${nombre}.`);
    this.gastar(id, n);
  }

  ponerEfecto(e: Partial<Efecto> & Pick<Efecto, "id" | "nombre" | "dura">): void {
    this.f.efectos = this.f.efectos.filter((x) => x.id !== e.id);
    this.f.efectos.push({ conc: false, objetivo: null, nivel: 1, usos: null, ...e });
  }
  quitarEfecto(id: string): void {
    const e = this.f.efectos.find((x) => x.id === id);
    if (!e) return;
    this.f.efectos = this.f.efectos.filter((x) => x !== e);
    if (id === "auxilio") {
      this.f.pgMax -= 5;
      this.f.pg = Math.min(this.f.pg, this.f.pgMax);
    }
  }
  concentracion(): Efecto | undefined {
    return this.f.efectos.find((e) => e.conc);
  }
  /** Deja de concentrarse: acaba el conjuro y lo que mantenía en los enemigos. */
  soltarConcentracion(motivo = ""): void {
    const c = this.concentracion();
    if (!c) return;
    this.quitarEfecto(c.id);
    for (const e of this.f.combate?.enemigos ?? []) {
      e.condiciones = e.condiciones.filter((x) => !x.conc);
      e.marcas = e.marcas.filter((m) => m !== "perdicion" && m !== "delatado");
    }
    if (motivo) {
      this.suceso(`${c.nombre} se apaga: ${motivo}.`, "malo");
      this.hecho(`Se rompe la concentración de ${this.ctx.nombre} y termina ${c.nombre}.`);
    }
  }

  ponerCondicion(id: string): boolean {
    if (!esCondicion(id) || this.f.condiciones.includes(id)) return false;
    this.f.condiciones.push(id);
    if (condicion(id)?.incapacita) {
      this.soltarConcentracion("no puede concentrarse");
      this.quitarEfecto("furia");
    }
    return true;
  }
  quitarCondicion(id: string): void {
    this.f.condiciones = this.f.condiciones.filter((c) => c !== id);
    this.f.efectos = this.f.efectos.filter((e) => !(e.id === `resistir:${id}`));
  }

  // ---------- Vida ----------

  curar(n: number, de: string): number {
    const antes = this.f.pg;
    this.f.pg = Math.min(this.f.pgMax, this.f.pg + n);
    const real = this.f.pg - antes;
    if (this.f.pg > 0 && this.f.muerte) {
      this.f.muerte = null;
      this.quitarCondicion("inconsciente");
    }
    this.suceso(`${de}: recupera ${real} ${real === 1 ? "punto" : "puntos"} de golpe (${this.f.pg}/${this.f.pgMax}).`, "bueno");
    return real;
  }
  temporales(n: number, de: string): void {
    if (n <= this.f.pgTemporales) return;
    this.f.pgTemporales = n;
    this.suceso(`${de}: ${n} puntos de golpe temporales.`, "bueno");
  }

  /** Daño al personaje: resistencias, puntos temporales, concentración y caída a 0. */
  herir(cantidad: number, tipo: TipoDano, de: string): number {
    if (this.f.muerto || cantidad <= 0) return 0;
    const resiste = resistencias(this.f).includes(tipo);
    const n = resiste ? Math.floor(cantidad / 2) : cantidad;
    const tapados = Math.min(this.f.pgTemporales, n);
    this.f.pgTemporales -= tapados;
    const resto = n - tapados;
    const antes = this.f.pg;
    this.f.pg = Math.max(0, antes - resto);
    const sobra = resto - antes;
    if (this.f.pg === 0 && antes > 0 && sobra < this.f.pgMax && tieneEspecial(this.f, "aguante") && usosQuedan(this.f, "aguante") > 0) {
      this.gastar("aguante");
      this.f.pg = 1;
    }
    this.suceso(`${de}: ${n} de daño ${NOMBRE_DANO[tipo]}${resiste ? " (resiste la mitad)" : ""}${tapados ? `, ${tapados} a los temporales` : ""}. ${this.f.pg}/${this.f.pgMax} puntos de golpe.`, "malo");
    if (this.f.pg === 1 && antes > 1 && resto >= antes) this.hecho(`${this.ctx.nombre} tenía que haber caído, pero aguanta de pie de puro orgullo.`);
    if (this.f.pg === 0) {
      if (antes > 0) this.caer(sobra >= this.f.pgMax);
      else if (this.f.muerte) this.f.muerte.fallos += 1;
    } else if (n > 0 && this.concentracion()) {
      const cd = Math.min(30, Math.max(10, Math.floor(n / 2)));
      if (!this.salvar("con", cd, `mantener ${this.concentracion()!.nombre}`, "concentracion")) this.soltarConcentracion("el golpe le ha roto la concentración");
    }
    return n;
  }

  /** A 0 puntos de golpe: según la letalidad acordada, sigue la historia, se juega la vida o muere. */
  private caer(fulminante: boolean): void {
    this.soltarConcentracion();
    this.quitarEfecto("furia");
    if (this.f.forma) this.f.forma = null;
    if (this.ctx.letalidad === "baja") {
      this.ponerCondicion("inconsciente");
      this.f.muerte = { exitos: 0, fallos: 0, estable: true };
      this.suceso(`${this.ctx.nombre} cae sin sentido.`, "malo");
      this.hecho(`${this.ctx.nombre} cae sin sentido y pierde la pelea, pero no muere: cuenta qué hacen con el personaje y dónde y cómo despierta más tarde, con 1 punto de golpe.`);
      return;
    }
    if (fulminante) {
      this.morir("el golpe es demasiado brutal");
      return;
    }
    this.ponerCondicion("inconsciente");
    this.f.muerte = { exitos: 0, fallos: 0, estable: false };
    this.suceso(`${this.ctx.nombre} cae a 0 puntos de golpe.`, "malo");
    this.hecho(`${this.ctx.nombre} se desploma malherido y se debate entre la vida y la muerte. Todavía no se sabe si vive: termina ahí, en suspenso.`);
  }

  protected morir(motivo: string): void {
    this.f.muerto = true;
    this.f.muerte = null;
    this.f.combate = null;
    this.f.efectos = [];
    this.suceso(`${this.ctx.nombre} ha muerto.`, "malo");
    this.hecho(`${this.ctx.nombre} muere: ${motivo}. Narra su final con dignidad, sin dejar una salida.`);
  }

  // ---------- Experiencia ----------

  ganarPx(n: number, de: string): void {
    if (n <= 0) return;
    const antes = nivelPorPx(this.f.px);
    this.f.px += n;
    this.suceso(`+${n} PX (${de}).`, "bueno");
    if (nivelPorPx(this.f.px) > antes && nivelPorPx(this.f.px) > this.f.nivel) this.suceso(`¡Ya puedes subir a nivel ${this.f.nivel + 1}!`, "bueno");
  }
  /** Experiencia proporcional a lo que falta entre su nivel y el siguiente. */
  pxPorParte(parte: number): number {
    const n = Math.min(this.f.nivel, NIVEL_MAX - 1);
    return Math.max(5, Math.round(((PX_NIVEL[n + 1]! - PX_NIVEL[n]!) * parte) / 5) * 5);
  }

  // ---------- Enemigos ----------

  vivos(): Enemigo[] {
    return this.f.combate?.enemigos.filter((e) => e.estado === "vivo") ?? [];
  }
  perfil(e: Enemigo): Monstruo {
    return monstruo(e.perfil) ?? monstruo("maton")!;
  }

  /** Salvación de un enemigo. No es una tirada del jugador: sale como suceso. */
  protected salvaEnemigo(e: Enemigo, car: Car, cd: number, o: { desventaja?: boolean } = {}): boolean {
    const m = this.perfil(e);
    const conds = e.condiciones.map((c) => condicion(c.id));
    if ((car === "fue" || car === "des") && conds.some((c) => c?.fallaFueDes)) return false;
    const des = o.desventaja || (car === "des" && conds.some((c) => c?.desventajaDes));
    const bono = Math.floor((m.car[car] - 10) / 2) + (m.salvaciones.includes(car) ? 2 + Math.floor(Math.max(0, m.vd - 1) / 4) : 0);
    const uno = this.rng.dado(20);
    const tira = des ? Math.min(uno, this.rng.dado(20)) : uno;
    const total = tira + bono - (e.marcas.includes("perdicion") ? this.rng.dado(4) : 0);
    this.suceso(`${e.nombre} · salvación de ${NOMBRE_CAR[car]}: ${total} contra CD ${cd}, ${total >= cd ? "la supera" : "falla"}.`, total >= cd ? "malo" : "bueno");
    return total >= cd;
  }

  /** Lo que sufriría un enemigo, contando sus resistencias. */
  protected danoReal(e: Enemigo, cantidad: number, tipo: TipoDano): number {
    const m = this.perfil(e);
    if (m.inmune.includes(tipo)) return 0;
    const n = m.resiste.includes(tipo) ? Math.floor(cantidad / 2) : cantidad;
    return m.vulnerable.includes(tipo) ? n * 2 : n;
  }

  /** Daño a un enemigo, con sus resistencias. Devuelve lo que ha sufrido de verdad. */
  protected danar(e: Enemigo, cantidad: number, tipo: TipoDano, o: { critico?: boolean; perdonar?: boolean } = {}): number {
    const m = this.perfil(e);
    const n = this.danoReal(e, cantidad, tipo);
    if (n === 0) return 0;
    e.pg -= n;
    if (tipo === "fuego" || tipo === "acido") e.marcas.push("quemado");
    e.condiciones = e.condiciones.filter((c) => c.id !== "inconsciente" || e.pg <= 0);
    if (e.pg > 0) return n;
    if (m.rasgos.includes("fortaleza_muerto") && tipo !== "radiante" && !o.critico && this.salvaEnemigo(e, "con", 5 + n)) {
      e.pg = 1;
      this.hecho(`${e.nombre} debería haber caído, pero se levanta otra vez.`);
      return n;
    }
    e.pg = 0;
    if (o.perdonar) {
      e.estado = "rendido";
      this.suceso(`${e.nombre} queda sin sentido.`, "bueno");
      this.hecho(`${e.nombre} cae inconsciente, vivo.`);
    } else {
      e.estado = "muerto";
      this.suceso(`${e.nombre} cae.`, "bueno");
      this.hecho(`${e.nombre} cae derrotado y muere.`);
    }
    if (tieneRasgo(this.f, "bendicion_oscura")) this.temporales(Math.max(1, modDe(this.f, "car") + this.f.nivel), "Bendición del Oscuro");
    return n;
  }

  protected condicionEnemigo(e: Enemigo, id: string, extra: Partial<Enemigo["condiciones"][number]> = {}): boolean {
    if (e.estado !== "vivo" || !esCondicion(id)) return false;
    if (this.perfil(e).inmuneCondiciones.includes(id)) {
      this.suceso(`A ${e.nombre} no le afecta.`, "neutro");
      return false;
    }
    e.condiciones = [...e.condiciones.filter((c) => c.id !== id), { id, ...extra }];
    this.suceso(`${e.nombre}: ${condicion(id)!.nombre.toLowerCase()}.`, "bueno");
    this.hecho(`${e.nombre} queda ${condicion(id)!.nombre.toLowerCase()}.`);
    return true;
  }

  /** Cierra el combate y limpia lo que solo duraba en él. */
  cerrarCombate(como: "victoria" | "huida" | "derrota" | "acuerdo"): void {
    const c = this.f.combate;
    if (!c) return;
    const vencidos = c.enemigos.filter((e) => e.estado !== "vivo" || como === "acuerdo");
    if (como !== "derrota") {
      const px = vencidos.reduce((s, e) => s + this.perfil(e).px, 0);
      if (px) this.ganarPx(px, como === "huida" ? "enemigos vencidos" : "combate superado");
    }
    this.soltarSiEsDeCombate();
    this.f.efectos = this.f.efectos.filter((e) => e.dura === "larga");
    this.f.condiciones = this.f.condiciones.filter((x) => x === "petrificado" || (x === "inconsciente" && this.f.muerte));
    this.f.forma = this.f.forma && !this.f.muerte ? this.f.forma : null;
    this.f.combate = null;
    if (como === "victoria") this.hecho("El combate ha terminado: no quedan enemigos en pie.");
    if (como === "huida") this.hecho(`${this.ctx.nombre} consigue escapar del combate.`);
  }
  private soltarSiEsDeCombate(): void {
    if (this.concentracion()?.dura === "combate") this.soltarConcentracion();
  }

  protected exigirConsciente(): void {
    if (this.f.muerto) throw new ErrorReglas("La historia de este personaje ha terminado.");
  }

  // ---------- Muerte ----------

  /** Tira salvaciones contra la muerte hasta que se decide. */
  jugarseLaVida(): void {
    const m = this.f.muerte;
    if (!m || m.estable) return;
    const n = this.ctx.nombre;
    for (let i = 0; i < 12 && this.f.muerte && !this.f.muerto; i++) {
      const t = this.d20({ tipo: "muerte", titulo: "Salvación contra la muerte", detalle: `llevas ${m.exitos} de 3 aciertos y ${m.fallos} de 3 fallos`, partes: [], objetivo: 10 });
      if (t.d20 === 20) t.grado = "critico";
      if (t.d20 === 1) t.grado = "pifia";
      this.anotar(t);
      if (t.d20 === 20) {
        this.curar(1, "Un 20 natural");
        this.hecho(`${n} abre los ojos de golpe y vuelve en sí con 1 punto de golpe${this.f.combate ? ", en mitad del combate" : ""}.`);
        return;
      }
      if (t.grado === "exito") m.exitos += 1;
      else m.fallos += t.d20 === 1 ? 2 : 1;
      // Con letalidad alta, los enemigos rematan a quien está en el suelo.
      if (this.ctx.letalidad === "alta" && m.exitos < 3 && m.fallos < 3 && this.vivos().length && this.rng.dado(6) >= 5) {
        m.fallos += 2;
        this.suceso(`${this.vivos()[0]!.nombre} golpea a ${n} en el suelo: dos fallos.`, "malo");
      }
      if (m.fallos >= 3) {
        this.morir("las heridas pueden más");
        return;
      }
      if (m.exitos >= 3) {
        this.suceso(`${n} se estabiliza.`, "bueno");
        this.despertarDerrotado();
        this.hecho(`${n} sobrevive por poco. Pasan horas: cuenta qué hicieron los enemigos mientras tanto y dónde y cómo despierta, con 1 punto de golpe.`);
        return;
      }
    }
  }

  /** Tras caer sin morir, el combate está perdido y despierta con 1 punto de golpe. */
  despertarDerrotado(): void {
    this.cerrarCombate("derrota");
    this.f.muerte = null;
    this.f.condiciones = this.f.condiciones.filter((c) => c !== "inconsciente");
    this.f.pg = Math.max(1, this.f.pg);
  }

  // ---------- Utilidades ----------

  get ca(): number {
    return claseArmadura(this.f).total;
  }
  protected dados(expr: string, o: Parameters<typeof tirarDados>[2] = {}): number {
    return tirarDados(expr, this.rng, o).total;
  }
  rodar(expr: string): number {
    return this.dados(expr);
  }
  protected get pb(): number {
    return competencia(this.f);
  }
  protected nombreConjuro(id: string): string {
    return conjuro(id)?.nombre ?? id;
  }
  protected get dadoGolpe(): number {
    return clase(this.f.clase).dado;
  }
}
