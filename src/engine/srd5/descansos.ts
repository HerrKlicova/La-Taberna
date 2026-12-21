import { clase } from "./datos/clases.js";
import { ErrorReglas, espacios, modDe, rasgosDe, siemprePreparados, tieneEspecial, tieneRasgo, usosQuedan } from "./ficha.js";
import { Combatiente } from "./combate.js";

// Descansos cortos y largos.

export class Descansante extends Combatiente {
  descansoCorto(): void {
    this.permitir();
    const n = this.ctx.nombre;
    const con = modDe(this.f, "con");
    const medio = this.dadoGolpe / 2 + 0.5 + con;
    let curado = 0;
    let dados = 0;
    // Gasta dados de golpe mientras falte al menos la mitad de lo que suele curar uno.
    while (this.f.dadosGolpe > 0 && this.f.pgMax - this.f.pg - curado >= Math.max(1, medio / 2)) {
      curado += Math.max(1, this.dados(`1d${this.dadoGolpe}`) + con);
      this.f.dadosGolpe -= 1;
      dados += 1;
    }
    if (dados) this.curar(curado, `Descanso corto, ${dados} ${dados === 1 ? "dado" : "dados"} de golpe`);
    else this.suceso("Descanso corto.", "bueno");
    for (const r of rasgosDe(this.f)) {
      if (!this.f.gastados[r.id]) continue;
      if (r.recupera === "corto" || (r.id === "inspiracion_bardica" && tieneRasgo(this.f, "fuente_inspiracion"))) this.f.gastados[r.id] = 0;
      if (r.recupera === "corto1") this.f.gastados[r.id]! -= 1;
    }
    delete this.f.gastados.subidon;
    if (clase(this.f.clase).conjuros?.tipo === "pacto") this.f.espaciosGastados = [0, 0, 0];
    if (tieneRasgo(this.f, "recuperacion_arcana") && usosQuedan(this.f, "recuperacion_arcana") > 0) {
      let puntos = Math.ceil(this.f.nivel / 2);
      let algo = false;
      for (const e of [...espacios(this.f)].reverse()) {
        while (puntos >= e.nivel && this.f.espaciosGastados[e.nivel - 1]! > 0) {
          this.f.espaciosGastados[e.nivel - 1]! -= 1;
          puntos -= e.nivel;
          algo = true;
        }
      }
      if (algo) {
        this.gastar("recuperacion_arcana");
        this.suceso("Recuperación arcana: recupera espacios de conjuro.", "bueno");
      }
    }
    if (tieneRasgo(this.f, "restablecer_hechiceria") && usosQuedan(this.f, "restablecer_hechiceria") > 0 && (this.f.gastados.puntos_hechiceria ?? 0) > 0) {
      this.gastar("restablecer_hechiceria");
      this.f.gastados.puntos_hechiceria = Math.max(0, this.f.gastados.puntos_hechiceria! - 2);
    }
    this.volverDeForma();
    this.hecho(`${n} descansa una hora, se venda y recupera el aliento. Si el sitio no es seguro, algo puede ocurrir al terminar.`);
  }

  descansoLargo(): void {
    this.permitir();
    if (this.f.descansado) throw new ErrorReglas("Solo se puede hacer un descanso largo al día. Espera a la próxima noche.");
    for (const e of [...this.f.efectos]) this.quitarEfecto(e.id);
    this.f.forma = null;
    this.f.condiciones = this.f.condiciones.filter((c) => c === "petrificado");
    this.f.pg = this.f.pgMax;
    this.f.pgTemporales = 0;
    this.f.dadosGolpe = this.f.nivel;
    this.f.espaciosGastados = [0, 0, 0];
    this.f.gastados = {};
    this.f.siempre = siemprePreparados(this.f);
    if (tieneEspecial(this.f, "ingenioso")) this.f.inspiracion = true;
    this.f.descansado = true;
    this.suceso("Descanso largo: recupera toda la vida, los conjuros y los usos de sus rasgos.", "bueno");
    this.hecho(`${this.ctx.nombre} duerme ocho horas y despierta con las fuerzas recuperadas. Cuenta la noche en una o dos frases y lo que encuentra al despertar.`);
  }

  private permitir(): void {
    if (this.f.combate) throw new ErrorReglas("No se puede descansar en mitad de un combate.");
    if (this.f.muerte || this.f.muerto) throw new ErrorReglas("Ahora mismo no puede descansar.");
  }
}
