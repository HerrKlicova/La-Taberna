import { conjuro, type Conjuro } from "./datos/conjuros.js";
import { NOMBRE_DANO, NOMBRE_HAB, type TipoDano } from "./datos/base.js";
import { CONSUMIBLES } from "./datos/equipo.js";
import { monstruo } from "./datos/monstruos.js";
import { armaduraPuesta, ataques, conjurosListos, escudoPuesto, golpesPorAtaque, nivelesPara, sabeLlevar, tieneEfecto, tieneEspecial, tieneRasgo, usosQuedan, type Ficha5e } from "./ficha.js";
import { esCastigo } from "./conjurar.js";
import { formasDisponibles, mejorHuida, segundaArma, type TipoAccion, type TipoAdicional } from "./combate.js";

// Qué puede hacer el personaje ahora mismo. Lo usa la web para pintar los
// botones de combate; solo ofrece lo que las reglas van a aceptar.

export interface Boton<T extends string> {
  tipo: T;
  ref: string | null;
  nombre: string;
  detalle: string;
  /** Se elige a qué enemigo va. */
  objetivo: boolean;
  /** Niveles de espacio con los que se puede lanzar; 0, sin gastar. */
  niveles?: number[];
  /** Solo sirve si la acción principal es un ataque. */
  conAtaque?: boolean;
  grupo: "ataque" | "conjuro" | "rasgo" | "otra";
}
export interface Extra {
  id: string;
  nombre: string;
  detalle: string;
  /** Con qué acción tiene sentido. */
  con: "ataque" | "conjuro" | "todo";
}
export interface Menu {
  acciones: Boton<TipoAccion>[];
  adicionales: Boton<TipoAdicional>[];
  extras: Extra[];
  reacciones: Extra[];
}

const usos = (n: number) => `${n} ${n === 1 ? "uso" : "usos"}`;

/** Por qué no puede lanzar conjuros ahora, o "" si puede. */
export function impideConjuros(f: Ficha5e): string {
  if (f.forma) return "Con forma de animal no puedes lanzar conjuros.";
  if (tieneEfecto(f, "furia")) return "En furia no puedes lanzar conjuros.";
  if (!sabeLlevar(f)) return "Con una armadura que no dominas no puedes lanzar conjuros.";
  return "";
}

const danoTexto = (dano: string, tipo: TipoDano) => `${dano} ${NOMBRE_DANO[tipo]}`;
const vaContra = (c: Conjuro): boolean => ["ataque", "salvacion", "dardos"].includes(c.mec?.t ?? "") || ["marca_cazador", "maleficio"].includes(c.id);

/** Lanzarlo otra vez solo gastaría el espacio. */
const yaActivo = (f: Ficha5e, c: Conjuro): boolean => {
  const efecto = c.id === "marca_cazador" ? "marca" : c.id === "maleficio" ? "maleficio" : c.mec?.t === "efecto" ? c.mec.efecto : null;
  return !!efecto && !!tieneEfecto(f, efecto);
};

export function menuCombate(f: Ficha5e): Menu {
  const acciones: Boton<TipoAccion>[] = [];
  const adicionales: Boton<TipoAdicional>[] = [];
  const extras: Extra[] = [];
  const reacciones: Extra[] = [];
  const quedan = (id: string) => usosQuedan(f, id);
  const accion = (tipo: TipoAccion, nombre: string, detalle: string, o: Partial<Boton<TipoAccion>> = {}) => acciones.push({ tipo, ref: null, nombre, detalle, objetivo: false, grupo: "otra", ...o });
  const adicional = (tipo: TipoAdicional, nombre: string, detalle: string, o: Partial<Boton<TipoAdicional>> = {}) => adicionales.push({ tipo, ref: null, nombre, detalle, objetivo: false, grupo: "rasgo", ...o });

  const golpes = golpesPorAtaque(f) + (tieneEfecto(f, "acelerado") ? 1 : 0);
  for (const a of ataques(f)) {
    const signo = a.bono >= 0 ? `+${a.bono}` : `−${-a.bono}`;
    accion("ataque", a.nombre, `${signo} al ataque, ${danoTexto(a.dano, a.tipo)}${golpes > 1 && !f.forma ? `, ${golpes} golpes` : ""}`, { ref: a.id, objetivo: true, grupo: "ataque" });
  }

  if (!impideConjuros(f)) {
    const lista = conjurosListos(f)
      .map((id) => conjuro(id)!)
      .filter((c) => c && nivelesPara(f, c.id).length > 0 && !yaActivo(f, c))
      // Primero lo que cambia una pelea; después, lo que solo cuenta la historia.
      .sort((a, b) => Number(!a.mec) - Number(!b.mec) || a.nivel - b.nivel);
    for (const c of lista) {
      const b = { ref: c.id, objetivo: vaContra(c), niveles: nivelesPara(f, c.id), grupo: "conjuro" as const };
      if (c.tiempo === "accion") accion("conjuro", c.nombre, c.texto, b);
      if (c.tiempo === "adicional") adicional("conjuro", c.nombre, c.texto, { ...b, ...(esCastigo(c.id) ? { conAtaque: true, objetivo: false } : {}) });
    }
    // Marca y maleficio pasan gratis a otro enemigo cuando cae el primero.
    for (const [id, efecto] of [["marca_cazador", "marca"], ["maleficio", "maleficio"]] as const) {
      const e = tieneEfecto(f, efecto);
      if (e && f.combate && !f.combate.enemigos.some((x) => x.estado === "vivo" && x.id === e.objetivo)) adicional("conjuro", `Pasar ${conjuro(id)!.nombre} a otro`, "No gasta nada", { ref: id, objetivo: true, niveles: [0], grupo: "conjuro" });
    }
    if (nivelesPara(f, "escudo").length) reacciones.push({ id: "escudo", nombre: "Escudo", detalle: "+5 a la CA contra un golpe que iba a entrar. Gasta un espacio.", con: "todo" });
    if (nivelesPara(f, "represion_infernal").length) reacciones.push({ id: "represion_infernal", nombre: "Represión infernal", detalle: nivelesPara(f, "represion_infernal").includes(0) ? "Quien te hiere arde: 2d10. Tienes un uso gratis." : "Quien te hiere arde: 2d10 o más. Gasta tu espacio más alto.", con: "todo" });
  }

  if (tieneEspecial(f, "aliento") && quedan("aliento")) accion("aliento", "Ataque de aliento", `${f.nivel >= 5 ? "2d10" : "1d10"} a varios enemigos, ${usos(quedan("aliento"))}`, { grupo: "rasgo" });
  if (tieneRasgo(f, "canalizar") && quedan("canalizar") && f.clase === "clerigo") {
    const u = usos(quedan("canalizar"));
    accion("chispa_danar", "Chispa divina", `1d8 + Sabiduría de daño radiante, ${u}`, { objetivo: true, grupo: "rasgo" });
    if (f.pg < f.pgMax) accion("chispa_curar", "Chispa divina sobre ti", `Recuperas 1d8 + Sabiduría, ${u}`, { grupo: "rasgo" });
    if (f.combate?.enemigos.some((e) => e.estado === "vivo" && monstruo(e.perfil)?.tipo === "muerto_viviente")) accion("expulsar", "Expulsar muertos vivientes", `Huyen si fallan su salvación, ${u}`, { grupo: "rasgo" });
    if (tieneRasgo(f, "preservar_vida") && f.pg < f.pgMax / 2) accion("preservar_vida", "Preservar la vida", `Recuperas hasta la mitad de tu vida, ${u}`, { grupo: "rasgo" });
  }
  if (tieneRasgo(f, "ayuda_tierra") && quedan("forma_salvaje")) accion("ayuda_tierra", "Ayuda de la tierra", `2d6 a varios enemigos y 2d6 de curación, ${usos(quedan("forma_salvaje"))}`, { grupo: "rasgo" });

  accion("esquivar", "Esquivar", "Te atacan con desventaja hasta tu próximo turno");
  accion("esconderse", "Esconderte", "Prueba de Sigilo; si sale, atacas con ventaja");
  accion("huir", "Huir", `Prueba de ${NOMBRE_HAB[mejorHuida(f)]} para salir del combate`);

  const segunda = segundaArma(f);
  if (segunda) adicional("segunda_arma", `Golpear también con ${segunda.nombre.toLocaleLowerCase("es")}`, f.estilo === "dos_armas" ? segunda.dano : "Sin sumar tu modificador al daño", { objetivo: true, conAtaque: true, grupo: "ataque" });
  const sinArmar = !armaduraPuesta(f) && !escudoPuesto(f) && !f.forma;
  if (tieneRasgo(f, "artes_marciales") && sinArmar) {
    adicional("golpe_marcial", "Un golpe más", "Con el puño, el codo o la rodilla", { objetivo: true, grupo: "ataque" });
    if (tieneRasgo(f, "rafaga") && quedan("concentracion")) adicional("rafaga", "Ráfaga de golpes", `Dos golpes más, gasta 1 de ${quedan("concentracion")} puntos`, { objetivo: true, grupo: "ataque" });
  }
  if (tieneRasgo(f, "defensa_paciente") && quedan("concentracion")) adicional("defensa_paciente", "Defensa paciente", `Esquivas además de actuar, gasta 1 de ${quedan("concentracion")} puntos`);
  if (tieneRasgo(f, "furia") && quedan("furia") && !tieneEfecto(f, "furia")) adicional("furia", "Entrar en furia", `Resistes los golpes y pegas más fuerte, ${usos(quedan("furia"))}`);
  if (tieneRasgo(f, "accion_astuta")) adicional("esconderse", "Esconderte", "Prueba de Sigilo; si sale, atacas con ventaja");
  if (tieneRasgo(f, "punteria")) adicional("punteria", "Puntería firme", "Tu próximo ataque tiene ventaja");
  if (tieneRasgo(f, "hechiceria_innata") && quedan("hechiceria_innata") && !tieneEfecto(f, "hechiceria")) adicional("hechiceria", "Hechicería innata", `Tus conjuros atacan con ventaja, ${usos(quedan("hechiceria_innata"))}`);
  adicionales.push(...menuCuidados(f));
  if (tieneRasgo(f, "forma_salvaje") && quedan("forma_salvaje") && !f.forma)
    for (const id of formasDisponibles(f.nivel)) adicional("forma_salvaje", `Convertirte en ${monstruo(id)!.nombre.toLocaleLowerCase("es")}`, `CA ${monstruo(id)!.ca}, ${usos(quedan("forma_salvaje"))}`, { ref: id });
  if (tieneEspecial(f, "subidon") && quedan("subidon")) adicional("subidon", "Subidón de adrenalina", `Puntos de golpe temporales, ${usos(quedan("subidon"))}`);

  if (tieneRasgo(f, "temerario")) extras.push({ id: "temerario", nombre: "Ataque temerario", detalle: "Atacas con ventaja, pero también te atacan con ventaja", con: "ataque" });
  if (tieneRasgo(f, "oleada") && quedan("oleada")) extras.push({ id: "oleada", nombre: "Oleada de acción", detalle: "Atacas otra vez", con: "todo" });
  if (tieneRasgo(f, "canalizar_paladin") && quedan("canalizar_paladin") && !tieneEfecto(f, "arma_sagrada")) extras.push({ id: "arma_sagrada", nombre: "Arma sagrada", detalle: "Sumas tu Carisma a los ataques durante el combate", con: "ataque" });
  if (tieneRasgo(f, "golpe_aturdidor") && quedan("concentracion")) extras.push({ id: "golpe_aturdidor", nombre: "Golpe aturdidor", detalle: "El enemigo puede quedar aturdido, gasta 1 punto", con: "ataque" });
  if (tieneRasgo(f, "golpe_astuto")) extras.push({ id: "golpe_astuto", nombre: "Golpe astuto", detalle: "Cambias 1d6 de ataque furtivo por derribarlo", con: "ataque" });
  if (tieneRasgo(f, "potenciar") && quedan("puntos_hechiceria") >= 1) extras.push({ id: "potenciar", nombre: "Potenciar", detalle: "Repites los dados de daño bajos, 1 punto", con: "conjuro" });
  if (tieneRasgo(f, "intensificar") && quedan("puntos_hechiceria") >= 2) extras.push({ id: "intensificar", nombre: "Intensificar", detalle: "El objetivo se resiste con desventaja, 2 puntos", con: "conjuro" });
  if (["fuego", "escarcha", "colinas"].includes(f.linaje ?? "") && f.especie === "goliat" && quedan("gigante")) extras.push({ id: "gigante", nombre: "Don del gigante", detalle: `${{ fuego: "1d10 más de fuego", escarcha: "1d6 más de frío", colinas: "Lo derribas" }[f.linaje!]} si aciertas`, con: "ataque" });
  extras.push({ id: "perdonar", nombre: "Sin matar", detalle: "Si cae, lo dejas inconsciente", con: "ataque" });

  if (tieneRasgo(f, "palabras_cortantes") && quedan("inspiracion_bardica")) reacciones.push({ id: "palabras_cortantes", nombre: "Palabras cortantes", detalle: "Restas 1d6 al ataque que iba a darte. Gasta una inspiración.", con: "todo" });
  if (f.especie === "goliat" && f.linaje === "piedra" && quedan("gigante")) reacciones.push({ id: "gigante_piedra", nombre: "Piel de piedra", detalle: "Reduces el daño de un golpe.", con: "todo" });
  if (f.especie === "goliat" && f.linaje === "tormenta" && quedan("gigante")) reacciones.push({ id: "gigante_tormenta", nombre: "Trueno de respuesta", detalle: "Quien te hiere sufre 1d8.", con: "todo" });
  return { acciones, adicionales, extras, reacciones };
}

/** Formas de curarse que no gastan la acción: valen también fuera de combate. */
export function menuCuidados(f: Ficha5e): Boton<TipoAdicional>[] {
  if (f.pg >= f.pgMax || f.muerte || f.muerto) return [];
  const r: Boton<TipoAdicional>[] = [];
  const poner = (tipo: TipoAdicional, nombre: string, detalle: string) => r.push({ tipo, ref: null, nombre, detalle, objetivo: false, grupo: "rasgo" });
  if (tieneRasgo(f, "tomar_aliento") && usosQuedan(f, "tomar_aliento")) poner("tomar_aliento", "Tomar aliento", `Recuperas 1d10+${f.nivel}, ${usos(usosQuedan(f, "tomar_aliento"))}`);
  if (tieneRasgo(f, "imponer_manos") && usosQuedan(f, "imponer_manos")) poner("imponer_manos", "Imponer las manos", `Hasta ${usosQuedan(f, "imponer_manos")} puntos de golpe`);
  const pocion = f.inventario.find((o) => o.tipo === "consumible" && CONSUMIBLES.some((c) => c.id === o.ref));
  if (pocion) poner("pocion", `Beber una ${pocion.nombre.toLocaleLowerCase("es")}`, `Recuperas ${CONSUMIBLES.find((c) => c.id === pocion.ref)!.cura}. Te quedan ${pocion.cantidad}`);
  return r;
}
