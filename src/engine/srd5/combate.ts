import { condicion, esHab, NOMBRE_CAR, NOMBRE_DANO, type Car, type TipoDano } from "./datos/base.js";
import { conjuro } from "./datos/conjuros.js";
import { arma, CONSUMIBLES } from "./datos/equipo.js";
import type { AtaqueMonstruo } from "./datos/monstruos.js";
import { monstruo, perfilDe } from "./datos/monstruos.js";
import { especie } from "./datos/origenes.js";
import {
  ataques,
  cdConjuros,
  competencia,
  dadoMarcial,
  ErrorReglas,
  escudoPuesto,
  espacios,
  golpesPorAtaque,
  modDe,
  nivelesPara,
  sabeLlevar,
  tieneEfecto,
  tieneEspecial,
  tieneRasgo,
  usosQuedan,
  type Ataque,
  type Enemigo,
  type Ficha5e,
} from "./ficha.js";
import { Conjurador, esCastigo } from "./conjurar.js";
import { media, tirarDados, ventajaDe, type Parte } from "./tiradas.js";

// Combate sin tablero. Cada turno de la web es el turno del personaje y, detrás,
// el de todos los enemigos por orden de iniciativa hasta que le vuelve a tocar.

export type TipoAccion =
  | "ataque"
  | "conjuro"
  | "prueba"
  | "esquivar"
  | "esconderse"
  | "huir"
  | "pocion"
  | "aliento"
  | "chispa_danar"
  | "chispa_curar"
  | "expulsar"
  | "preservar_vida"
  | "ayuda_tierra"
  | "nada";
export type TipoAdicional =
  | "conjuro"
  | "segunda_arma"
  | "golpe_marcial"
  | "rafaga"
  | "defensa_paciente"
  | "furia"
  | "tomar_aliento"
  | "imponer_manos"
  | "hechiceria"
  | "forma_salvaje"
  | "esconderse"
  | "punteria"
  | "pocion"
  | "subidon";

export interface Accion<T extends string> {
  tipo: T;
  /** Id del arma, del conjuro, de la habilidad, de la bestia… */
  ref?: string | null;
  objetivo?: string | null;
  nivel?: number | null;
  /** CD, si es una prueba. */
  cd?: number;
}
export interface Maniobra {
  accion: Accion<TipoAccion> | null;
  adicional: Accion<TipoAdicional> | null;
  /** temerario, oleada, potenciar, intensificar, golpe_aturdidor, golpe_astuto, arma_sagrada, gigante, perdonar. */
  libres: string[];
}

/** Bestias en las que se puede convertir un druida de estos niveles. */
export const FORMAS = ["lobo", "arana_lobo", "jabali", "alce", "tejon_gigante", "rata_gigante", "mastin", "oso_negro"];
export const formasDisponibles = (nivel: number): string[] => FORMAS.filter((id) => (monstruo(id)?.vd ?? 9) <= (nivel >= 4 ? 0.5 : 0.25));

const REACCIONES_GRATIS = ["esquiva_asombrosa", "desviar"];

export class Combatiente extends Conjurador {
  private temerario = false;
  private hendido = false;
  private furtivoUsado = false;
  private salvajeUsado = false;
  private primerGolpe = true;
  private castigo: { id: string; nivel: number | null } | null = null;
  private libres = new Set<string>();

  // ---------- Empezar ----------

  empezar(quienes: { nombre: string; perfil: string }[], sorpresa: "" | "jugador" | "enemigos"): void {
    if (this.f.combate) {
      this.sumar(quienes);
      return;
    }
    this.f.combate = { ronda: 0, iniciativa: null, sorpresa, enemigos: [] };
    this.sumar(quienes);
    if (!this.vivos().length) this.f.combate = null;
  }
  private sumar(quienes: { nombre: string; perfil: string }[]): void {
    const c = this.f.combate!;
    for (const q of quienes.slice(0, Math.max(0, 8 - this.vivos().length))) {
      const m = perfilDe(q.perfil);
      const tira = this.rng.dado(20);
      const total = (c.sorpresa === "enemigos" ? Math.min(tira, this.rng.dado(20)) : tira) + m.iniciativa;
      const iguales = c.enemigos.filter((e) => e.nombre === q.nombre || e.nombre.startsWith(`${q.nombre} `)).length;
      c.enemigos.push({ id: `e${c.enemigos.length + 1}`, nombre: iguales ? `${q.nombre} ${iguales + 1}` : q.nombre, perfil: m.id, pg: m.pg, pgMax: m.pg, iniciativa: total, condiciones: [], marcas: [], gastados: [], estado: "vivo" });
    }
  }

  // ---------- Ronda ----------

  /** Comprueba que lo elegido se puede hacer, antes de tirar nada. */
  validar(m: Maniobra): void {
    const { accion: a, adicional: b } = m;
    const conEspacio = (x: Accion<string> | null) => x?.tipo === "conjuro" && x.ref && (conjuro(x.ref)?.nivel ?? 0) > 0 && this.nivelValido(x.ref, x.nivel ?? null) > 0;
    if (a?.tipo === "conjuro") {
      const tiempo = conjuro(a.ref)?.tiempo;
      // Sin combate de por medio hay tiempo para los conjuros largos.
      if (tiempo !== "accion" && !(tiempo === "largo" && !this.f.combate)) throw new ErrorReglas("Ese conjuro no se lanza con la acción principal.");
      this.nivelValido(a.ref!, a.nivel ?? null);
    }
    if (b?.tipo === "conjuro") {
      if (conjuro(b.ref)?.tiempo !== "adicional") throw new ErrorReglas("Ese conjuro no se lanza con la acción adicional.");
      if (this.mueveMarca(b.ref!)) return;
      this.nivelValido(b.ref!, b.nivel ?? null);
      if (conEspacio(a) && conEspacio(b)) throw new ErrorReglas("En un turno solo puedes gastar un espacio de conjuro.");
      if (esCastigo(b.ref) && a?.tipo !== "ataque") throw new ErrorReglas("Ese conjuro se descarga al golpear: ataca en el mismo turno.");
    }
    if (a?.tipo === "ataque" && a.ref && !ataques(this.f).some((x) => x.id === a.ref)) throw new ErrorReglas("Ya no llevas esa arma.");
    if ((a?.tipo === "pocion" || b?.tipo === "pocion") && !this.pocion()) throw new ErrorReglas("No te quedan pociones de curación.");
    const uso: Partial<Record<string, [string, string, number?]>> = {
      chispa_danar: ["canalizar", "Canalizar divinidad"],
      chispa_curar: ["canalizar", "Canalizar divinidad"],
      expulsar: ["canalizar", "Canalizar divinidad"],
      preservar_vida: ["canalizar", "Canalizar divinidad"],
      ayuda_tierra: ["forma_salvaje", "Forma salvaje"],
      forma_salvaje: ["forma_salvaje", "Forma salvaje"],
      furia: ["furia", "Furia"],
      tomar_aliento: ["tomar_aliento", "Tomar aliento"],
      imponer_manos: ["imponer_manos", "Imponer las manos"],
      hechiceria: ["hechiceria_innata", "Hechicería innata"],
      rafaga: ["concentracion", "concentración"],
      defensa_paciente: ["concentracion", "concentración"],
      aliento: ["aliento", "Ataque de aliento"],
      subidon: ["subidon", "Subidón de adrenalina"],
    };
    for (const x of [a, b]) {
      const u = x && uso[x.tipo];
      if (u && usosQuedan(this.f, u[0]) < 1) throw new ErrorReglas(`No te quedan usos de ${u[1]}.`);
    }
  }

  ronda(m: Maniobra, antes?: () => void): void {
    const c = this.f.combate;
    if (!c) throw new ErrorReglas("No hay ningún combate.");
    this.validar(m);
    if (c.iniciativa === null) {
      c.iniciativa = this.tirarIniciativa(c.sorpresa === "jugador");
      const primeros = this.vivos().filter((e) => e.iniciativa > c.iniciativa!).sort((x, y) => y.iniciativa - x.iniciativa);
      if (primeros.length) this.hecho(`${primeros.map((e) => e.nombre).join(" y ")} ${primeros.length > 1 ? "actúan" : "actúa"} antes que ${this.ctx.nombre}.`);
      else this.hecho(`${this.ctx.nombre} es más rápido que sus enemigos.`);
      for (const e of primeros) this.turnoEnemigo(e, true);
    }
    c.ronda += 1;
    if (!this.f.combate || this.f.muerto) return;
    if (!this.f.muerte) {
      this.empezarTurno();
      antes?.();
      this.turnoJugador(m);
      if (!this.revisarFin()) return;
      this.efectosPropios(m);
      if (!this.revisarFin()) return;
      this.terminarTurno();
    }
    this.reaccionUsada = false;
    // Los que van detrás y luego los que irán delante en la ronda siguiente.
    const ini = c.iniciativa!;
    const orden = [...this.vivos()].sort((x, y) => Number(x.iniciativa > ini) - Number(y.iniciativa > ini) || y.iniciativa - x.iniciativa);
    for (const e of orden) {
      if (!this.f.combate || this.f.muerto || this.f.muerte) break;
      this.turnoEnemigo(e, false);
      if (!this.revisarFin()) return;
    }
  }

  /** true si el combate sigue. */
  private revisarFin(): boolean {
    if (!this.f.combate) return false;
    if (this.vivos().length) return true;
    this.cerrarCombate("victoria");
    return false;
  }

  private empezarTurno(): void {
    this.f.efectos = this.f.efectos.filter((e) => e.dura !== "turno");
    if (this.f.condiciones.includes("derribado")) {
      this.quitarCondicion("derribado");
      this.hecho(`${this.ctx.nombre} se pone en pie.`);
    }
    if (tieneEfecto(this.f, "heroismo")) this.temporales(Math.max(1, cdConjuros(this.f) - 8 - competencia(this.f)), "Heroísmo");
    for (const e of this.vivos()) {
      e.condiciones = e.condiciones.filter((x) => !x.breve);
      e.marcas = e.marcas.filter((x) => x !== "quemado");
    }
  }

  private terminarTurno(): void {
    for (const e of [...this.f.efectos]) {
      if (!e.id.startsWith("resistir:")) continue;
      const id = e.id.slice(9);
      const [car, cd] = e.objetivo!.split(":") as [Car, string];
      if (this.salvar(car, Number(cd), `librarse: ${condicion(id)?.nombre.toLowerCase() ?? id}`, id)) {
        this.quitarCondicion(id);
        this.hecho(`${this.ctx.nombre} deja de estar ${condicion(id)?.nombre.toLowerCase()}.`);
      }
    }
  }

  /** Rasgos y pociones fuera de combate. */
  fueraDeCombate(m: Maniobra): void {
    this.validar(m);
    if (m.adicional) this.hacerAdicional(m.adicional);
    if (m.accion) this.hacerAccion(m.accion);
  }
  volverDeForma(): void {
    if (!this.f.forma) return;
    this.f.forma = null;
    this.suceso(`${this.ctx.nombre} recupera su forma.`);
    this.hecho(`${this.ctx.nombre} vuelve a su forma de siempre.`);
  }

  // ---------- Turno del jugador ----------

  private turnoJugador(m: Maniobra): void {
    const mala = this.f.condiciones.map((id) => condicion(id)).find((c) => c?.incapacita);
    if (mala) {
      this.suceso(`${this.ctx.nombre} está ${mala.nombre.toLowerCase()} y pierde el turno.`, "malo");
      this.hecho(`${this.ctx.nombre} está ${mala.nombre.toLowerCase()} y no puede hacer nada.`);
      return;
    }
    this.libres = new Set(m.libres);
    this.temerario = this.libres.has("temerario") && tieneRasgo(this.f, "temerario");
    if (this.temerario) this.ponerEfecto({ id: "temerario", nombre: "Ataque temerario", dura: "turno" });
    if (this.libres.has("arma_sagrada") && !tieneEfecto(this.f, "arma_sagrada") && usosQuedan(this.f, "canalizar_paladin") > 0) {
      this.gastar("canalizar_paladin");
      this.ponerEfecto({ id: "arma_sagrada", nombre: "Arma sagrada", dura: "combate" });
      this.hecho(`El arma de ${this.ctx.nombre} se enciende con luz sagrada.`);
    }
    const b = m.adicional;
    const despues = b && ["segunda_arma", "golpe_marcial", "rafaga"].includes(b.tipo);
    if (b && !despues) this.hacerAdicional(b);
    if (this.f.combate && m.accion) this.hacerAccion(m.accion);
    if (this.libres.has("oleada") && usosQuedan(this.f, "oleada") > 0 && this.vivos().length) {
      this.gastar("oleada");
      this.suceso("Oleada de acción: actúa otra vez.", "bueno");
      this.atacar({ tipo: "ataque", ref: m.accion?.tipo === "ataque" ? m.accion.ref : null, objetivo: m.accion?.objetivo ?? null });
    }
    if (b && despues && this.vivos().length && this.f.combate) this.hacerAdicional(b);
    if (this.castigo) this.castigo = null;
  }

  private hacerAccion(a: Accion<TipoAccion>): void {
    const n = this.ctx.nombre;
    switch (a.tipo) {
      case "ataque":
        this.atacar(a);
        break;
      case "conjuro":
        this.lanzar({ id: a.ref!, nivel: a.nivel ?? null, objetivo: a.objetivo ?? null, potenciar: this.libres.has("potenciar"), intensificar: this.libres.has("intensificar") });
        break;
      case "prueba": {
        const que = a.ref ?? "atletismo";
        const t = this.prueba(esHab(que) ? que : (que as Car), a.cd ?? 15, "aprovechar la situación");
        this.hecho(`${n} intenta algo distinto a atacar (${t.titulo}): ${t.grado === "exito" ? "LE SALE BIEN; dale una ventaja clara en la pelea" : "NO LE SALE"}.`);
        break;
      }
      case "esquivar":
        this.ponerEfecto({ id: "esquivar", nombre: "Esquivar", dura: "turno" });
        this.hecho(`${n} se concentra en esquivar.`);
        this.suceso("Esquivar: le atacan con desventaja hasta su próximo turno.");
        break;
      case "esconderse":
        this.esconderse();
        break;
      case "huir":
        this.huir();
        break;
      case "pocion":
        this.beber();
        break;
      case "aliento": {
        this.gastarUso("aliento", "Ataque de aliento");
        const l = especie(this.f.especie).linajes?.opciones.find((x) => x.id === this.f.linaje);
        const tipo: TipoDano = l?.resistencia ?? "fuego";
        const cd = 8 + this.pb + modDe(this.f, "con");
        const dano = this.dados(this.f.nivel >= 5 ? "2d10" : "1d10");
        this.hecho(`${n} exhala el aliento de sus antepasados.`);
        for (const e of this.vivos().slice(0, 3)) {
          const real = this.danar(e, this.salvaEnemigo(e, "des", cd) ? Math.floor(dano / 2) : dano, tipo);
          this.suceso(`${e.nombre} sufre ${real} de daño ${NOMBRE_DANO[tipo]}.`, "bueno");
        }
        if (golpesPorAtaque(this.f) > 1 && this.vivos().length) this.atacar({ tipo: "ataque", ref: null, objetivo: a.objetivo ?? null }, 1);
        break;
      }
      case "chispa_danar": {
        this.gastarUso("canalizar", "Canalizar divinidad");
        const e = this.blanco(a.objetivo ?? null);
        if (!e) break;
        const dano = this.dados("1d8") + modDe(this.f, "sab");
        const real = this.danar(e, this.salvaEnemigo(e, "con", cdConjuros(this.f)) ? Math.floor(dano / 2) : dano, "radiante");
        this.suceso(`Chispa divina: ${real} de daño radiante a ${e.nombre}.`, "bueno");
        this.hecho(`${n} descarga una chispa de luz divina sobre ${e.nombre}.`);
        break;
      }
      case "chispa_curar":
        this.gastarUso("canalizar", "Canalizar divinidad");
        this.curar(this.dados("1d8") + modDe(this.f, "sab"), "Chispa divina");
        this.hecho(`Una luz cálida cierra las heridas de ${n}.`);
        break;
      case "preservar_vida": {
        this.gastarUso("canalizar", "Canalizar divinidad");
        const tope = Math.floor(this.f.pgMax / 2);
        this.curar(Math.max(0, Math.min(5 * this.f.nivel, tope - this.f.pg)), "Preservar la vida");
        break;
      }
      case "expulsar": {
        this.gastarUso("canalizar", "Canalizar divinidad");
        this.hecho(`${n} alza su símbolo sagrado contra los muertos vivientes.`);
        for (const e of this.vivos().filter((x) => this.perfil(x).tipo === "muerto_viviente")) {
          if (this.salvaEnemigo(e, "sab", cdConjuros(this.f))) continue;
          if (tieneRasgo(this.f, "abrasar_muertos")) {
            const real = this.danar(e, this.dados(`${Math.max(1, modDe(this.f, "sab"))}d8`), "radiante");
            this.suceso(`${e.nombre} arde: ${real} de daño radiante.`, "bueno");
          }
          if (e.estado === "vivo") {
            e.estado = "huido";
            this.suceso(`${e.nombre} huye.`, "bueno");
            this.hecho(`${e.nombre} huye despavorido.`);
          }
        }
        break;
      }
      case "ayuda_tierra": {
        this.gastarUso("forma_salvaje", "Forma salvaje");
        const dano = this.dados("2d6");
        for (const e of this.vivos().slice(0, 3)) this.suceso(`${e.nombre} sufre ${this.danar(e, this.salvaEnemigo(e, "con", cdConjuros(this.f)) ? Math.floor(dano / 2) : dano, "necrotico")} de daño necrótico.`, "bueno");
        this.curar(this.dados("2d6"), "Ayuda de la tierra");
        this.hecho(`Raíces y flores brotan del suelo: hieren a los enemigos y curan a ${n}.`);
        break;
      }
      case "nada":
        break;
    }
  }

  private hacerAdicional(b: Accion<TipoAdicional>): void {
    const n = this.ctx.nombre;
    switch (b.tipo) {
      case "conjuro":
        if (esCastigo(b.ref)) this.castigo = { id: b.ref!, nivel: b.nivel ?? null };
        else if (this.mueveMarca(b.ref!)) {
          const e = this.blanco(b.objetivo ?? null)!;
          tieneEfecto(this.f, b.ref === "maleficio" ? "maleficio" : "marca")!.objetivo = e.id;
          this.suceso(`${conjuro(b.ref)!.nombre} pasa a ${e.nombre}.`, "bueno");
          this.hecho(`${n} vuelve su atención hacia ${e.nombre}.`);
        }
        else this.lanzar({ id: b.ref!, nivel: b.nivel ?? null, objetivo: b.objetivo ?? null });
        break;
      case "furia":
        this.gastarUso("furia", "Furia");
        this.soltarConcentracion();
        this.ponerEfecto({ id: "furia", nombre: "Furia", dura: "combate" });
        this.suceso("Furia: resiste los golpes físicos y pega más fuerte.", "bueno");
        this.hecho(`${n} entra en furia.`);
        break;
      case "tomar_aliento":
        this.gastarUso("tomar_aliento", "Tomar aliento");
        this.curar(this.dados("1d10") + this.f.nivel, "Tomar aliento");
        break;
      case "imponer_manos": {
        const q = Math.min(usosQuedan(this.f, "imponer_manos"), this.f.pgMax - this.f.pg, b.nivel ?? 999);
        if (q <= 0) throw new ErrorReglas("No hay nada que curar.");
        this.gastar("imponer_manos", q);
        this.curar(q, "Imponer las manos");
        break;
      }
      case "hechiceria":
        this.gastarUso("hechiceria_innata", "Hechicería innata");
        this.ponerEfecto({ id: "hechiceria", nombre: "Hechicería innata", dura: "combate" });
        this.hecho(`La magia despierta en la sangre de ${n}.`);
        break;
      case "forma_salvaje": {
        const id = formasDisponibles(this.f.nivel).includes(b.ref ?? "") ? b.ref! : "lobo";
        this.gastarUso("forma_salvaje", "Forma salvaje");
        this.f.forma = id;
        this.temporales(this.f.nivel, "Forma salvaje");
        this.hecho(`${n} se transforma en ${monstruo(id)!.nombre.toLowerCase()}.`);
        this.suceso(`${n} toma forma de ${monstruo(id)!.nombre.toLowerCase()}.`, "bueno");
        break;
      }
      case "esconderse":
        this.esconderse();
        break;
      case "punteria":
        this.ponerEfecto({ id: "punteria", nombre: "Puntería firme", dura: "turno" });
        this.hecho(`${n} se queda quieto y apunta con calma.`);
        break;
      case "pocion":
        this.beber();
        break;
      case "subidon":
        this.gastarUso("subidon", "Subidón de adrenalina");
        this.temporales(this.pb, "Subidón de adrenalina");
        break;
      case "defensa_paciente":
        this.gastarUso("concentracion", "concentración");
        this.ponerEfecto({ id: "esquivar", nombre: "Defensa paciente", dura: "turno" });
        break;
      case "rafaga":
      case "golpe_marcial": {
        if (b.tipo === "rafaga") this.gastarUso("concentracion", "concentración");
        const golpe = ataques(this.f).find((x) => x.id === "desarmado");
        if (!golpe) break;
        for (let i = 0; i < (b.tipo === "rafaga" ? 2 : 1); i++) {
          const e = this.blanco(b.objetivo ?? null);
          if (!e) break;
          const dio = this.golpe(golpe, e);
          if (dio && b.tipo === "rafaga" && tieneRasgo(this.f, "mano_abierta") && e.estado === "vivo" && !e.condiciones.some((x) => x.id === "derribado")) {
            if (!this.salvaEnemigo(e, "des", 8 + this.pb + modDe(this.f, "sab"))) this.condicionEnemigo(e, "derribado");
          }
        }
        break;
      }
      case "segunda_arma": {
        const s = segundaArma(this.f);
        const e = this.blanco(b.objetivo ?? null);
        if (s && e) this.golpe(this.f.estilo === "dos_armas" ? s : { ...s, dano: sinMod(s) }, e);
        break;
      }
    }
  }

  /** Conjuros que siguen golpeando turno tras turno. */
  private efectosPropios(m: Maniobra): void {
    const cd = cdConjuros(this.f);
    const danarTodos = (ids: Enemigo[], dados: string, car: Car, tipo: TipoDano, nombre: string) => {
      for (const e of ids) {
        const d = this.dados(dados);
        const real = this.danar(e, this.salvaEnemigo(e, car, cd) ? Math.floor(d / 2) : d, tipo);
        this.suceso(`${nombre}: ${real} de daño a ${e.nombre}.`, "bueno");
      }
      if (ids.length) this.hecho(`${nombre} sigue castigando a sus enemigos.`);
    };
    const espiritus = tieneEfecto(this.f, "espiritus");
    if (espiritus) danarTodos(this.vivos().slice(0, 3), `${espiritus.nivel}d8`, "sab", "radiante", "Espíritus guardianes");
    const luna = tieneEfecto(this.f, "luna");
    if (luna) danarTodos([this.blanco(luna.objetivo)].filter((e) => !!e), `${luna.nivel}d10`, "con", "radiante", "Rayo de luna");
    const esfera = tieneEfecto(this.f, "esfera");
    if (esfera) danarTodos([this.blanco(esfera.objetivo)].filter((e) => !!e), `${esfera.nivel}d6`, "des", "fuego", "Esfera de llamas");
    // El arma espiritual ataca con la acción adicional, si no se ha gastado en otra cosa.
    const ae = tieneEfecto(this.f, "arma_espiritual");
    const e = this.blanco(m.accion?.objetivo ?? null);
    if (ae && e && (!m.adicional || m.adicional.ref === "arma_espiritual")) {
      const car = cd - 8 - this.pb;
      const t = this.d20({ tipo: "ataque", titulo: "Arma espiritual", detalle: `contra ${e.nombre}`, partes: [{ nombre: "Sabiduría", valor: car }, { nombre: "Competencia", valor: this.pb }], objetivo: this.perfil(e).ca, contra: "CA" });
      if (t.grado === "exito" || t.grado === "critico") {
        const d = this.dados(`${Math.max(1, ae.nivel - 1)}d8`, { critico: t.grado === "critico" }) + car;
        t.dano = { total: this.danoReal(e, d, "fuerza"), tipo: "fuerza", dados: `${Math.max(1, ae.nivel - 1)}d8+${car}` };
        this.anotar(t);
        this.hecho(`El arma espiritual golpea a ${e.nombre}.`);
        this.danar(e, d, "fuerza");
      } else {
        this.anotar(t);
        this.hecho("El arma espiritual falla.");
      }
    }
  }

  private esconderse(): void {
    const t = this.prueba("sigilo", 15, "esconderse en mitad de la pelea");
    if (t.grado === "exito") {
      this.ponerEfecto({ id: "escondido", nombre: "Escondido", dura: "combate" });
      this.hecho(`${this.ctx.nombre} desaparece de la vista de sus enemigos.`);
    } else this.hecho(`${this.ctx.nombre} intenta esconderse, pero no le quitan ojo.`);
  }

  private huir(): void {
    const des = Math.max(...this.vivos().map((e) => Math.floor((this.perfil(e).car.des - 10) / 2)));
    const mejor = this.mejorHuida();
    const t = this.prueba(mejor, 10 + des, "escapar del combate");
    if (t.grado === "exito") this.cerrarCombate("huida");
    else this.hecho(`${this.ctx.nombre} intenta escapar, pero le cortan el paso.`);
  }
  private mejorHuida(): "atletismo" | "acrobacias" {
    return mejorHuida(this.f);
  }

  private pocion() {
    return this.f.inventario.find((o) => o.tipo === "consumible" && CONSUMIBLES.some((c) => c.id === o.ref));
  }
  beber(): void {
    const o = this.pocion();
    if (!o) throw new ErrorReglas("No te quedan pociones de curación.");
    const c = CONSUMIBLES.find((x) => x.id === o.ref)!;
    if (o.cantidad > 1) o.cantidad -= 1;
    else this.f.inventario = this.f.inventario.filter((x) => x !== o);
    this.curar(this.dados(c.cura), c.nombre);
    this.hecho(`${this.ctx.nombre} se bebe una ${c.nombre.toLowerCase()}.`);
  }

  // ---------- Ataques ----------

  private atacar(a: Accion<TipoAccion>, golpes = golpesPorAtaque(this.f) + (tieneEfecto(this.f, "acelerado") ? 1 : 0)): void {
    const lista = ataques(this.f);
    const at = lista.find((x) => x.id === a.ref) ?? lista[0]!;
    const indice = /^arma:(\d+)$/.exec(at.id)?.[1];
    const lenta = indice !== undefined && arma(this.f.inventario[Number(indice)]?.ref)?.props.includes("recarga");
    // Bestias con varios ataques: hacen su serie completa.
    if (this.f.forma) {
      const serie = monstruo(this.f.forma)!.turnos[0]!;
      for (const id of serie) {
        const e = this.blanco(a.objetivo ?? null);
        const x = lista.find((y) => y.id === `bestia:${id}`);
        if (!e || !x) break;
        if (this.golpe(x, e) && monstruo(this.f.forma!)!.ataques[id]?.condicion === "derribado") this.condicionEnemigo(e, "derribado");
      }
      return;
    }
    if (indice !== undefined) this.empunar(Number(indice));
    for (let i = 0; i < (lenta ? 1 : golpes); i++) {
      const e = this.blanco(a.objetivo ?? null);
      if (!e) break;
      this.golpe(ataques(this.f).find((x) => x.id === at.id) ?? at, e);
    }
  }

  /** Atacar con un arma la deja en la mano. */
  private empunar(i: number): void {
    const o = this.f.inventario[i];
    if (!o || o.equipado) return;
    for (const x of this.f.inventario) if (x.tipo === "arma") x.equipado = false;
    o.equipado = true;
    if (arma(o.ref)?.props.includes("a_dos_manos") && escudoPuesto(this.f)) for (const x of this.f.inventario) if (x.ref === "escudo") x.equipado = false;
  }

  protected override ventajasAtaque(e: Enemigo, distancia: boolean): { ventajas: string[]; desventajas: string[] } {
    const ventajas: string[] = [];
    const desventajas: string[] = [];
    for (const c of e.condiciones) {
      const d = condicion(c.id);
      if (!d?.leAtacanConVentaja) continue;
      if (c.id === "derribado" && distancia) desventajas.push("está en el suelo");
      else ventajas.push(`${e.nombre} está ${d.nombre.toLowerCase()}`);
    }
    if (e.marcas.includes("delatado")) ventajas.push("Fuego feérico");
    if (e.marcas.includes("senalado")) ventajas.push("le tienes bien medido");
    if (tieneEfecto(this.f, "invisible") || tieneEfecto(this.f, "escondido")) ventajas.push("no te ve venir");
    if (tieneEfecto(this.f, "punteria")) ventajas.push("puntería firme");
    for (const id of this.f.condiciones) if (condicion(id)?.atacaConDesventaja) desventajas.push(`estás ${condicion(id)!.nombre.toLowerCase()}`);
    if (!sabeLlevar(this.f)) desventajas.push("armadura que no dominas");
    return { ventajas, desventajas };
  }
  protected override criticoSeguro(e: Enemigo, distancia: boolean): boolean {
    return !distancia && e.condiciones.some((c) => condicion(c.id)?.criticos);
  }
  protected override trasAtacar(e: Enemigo): void {
    e.marcas = e.marcas.filter((m) => m !== "senalado");
    this.quitarEfecto("invisible");
    this.quitarEfecto("escondido");
    this.quitarEfecto("punteria");
  }

  /** Un golpe con arma, de la tirada a lo que provoca. Devuelve si ha dado. */
  private golpe(at: Ataque, e: Enemigo, o: { sinMod?: boolean } = {}): boolean {
    const v = this.ventajasAtaque(e, at.distancia);
    if (this.temerario && at.fuerza && !at.distancia) v.ventajas.push("ataque temerario");
    const sagrada = tieneEfecto(this.f, "arma_sagrada") ? Math.max(1, modDe(this.f, "car")) : 0;
    const pb = at.id.startsWith("bestia:") ? 0 : Math.min(this.pb, Math.max(0, at.bono - at.modCar));
    const partes: Parte[] = [{ nombre: at.id.startsWith("bestia:") ? "Bestia" : at.fuerza ? "Fuerza" : "Característica", valor: at.bono - pb }];
    if (!at.fuerza && at.modCar === modDe(this.f, "des")) partes[0]!.nombre = "Destreza";
    if (pb) partes.push({ nombre: "Competencia", valor: pb });
    if (sagrada) partes.push({ nombre: "Arma sagrada", valor: sagrada });
    const conVentaja = ventajaDe(v.ventajas, v.desventajas) === 1;
    const t = this.d20({ tipo: "ataque", titulo: at.nombre, detalle: `contra ${e.nombre}`, partes, ...v, objetivo: this.perfil(e).ca, contra: "CA", critico: tieneRasgo(this.f, "critico_mejorado") ? 19 : 20 });
    this.trasAtacar(e);
    // Parada: el enemigo desvía por los pelos un golpe cuerpo a cuerpo por ronda.
    if (t.grado === "exito" && !at.distancia && this.perfil(e).rasgos.includes("parada") && !e.gastados.includes("parada") && t.total < this.perfil(e).ca + 2) {
      e.gastados.push("parada");
      t.objetivo = this.perfil(e).ca + 2;
      t.notas.push(`${e.nombre} para el golpe (+2 a su CA)`);
      t.grado = "fallo";
    }
    if (t.grado === "fallo" || t.grado === "pifia") {
      this.anotar(t);
      if (at.maestria === "rozar" && at.modCar > 0) {
        this.hecho(`El golpe de ${this.ctx.nombre} no entra, pero el filo roza a ${e.nombre}.`);
        this.suceso(`Rozar: ${this.danar(e, at.modCar, at.tipo)} de daño a ${e.nombre}.`, "bueno");
      } else this.hecho(`${this.ctx.nombre} ataca a ${e.nombre} con ${at.nombre.toLowerCase()} y falla${t.grado === "pifia" ? " estrepitosamente" : ""}.`);
      return false;
    }
    const critico = t.grado === "critico" || this.criticoSeguro(e, at.distancia);
    if (critico) t.grado = "critico";

    const minimo = at.dosManos && this.f.estilo === "dos_manos" ? 3 : 1;
    const tirar = () => tirarDados(o.sinMod ? sinMod(at) : at.dano, this.rng, { critico, minimo }).total;
    let total = tirar();
    if (this.f.dotes.includes("atacante_salvaje") && !this.salvajeUsado && at.id.startsWith("arma:")) {
      this.salvajeUsado = true;
      total = Math.max(total, tirar());
    }
    const dado = (d: string) => this.dados(d, { critico });
    if (tieneEfecto(this.f, "furia") && at.fuerza) total += 2;
    for (const id of ["marca", "maleficio"] as const) if (tieneEfecto(this.f, id)?.objetivo === e.id) total += dado("1d6");
    if (tieneEfecto(this.f, "favor_divino")) total += dado("1d4");
    if (tieneRasgo(this.f, "ataque_furtivo") && !this.furtivoUsado && at.sutil && conVentaja) {
      this.furtivoUsado = true;
      const n = Math.ceil(this.f.nivel / 2);
      const astuto = this.libres.has("golpe_astuto") && tieneRasgo(this.f, "golpe_astuto");
      total += dado(`${n - (astuto ? 1 : 0)}d6`);
      t.notas.push(`Ataque furtivo: +${n - (astuto ? 1 : 0)}d6`);
      if (astuto && !this.salvaEnemigo(e, "des", 8 + this.pb + modDe(this.f, "des"))) this.condicionEnemigo(e, "derribado");
    }
    if (tieneRasgo(this.f, "frenesi") && this.temerario && tieneEfecto(this.f, "furia") && this.primerGolpe && at.fuerza) {
      total += dado("2d6");
      t.notas.push("Frenesí: +2d6");
    }
    if (tieneRasgo(this.f, "matacolosos") && this.primerGolpe && e.pg < e.pgMax) {
      total += dado("1d8");
      t.notas.push("Matacolosos: +1d8");
    }
    this.primerGolpe = false;
    if (this.libres.has("gigante") && tieneEspecial(this.f, "constitucion_poderosa") && usosQuedan(this.f, "gigante") > 0) {
      const l = this.f.linaje;
      if (l === "fuego" || l === "escarcha" || l === "colinas") {
        this.libres.delete("gigante");
        this.gastar("gigante");
        if (l === "colinas") this.condicionEnemigo(e, "derribado");
        else total += this.dados(l === "fuego" ? "1d10" : "1d6");
      }
    }
    const extra = this.descargarCastigo(e, at, critico);
    const real = this.danoReal(e, total, at.tipo) + (extra ? this.danoReal(e, extra.n, extra.tipo) : 0);
    t.dano = { total: real, tipo: at.tipo, dados: at.dano };
    if (extra) t.notas.push(`${extra.nombre}: +${extra.n}`);
    this.anotar(t);
    this.hecho(`${this.ctx.nombre} ${critico ? "acierta un golpe demoledor a" : "acierta a"} ${e.nombre} con ${at.nombre.toLowerCase()}${extra ? ` y descarga ${extra.nombre}` : ""}.`);
    const perdonar = this.libres.has("perdonar") && !at.distancia;
    this.danar(e, total, at.tipo, { critico, perdonar });
    if (extra && e.estado === "vivo") this.danar(e, extra.n, extra.tipo, { critico, perdonar });
    this.estadoDe(e);
    if (e.estado === "vivo") this.trasImpacto(at, e);
    if (at.maestria === "hendir" && !this.hendido) {
      const otro = this.vivos().find((x) => x.id !== e.id);
      if (otro) {
        this.hendido = true;
        this.golpe(at, otro, { sinMod: true });
      }
    }
    return true;
  }

  private descargarCastigo(e: Enemigo, at: Ataque, critico: boolean): { n: number; tipo: TipoDano; nombre: string } | null {
    const p = this.castigo;
    if (!p || at.distancia) return null;
    this.castigo = null;
    const c = conjuro(p.id)!;
    const nivel = this.pagar(c, this.nivelValido(p.id, p.nivel));
    if (p.id === "golpe_apresador") {
      this.soltarConcentracion();
      if (!this.salvaEnemigo(e, "fue", cdConjuros(this.f))) {
        this.ponerEfecto({ id: c.id, nombre: c.nombre, dura: "combate", conc: true });
        this.condicionEnemigo(e, "apresado", { cd: cdConjuros(this.f), car: "fue", conc: true });
      }
      return null;
    }
    const oscuro = ["muerto_viviente", "infernal"].includes(this.perfil(e).tipo);
    if (p.id === "castigo_divino") return { n: this.dados(`${1 + nivel + (oscuro ? 1 : 0)}d8`, { critico }), tipo: "radiante", nombre: c.nombre };
    return { n: this.dados(`${nivel}d6`, { critico }), tipo: "fuego", nombre: c.nombre };
  }

  /** Cuenta cómo queda un enemigo, sin números. */
  private estadoDe(e: Enemigo): void {
    if (e.estado === "vivo") this.hecho(`${e.nombre} está ${salud(e)}.`);
  }

  private trasImpacto(at: Ataque, e: Enemigo): void {
    const cd = 8 + this.pb + at.modCar;
    if (this.libres.has("golpe_aturdidor") && !at.distancia && tieneRasgo(this.f, "golpe_aturdidor") && usosQuedan(this.f, "concentracion") > 0) {
      this.libres.delete("golpe_aturdidor");
      this.gastar("concentracion");
      if (this.salvaEnemigo(e, "con", 8 + this.pb + modDe(this.f, "sab"))) e.marcas.push("senalado");
      else this.condicionEnemigo(e, "aturdido", { breve: true });
    }
    switch (at.maestria) {
      case "derribar":
        if (!e.condiciones.some((c) => c.id === "derribado") && !this.salvaEnemigo(e, "con", cd)) this.condicionEnemigo(e, "derribado");
        break;
      case "debilitar":
        if (!e.marcas.includes("estorbado")) e.marcas.push("estorbado");
        this.suceso(`Debilitar: ${e.nombre} tendrá desventaja en su próximo ataque.`, "bueno");
        break;
      case "molestar":
        if (!e.marcas.includes("senalado")) e.marcas.push("senalado");
        this.suceso(`Molestar: ventaja en el próximo ataque contra ${e.nombre}.`, "bueno");
        break;
      case "empujar":
        this.hecho(`El golpe hace retroceder a ${e.nombre} unos pasos.`);
        break;
      default:
    }
  }

  // ---------- Enemigos ----------

  private turnoEnemigo(e: Enemigo, desdeLejos: boolean): void {
    if (e.estado !== "vivo") return;
    const m = this.perfil(e);
    const quita = (x: string) => {
      const i = e.marcas.indexOf(x);
      if (i >= 0) e.marcas.splice(i, 1);
      return i >= 0;
    };
    if (m.rasgos.includes("regeneracion") && !e.marcas.includes("quemado") && e.pg < e.pgMax) {
      e.pg = Math.min(e.pgMax, e.pg + 15);
      this.suceso(`${e.nombre} se regenera.`, "malo");
      this.hecho(`Las heridas de ${e.nombre} se cierran solas.`);
    }
    e.gastados = e.gastados.filter((x) => x !== "parada");
    e.condiciones = e.condiciones.filter((c) => c.id !== "derribado");
    const quieto = e.condiciones.find((c) => condicion(c.id)?.incapacita);
    if (quieto || quita("pierde_turno")) {
      this.suceso(`${e.nombre} pierde el turno.`, "bueno");
      this.hecho(`${e.nombre} no puede actuar.`);
    } else this.serie(e, desdeLejos);
    // Al final de su turno intenta librarse de lo que le afecta.
    for (const c of [...e.condiciones]) {
      if (!c.cd || !c.car || e.estado !== "vivo") continue;
      if (this.salvaEnemigo(e, c.car, c.cd)) {
        e.condiciones = e.condiciones.filter((x) => x !== c);
        this.hecho(`${e.nombre} deja de estar ${condicion(c.id)?.nombre.toLowerCase()}.`);
      }
    }
  }

  private serie(e: Enemigo, desdeLejos: boolean): void {
    const m = this.perfil(e);
    const especial = Object.entries(m.ataques).find(([, a]) => a.bono === null);
    let ids: string[] = [];
    if (especial) {
      const [id, a] = especial;
      if (e.gastados.includes(id) && a.recarga && this.rng.dado(6) >= a.recarga) e.gastados = e.gastados.filter((x) => x !== id);
      const yaSufre = a.condicion && this.f.condiciones.includes(a.condicion);
      if (!e.gastados.includes(id) && !yaSufre) {
        ids = [id];
        e.gastados.push(id);
      }
    }
    if (!ids.length) {
      const lejos = Object.entries(m.ataques).find(([, a]) => a.distancia && a.bono !== null)?.[0];
      const serie = m.turnos[m.turnos.length > 1 ? this.rng.dado(m.turnos.length) - 1 : 0]!;
      ids = desdeLejos && lejos ? serie.map(() => lejos) : serie;
    }
    for (const id of ids) {
      if (this.f.muerte || this.f.muerto || e.estado !== "vivo") return;
      const a = m.ataques[id]!;
      if (a.bono === null) this.efectoEnemigo(e, a);
      else this.ataqueEnemigo(e, a);
    }
  }

  private efectoEnemigo(e: Enemigo, a: AtaqueMonstruo): void {
    const cd = a.salv?.cd ?? 12;
    const car = a.salv?.car ?? "des";
    this.hecho(`${e.nombre} usa ${a.nombre.toLowerCase()} contra ${this.ctx.nombre}.`);
    const libra = this.salvar(car, cd, `${a.nombre} de ${e.nombre}`, a.condicion);
    if (media(a.dano) > 0) {
      const n = this.dados(a.dano);
      this.herir(libra ? Math.floor(n / 2) : n, a.tipo, `${e.nombre}, ${a.nombre.toLowerCase()}`);
    }
    if (!libra && a.condicion && this.f.pg > 0) this.sufrir(a.condicion, car, cd);
    this.hecho(libra ? `${this.ctx.nombre} lo resiste en parte.` : `${this.ctx.nombre} no consigue evitarlo.`);
  }

  /** El personaje sufre una condición de la que podrá librarse al final de cada turno. */
  private sufrir(id: string, car: Car, cd: number): void {
    if (!this.ponerCondicion(id)) return;
    this.suceso(`${this.ctx.nombre}: ${condicion(id)!.nombre.toLowerCase()}. ${condicion(id)!.texto}`, "malo");
    this.hecho(`${this.ctx.nombre} queda ${condicion(id)!.nombre.toLowerCase()}.`);
    if (id !== "derribado") this.ponerEfecto({ id: `resistir:${id}`, nombre: condicion(id)!.nombre, dura: "combate", objetivo: `${car}:${cd}` });
  }

  private ataqueEnemigo(e: Enemigo, a: AtaqueMonstruo): void {
    const m = this.perfil(e);
    const n = this.ctx.nombre;
    const v: string[] = [];
    const d: string[] = [];
    if (tieneEfecto(this.f, "temerario")) v.push("temerario");
    for (const id of this.f.condiciones) if (condicion(id)?.leAtacanConVentaja && !(id === "derribado" && a.distancia)) v.push(id);
    if (m.rasgos.includes("manada") && this.vivos().length > 1) v.push("manada");
    if (m.rasgos.includes("frenesi_sangre") && e.pg <= e.pgMax / 2) v.push("furia");
    if (tieneEfecto(this.f, "esquivar")) d.push("esquiva");
    if (tieneEfecto(this.f, "borroso")) d.push("borroso");
    if (tieneEfecto(this.f, "invisible") || tieneEfecto(this.f, "escondido")) d.push("no se le ve");
    if (tieneEfecto(this.f, "proteccion") && ["muerto_viviente", "infernal", "feerico", "celestial", "elemental"].includes(m.tipo)) d.push("protección");
    if (e.condiciones.some((c) => condicion(c.id)?.atacaConDesventaja)) d.push("en apuros");
    const i = e.marcas.indexOf("estorbado");
    if (i >= 0) {
      e.marcas.splice(i, 1);
      d.push("estorbado");
    }
    const ven = ventajaDe(v, d);
    const x = this.rng.dado(20);
    const y = ven ? this.rng.dado(20) : x;
    const dado = ven === 1 ? Math.max(x, y) : Math.min(x, y);
    let total = dado + a.bono! - (e.marcas.includes("perdicion") ? this.rng.dado(4) : 0);
    let ca = this.ca;
    const da = () => dado === 20 || (dado !== 1 && total >= ca);
    const notas: string[] = [];
    if (da() && dado !== 20 && this.puede("palabras_cortantes") && usosQuedan(this.f, "inspiracion_bardica") > 0) {
      const resta = this.rng.dado(this.f.nivel >= 5 ? 8 : 6);
      if (total - resta < ca) {
        this.reaccionUsada = true;
        this.gastar("inspiracion_bardica");
        total -= resta;
        notas.push(`Palabras cortantes: −${resta}`);
      }
    }
    if (da() && dado !== 20 && this.puede("escudo") && total < ca + 5) {
      const nivel = nivelesPara(this.f, "escudo")[0];
      if (nivel) {
        this.reaccionUsada = true;
        this.f.espaciosGastados[nivel - 1]! += 1;
        ca += 5;
        notas.push("Escudo: +5 a la CA");
        this.hecho(`${n} levanta un escudo de magia en el último instante.`);
      }
    }
    const cabecera = `${e.nombre} ataca con ${a.nombre.toLowerCase()}: ${total} contra CA ${ca}${notas.length ? ` (${notas.join(", ")})` : ""}`;
    if (!da()) {
      this.suceso(`${cabecera}. Falla.`, "bueno");
      this.hecho(`${e.nombre} ataca a ${n} con ${a.nombre.toLowerCase()} y falla.`);
      return;
    }
    const im = tieneEfecto(this.f, "imagenes");
    if (im?.usos) {
      if (Array.from({ length: im.usos }, () => this.rng.dado(6)).some((r) => r >= 3)) {
        im.usos -= 1;
        if (!im.usos) this.quitarEfecto("imagenes");
        this.suceso(`${cabecera}. Golpea a una de las imágenes.`, "bueno");
        this.hecho(`${e.nombre} golpea a una de las copias de ${n}, que se deshace.`);
        return;
      }
    }
    const critico = dado === 20 || (!a.distancia && this.f.condiciones.some((id) => condicion(id)?.criticos));
    let dano = this.dados(a.dano, { critico });
    this.suceso(`${cabecera}. ${critico ? "¡Crítico!" : "Impacta."}`, "malo");
    this.hecho(`${e.nombre} ${critico ? "alcanza de lleno a" : "hiere a"} ${n} con ${a.nombre.toLowerCase()}.`);
    const reduce = (cuanto: number, nombre: string) => {
      this.reaccionUsada = true;
      const q = Math.min(dano, cuanto);
      dano -= q;
      this.suceso(`${nombre}: ${q} menos de daño.`, "bueno");
    };
    if (this.puede("esquiva_asombrosa") && tieneRasgo(this.f, "esquiva_asombrosa")) reduce(Math.ceil(dano / 2), "Esquiva asombrosa");
    else if (this.puede("desviar") && tieneRasgo(this.f, "desviar")) reduce(this.dados("1d10") + modDe(this.f, "des") + this.f.nivel, "Desviar ataques");
    else if (this.f.linaje === "piedra" && this.puede("gigante_piedra") && usosQuedan(this.f, "gigante") > 0) {
      this.gastar("gigante");
      reduce(this.dados("1d12") + modDe(this.f, "con"), "Piel de piedra");
    }
    if (dano > 0) this.herir(dano, a.tipo, `${a.nombre} de ${e.nombre}`);
    if (a.dano2 && this.f.pg > 0) this.herir(this.dados(a.dano2, { critico }), a.tipo2 ?? a.tipo, `${a.nombre} de ${e.nombre}`);
    if (this.f.pg > 0 && a.condicion && !this.f.condiciones.includes(a.condicion)) {
      if (!a.salv) this.sufrir(a.condicion, "fue", 8 + 2 + Math.floor((m.car.fue - 10) / 2));
      else if (!this.salvar(a.salv.car, a.salv.cd, `${a.nombre} de ${e.nombre}`, a.condicion)) this.sufrir(a.condicion, a.salv.car, a.salv.cd);
    }
    // Los tiefling la lanzan una vez al día sin gastar espacio; después, con el más alto.
    const represion = nivelesPara(this.f, "represion_infernal");
    if (this.f.pg > 0 && this.puede("represion_infernal") && represion.length) {
      const g = this.pagar(conjuro("represion_infernal")!, represion.includes(0) ? 0 : represion.at(-1)!);
      this.reaccionUsada = true;
      const dd = this.dados(`${1 + g}d10`);
      const real = this.danar(e, this.salvaEnemigo(e, "des", cdConjuros(this.f)) ? Math.floor(dd / 2) : dd, "fuego");
      this.suceso(`Represión infernal: ${real} de daño a ${e.nombre}.`, "bueno");
      this.hecho(`${e.nombre} arde en llamas infernales por haber herido a ${n}.`);
    } else if (this.f.pg > 0 && this.f.linaje === "tormenta" && this.puede("gigante_tormenta") && usosQuedan(this.f, "gigante") > 0) {
      this.reaccionUsada = true;
      this.gastar("gigante");
      this.suceso(`El trueno responde: ${this.danar(e, this.dados("1d8"), "trueno")} de daño a ${e.nombre}.`, "bueno");
    }
  }

  /** Reacción disponible: las que cuestan algo solo si el jugador las ha activado. */
  private puede(id: string): boolean {
    if (this.reaccionUsada || this.f.condiciones.some((c) => condicion(c)?.incapacita)) return false;
    return REACCIONES_GRATIS.includes(id) || (this.ctx.reacciones ?? []).includes(id);
  }
}

const sinMod = (a: Ataque): string => (a.modCar > 0 ? a.dano.replace(/[+-]\d+$/, "") : a.dano);

/** Segunda arma ligera, si lleva dos: el golpe extra con la acción adicional. */
export function segundaArma(f: Ficha5e): Ataque | null {
  if (f.forma || escudoPuesto(f)) return null;
  const ligeras = ataques(f).filter((a) => a.ligera && !a.distancia);
  const principal = ligeras.find((a) => a.equipada);
  if (!principal) return null;
  const varias = (f.inventario[Number(principal.id.slice(5))]?.cantidad ?? 1) > 1;
  return ligeras.find((a) => a.id !== principal.id) ?? (varias ? principal : null);
}

export const mejorHuida = (f: Ficha5e): "atletismo" | "acrobacias" => {
  const t = (car: "fue" | "des", h: "atletismo" | "acrobacias") => modDe(f, car) + (f.pericias.includes(h) ? 2 : f.competencias.includes(h) ? 1 : 0) * competencia(f);
  return t("des", "acrobacias") > t("fue", "atletismo") ? "acrobacias" : "atletismo";
};

/** Cómo se ve a un enemigo según lo que le queda. */
export function salud(e: Pick<Enemigo, "pg" | "pgMax">): string {
  const r = e.pg / e.pgMax;
  return r >= 1 ? "ileso" : r > 0.75 ? "con rasguños" : r > 0.5 ? "herido" : r > 0.25 ? "malherido" : "a punto de caer";
}

export { NOMBRE_CAR, dadoMarcial };
