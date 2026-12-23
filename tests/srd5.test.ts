import { describe, expect, it } from "vitest";
import { rngConSemilla, rngFijo } from "../src/engine/rng";
import type { ContextoSistema } from "../src/engine/tipos";
import { srd5 } from "../src/engine/srd5";
import { formasDisponibles, segundaArma, type TipoAccion, type TipoAdicional } from "../src/engine/srd5/combate";
import { CLASES } from "../src/engine/srd5/datos/clases";
import { conjuro, CONJUROS } from "../src/engine/srd5/datos/conjuros";
import { reconocer } from "../src/engine/srd5/datos/equipo";
import { MONSTRUOS } from "../src/engine/srd5/datos/monstruos";
import { ESPECIES, TRASFONDOS } from "../src/engine/srd5/datos/origenes";
import { ataques, claseArmadura, conjurosListos, crearFicha, espacios, esquemaFicha, habilidad, nivelesPara, salvacion, subirNivel, type Ficha5e } from "../src/engine/srd5/ficha";
import type { Intencion } from "../src/engine/srd5/intencion";
import { dadosSensatos } from "../src/engine/srd5/salida";
import type { Mecanica, Tirada } from "../src/engine/srd5/tiradas";

const ctx = (o: Partial<ContextoSistema> = {}): ContextoSistema => ({ nombre: "Ilse", letalidad: "media", ...o });
const ficha = (o: Record<string, unknown> = {}): Ficha5e => crearFicha({ clase: "guerrero", especie: "orco", trasfondo: "soldado", ...o });
const nivel = (f: Ficha5e, n: number): Ficha5e => {
  let x = f;
  while (x.nivel < n) x = subirNivel(x, {});
  return x;
};
const tiradas = (m: Mecanica[]): Tirada[] => m.filter((x): x is Tirada => x.clase === "tirada");
const jugar = (f: Ficha5e, i: Intencion, valores: number[] | number, c = ctx()) => srd5.resolver(f, i, c, Array.isArray(valores) ? rngFijo(valores) : rngConSemilla(valores), () => {});
const prueba = (que: string, cd: number, extra = {}) => ({ tipo: "prueba", prueba: { que, cd, motivo: "", persona: null, ventaja: 0, razon: "", ...extra } }) as Intencion;
const accion = (tipo: TipoAccion | null, extra = {}, adicional: { tipo: TipoAdicional } | null = null, libres: string[] = [], enemigos: { nombre: string; perfil: string }[] = []): Intencion =>
  ({ tipo: "maniobra", maniobra: { accion: tipo && { tipo, ref: null, objetivo: null, nivel: null, ...extra }, adicional: adicional && { ref: null, objetivo: null, nivel: null, ...adicional }, libres }, enemigos, sorpresa: false }) as Intencion;

describe("datos", () => {
  it("los conjuros recomendados y de subclase existen", () => {
    for (const c of CLASES) for (const id of [...(c.conjuros?.recomendados ?? []), ...(c.conjuros?.trucosRecomendados ?? []), ...Object.values(c.subclase.conjuros ?? {}).flat()]) expect(conjuro(id), `${c.id}: ${id}`).toBeDefined();
    expect(new Set(CONJUROS.map((c) => c.id)).size).toBe(CONJUROS.length);
  });
  it("cada criatura puede atacar", () => {
    for (const m of MONSTRUOS) for (const t of m.turnos) for (const a of t) expect(m.ataques[a], `${m.id}.${a}`).toBeDefined();
  });
  it("reconoce armas por su nombre", () => {
    expect(reconocer("Espada larga de mi madre")?.id).toBe("espada_larga");
    expect(reconocer("Arco corto viejo")?.id).toBe("arco_corto");
    expect(reconocer("Carta sellada")).toBeNull();
  });
});

describe("conjuros largos", () => {
  const mago = crearFicha({ clase: "mago", especie: "gnomo", trasfondo: "erudito", conjuros: ["identificar"] });
  const lanza = { tipo: "conjuro" as const, ref: "identificar", objetivo: null, nivel: null };
  it("se lanzan con calma, pero no en combate", () => {
    const r = jugar(mago, accion("conjuro", lanza), 1);
    expect(r.hechos.join(" ")).toContain("Identificar");
    expect(espacios(r.ficha)[0]!.quedan).toBe(2); // como ritual no gasta espacio
    expect(() => jugar(mago, accion("conjuro", lanza, null, [], [{ nombre: "Lobo", perfil: "lobo" }]), 1)).toThrow();
  });
});

describe("creación de personaje", () => {
  it("toda combinación de clase, especie y trasfondo da una ficha válida", () => {
    for (const c of CLASES) for (const e of ESPECIES) for (const t of TRASFONDOS) for (const l of e.linajes?.opciones ?? [null]) {
      const f = crearFicha({ clase: c.id, especie: e.id, trasfondo: t.id, linaje: l?.id ?? null });
      expect(() => esquemaFicha.parse(f)).not.toThrow();
      expect(new Set(f.competencias).size).toBe(f.competencias.length);
      expect(ataques(f)[0]!.bono).toBeGreaterThanOrEqual(1);
    }
  });
  it("un guerrero de nivel 1 tiene los números del reglamento", () => {
    const f = ficha({ especie: "goliat" });
    expect(f.caracteristicas).toMatchObject({ fue: 17, con: 15, des: 13 });
    expect(f.pgMax).toBe(12);
    expect(claseArmadura(f).total).toBe(17); // cota de malla 16 + estilo de defensa
    expect(habilidad(f, "atletismo").total).toBe(5);
    expect(salvacion(f, "con").total).toBe(4);
    const espadon = ataques(f)[0]!;
    expect(espadon).toMatchObject({ nombre: "Espadón", bono: 5, dano: "2d6+3" });
  });
  it("rechaza un reparto que no es la matriz", () => {
    expect(() => ficha({ caracteristicas: { fue: 18, des: 18, con: 18, int: 8, sab: 8, car: 8 } })).toThrow(/Reparte/);
  });
  it("sube de 1 a 5 en todas las clases con la vida y los espacios que tocan", () => {
    for (const c of CLASES) {
      const f = nivel(ficha({ clase: c.id }), 5);
      expect(f.nivel).toBe(5);
      expect(f.dadosGolpe).toBe(5);
      if (c.conjuros) expect(f.preparados.length).toBe(c.conjuros.preparados[5]);
    }
    expect(espacios(nivel(ficha({ clase: "mago" }), 5)).map((e) => e.max)).toEqual([4, 3, 2]);
    expect(espacios(nivel(ficha({ clase: "brujo" }), 5)).filter((e) => e.max).map((e) => [e.nivel, e.max])).toEqual([[3, 2]]);
  });
});

describe("pruebas y salvaciones", () => {
  it("suma característica y competencia contra la CD", () => {
    const r = jugar(ficha(), prueba("atletismo", 15), [10]);
    const t = tiradas(r.mecanica)[0]!;
    expect(t).toMatchObject({ d20: 10, total: 15, objetivo: 15, grado: "exito", descartado: null });
    expect(r.hechos[0]).toContain("LO CONSIGUE");
  });
  it("un 20 natural no basta si el total no llega", () => {
    expect(tiradas(jugar(ficha(), prueba("arcanos", 25), [20]).mecanica)[0]!.grado).toBe("fallo");
  });
  it("quien te aprecia da ventaja y quien te odia, desventaja", () => {
    const amiga = jugar(ficha(), prueba("persuasion", 10, { persona: "Brenna" }), [3, 15], ctx({ confianza: () => 40 }));
    expect(tiradas(amiga.mecanica)[0]).toMatchObject({ d20: 15, descartado: 3, ventaja: 1 });
    const enemiga = jugar(ficha(), prueba("persuasion", 10, { persona: "Brenna" }), [3, 15], ctx({ confianza: () => -40 }));
    expect(tiradas(enemiga.mecanica)[0]).toMatchObject({ d20: 3, ventaja: -1 });
  });
  it("la inspiración repite una tirada fallida y se gasta", () => {
    const f = ficha({ especie: "humano" });
    const r = jugar(f, prueba("percepcion", 10), [2, 18], ctx({ inspiracion: true }));
    expect(tiradas(r.mecanica)[0]).toMatchObject({ d20: 18, grado: "exito" });
    expect(r.ficha.inspiracion).toBe(false);
    expect(f.inspiracion).toBe(true);
  });
  it("un mediano repite el 1", () => {
    expect(tiradas(jugar(ficha({ especie: "mediano" }), prueba("percepcion", 10), [1, 17]).mecanica)[0]!.d20).toBe(17);
  });
  it("la salvación pendiente se tira en el turno siguiente", () => {
    const s = srd5.aplicarSalida(ficha(), { peligro: { caracteristica: "des", dificultad: "media", causa: "el suelo cede", dano: "2d6", dano_tipo: "contundente", mitad: true, condicion: "derribado" } }, ctx(), rngConSemilla(1), () => {});
    expect(s.ficha.salvacion?.cd).toBe(15);
    const i = srd5.forzada(s.ficha)!;
    expect(i.tipo).toBe("salvacion");
    const r = jugar(s.ficha, i, [2, 3, 3]);
    expect(r.ficha.salvacion).toBeNull();
    expect(r.ficha.pg).toBe(s.ficha.pg - 6);
    expect(r.ficha.condiciones).toContain("derribado");
  });
});

describe("combate", () => {
  const lobo = [{ nombre: "Lobo", perfil: "lobo" }];
  it("tira iniciativa y ataque con dado, y el crítico dobla los dados", () => {
    // Iniciativa del lobo 1, del personaje 15, ataque 20, daño 4 dados y otra vez por atacante salvaje, y el lobo falla con un 2.
    const r = jugar(ficha(), accion("ataque", {}, null, [], lobo), [1, 15, 20, 1, 1, 1, 1, 1, 1, 1, 1, 2]);
    expect(tiradas(r.mecanica).map((t) => t.tipo)).toEqual(["iniciativa", "ataque"]);
    const a = tiradas(r.mecanica)[1]!;
    expect(a.grado).toBe("critico");
    expect(a.dano!.total).toBe(7);
    expect(r.ficha.combate!.enemigos[0]!.pg).toBe(4);
  });
  it("vencer da la experiencia de la criatura y cierra el combate", () => {
    const r = jugar(ficha(), accion("ataque", {}, null, [], lobo), [1, 15, 18, 6, 6, 1, 1]);
    expect(r.ficha.combate).toBeNull();
    expect(r.ficha.px).toBe(50);
    expect(r.hechos.join(" ")).toContain("muere");
  });
  it("a 0 puntos con letalidad media se juega la vida; con baja, despierta", () => {
    const f = { ...ficha({ especie: "enano" }), pg: 1 };
    const cae = (l: "baja" | "media") => jugar(f, accion("esquivar", {}, null, [], [{ nombre: "Ogro", perfil: "ogro" }]), [20, 1, 20, 1, 1, 1, 1], ctx({ letalidad: l }));
    const media = cae("media");
    expect(media.ficha.muerte).toMatchObject({ exitos: 0, fallos: 0 });
    expect(srd5.forzada(media.ficha)?.tipo).toBe("muerte");
    const salvado = jugar(media.ficha, { tipo: "muerte" }, [12, 5, 13, 14]);
    expect(salvado.ficha).toMatchObject({ pg: 1, muerte: null, combate: null, muerto: false });
    const muerto = jugar(media.ficha, { tipo: "muerte" }, [1, 5]);
    expect(muerto.ficha.muerto).toBe(true);
    expect(() => srd5.forzada(muerto.ficha)).toThrow(/terminado/);
    expect(cae("baja").ficha).toMatchObject({ pg: 1, combate: null, muerte: null });
  });
  it("un orco aguanta en pie una vez al día", () => {
    const f = { ...ficha(), pg: 3 };
    const r = jugar(f, accion("nada", {}, null, [], [{ nombre: "Ogro", perfil: "ogro" }]), [20, 1, 19, 1, 1, 15, 3, 3]);
    expect(r.ficha.gastados.aguante).toBe(1);
  });
  it("solo un espacio de conjuro por turno, y sin espacios no hay conjuro", () => {
    let f = ficha({ clase: "clerigo" });
    f = srd5.aplicarSalida(f, { enemigos_nuevos: lobo }, ctx(), rngConSemilla(3), () => {}).ficha;
    expect(() => jugar(f, accion("conjuro", { ref: "saeta_guia" }, { tipo: "conjuro", ref: "escudo_fe" } as never), 1)).toThrow(/un espacio/);
    f.espaciosGastados = [2, 0, 0];
    expect(() => jugar(f, accion("conjuro", { ref: "saeta_guia" }), 1)).toThrow(/espacios/);
  });
  it("el pícaro escondido hace ataque furtivo", () => {
    let f = nivel(ficha({ clase: "picaro", trasfondo: "criminal", especie: "goliat" }), 2);
    f = srd5.aplicarSalida(f, { enemigos_nuevos: lobo }, ctx(), rngFijo([1]), () => {}).ficha;
    const r = jugar(f, accion("ataque", {}, { tipo: "esconderse" }), [15, 18, 10, 14, 2, 2, 2]);
    const a = tiradas(r.mecanica).find((t) => t.tipo === "ataque")!;
    expect(a.ventaja).toBe(1);
    expect(a.notas.join()).toContain("Ataque furtivo");
  });

  it("aguanta miles de rondas al azar con todas las clases y niveles", () => {
    const adicionales: (TipoAdicional | null)[] = [null, "segunda_arma", "golpe_marcial", "rafaga", "furia", "tomar_aliento", "imponer_manos", "hechiceria", "forma_salvaje", "esconderse", "punteria", "pocion", "subidon", "conjuro", "defensa_paciente"];
    const principales: TipoAccion[] = ["ataque", "ataque", "ataque", "conjuro", "conjuro", "esquivar", "huir", "aliento", "expulsar", "chispa_danar", "ayuda_tierra", "preservar_vida", "prueba"];
    let rondas = 0;
    let rechazos = 0;
    const tipos = new Set<string>();
    for (const c of CLASES) for (let n = 1; n <= 5; n++) for (let s = 0; s < 40; s++) {
      const g = rngConSemilla(s * 1000 + n);
      const e = ESPECIES[g.dado(ESPECIES.length) - 1]!;
      let f = nivel(crearFicha({ clase: c.id, especie: e.id, linaje: e.linajes?.opciones[g.dado(e.linajes.opciones.length) - 1]?.id ?? null, trasfondo: TRASFONDOS[g.dado(4) - 1]!.id }), n);
      const letalidad = (["baja", "media", "alta"] as const)[g.dado(3) - 1]!;
      const enemigos = Array.from({ length: g.dado(3) }, (_, i) => ({ nombre: `E${i}`, perfil: MONSTRUOS[g.dado(MONSTRUOS.length) - 1]!.id }));
      f = srd5.aplicarSalida(f, { enemigos_nuevos: enemigos, sorpresa: "personaje" }, ctx({ letalidad }), g, () => {}).ficha;
      for (let k = 0; k < 12 && f.combate && !f.muerto; k++) {
        const pick = <T,>(l: readonly T[]): T => l[g.dado(l.length) - 1]!;
        const deTiempo = (t: string) => conjurosListos(f).filter((id) => conjuro(id)!.tiempo === t);
        const a = pick(principales);
        const b = pick(adicionales);
        const i = srd5.forzada(f) ?? accion(a, { ref: a === "conjuro" ? pick(deTiempo("accion").concat("luz")) : a === "prueba" ? "atletismo" : null, objetivo: `e${g.dado(3)}` }, b && ({ tipo: b, ref: b === "conjuro" ? pick(deTiempo("adicional").concat("marca_cazador")) : b === "forma_salvaje" ? pick(formasDisponibles(n)) : null } as never), ["temerario", "oleada", "potenciar", "intensificar", "golpe_aturdidor", "golpe_astuto", "arma_sagrada", "gigante"]);
        try {
          const r = srd5.resolver(f, i, ctx({ letalidad, inspiracion: true, reacciones: ["escudo", "represion_infernal", "palabras_cortantes", "gigante_piedra", "gigante_tormenta"] }), g, () => {});
          f = esquemaFicha.parse(r.ficha);
          r.mecanica.forEach((m) => tipos.add(m.clase === "tirada" ? m.tipo : "suceso"));
          expect(f.pg).toBeLessThanOrEqual(f.pgMax);
          for (const e2 of f.efectos) if (e2.conc) expect(f.efectos.filter((x) => x.conc)).toHaveLength(1);
          for (const x of r.hechos) expect(x).not.toMatch(/undefined|NaN|null/);
          for (const m of r.mecanica) if (m.clase === "suceso") expect(m.texto).not.toMatch(/undefined|NaN|null/);
          rondas++;
        } catch (err) {
          if ((err as Error).constructor.name !== "ErrorReglas") throw err;
          rechazos++;
        }
      }
      expect(f.pg >= 0 && f.pgTemporales >= 0).toBe(true);
      for (const n2 of f.espaciosGastados) expect(n2).toBeGreaterThanOrEqual(0);
      for (const e2 of espacios(f)) expect(f.espaciosGastados[e2.nivel - 1]!).toBeLessThanOrEqual(e2.max);
    }
    expect(rondas).toBeGreaterThan(2000);
    expect(rechazos).toBeGreaterThan(0);
    expect([...tipos].sort()).toEqual(["ataque", "iniciativa", "muerte", "prueba", "salvacion", "suceso"]);
    // Son miles de rondas: en la máquina de GitHub puede pasar de los 5 segundos de serie.
  }, 30_000);
});

describe("descansos y conjuros", () => {
  it("el descanso largo lo recupera todo, una vez al día", () => {
    const f = { ...nivel(ficha({ clase: "mago" }), 3), pg: 2 };
    f.espaciosGastados = [4, 2, 0];
    const r = jugar(f, { tipo: "descanso", largo: true }, 1);
    expect(r.ficha).toMatchObject({ pg: f.pgMax, espaciosGastados: [0, 0, 0], descansado: true });
    expect(r.momento).toBe("amanecer");
    expect(() => jugar(r.ficha, { tipo: "descanso", largo: true }, 1)).toThrow(/al día/);
    expect(srd5.pasaElTiempo(r.ficha, "tarde", "noche").descansado).toBe(false);
  });
  it("el corto gasta dados de golpe y devuelve los espacios del brujo", () => {
    const f = { ...nivel(ficha({ clase: "brujo" }), 3), pg: 1 };
    f.espaciosGastados = [0, 2, 0];
    const r = jugar(f, { tipo: "descanso", largo: false }, 4);
    expect(r.ficha.pg).toBeGreaterThan(1);
    expect(r.ficha.dadosGolpe).toBeLessThan(3);
    expect(r.ficha.espaciosGastados).toEqual([0, 0, 0]);
  });
  it("un ritual no gasta espacio fuera de combate", () => {
    const f = ficha({ clase: "mago", conjuros: ["detectar_magia"] });
    expect(nivelesPara(f, "detectar_magia")[0]).toBe(0);
    const r = jugar(f, accion("conjuro", { ref: "detectar_magia" }), 1);
    expect(r.ficha.espaciosGastados).toEqual([0, 0, 0]);
  });
  it("dos dagas permiten un segundo golpe; con escudo, no", () => {
    expect(segundaArma(ficha({ clase: "picaro" }))).not.toBeNull();
    expect(segundaArma(ficha({ clase: "paladin" }))).toBeNull();
  });
});

describe("lo que propone el narrador", () => {
  it("aplica objetos, dinero y misiones con sus límites", () => {
    let f = ficha();
    const oro = f.cobre;
    let r = srd5.aplicarSalida(f, { objetos: [{ accion: "gana", nombre: "Llave de hierro", tipo: "objeto", detalle: "", cantidad: 1 }], oro: -0.04, misiones: [{ accion: "nueva", titulo: "El campanero", descripcion: "", objetivo: "Encontrarlo", nota: "", recompensa: "media" }] }, ctx(), rngConSemilla(1), () => {});
    f = r.ficha;
    expect(f.cobre).toBe(oro - 4);
    expect(f.inventario.some((o) => o.nombre === "Llave de hierro")).toBe(true);
    expect(f.misiones[0]!.xp).toBe(60);
    r = srd5.aplicarSalida(f, { oro: -9999, misiones: [{ accion: "completa", titulo: "el campanero" }] }, ctx(), rngConSemilla(1), () => {});
    expect(r.ficha.cobre).toBe(0);
    expect(r.ficha.px).toBe(60);
  });
  it("una respuesta vacía o con basura no rompe nada", () => {
    for (const s of [{}, { objetos: "x", oro: "no", misiones: [null, 3], peligro: null, enemigos_nuevos: [{ nombre: "", perfil: "?" }] }]) expect(srd5.aplicarSalida(ficha(), s as never, ctx(), rngConSemilla(1), () => {}).cambios).toEqual([]);
  });
  it("limita el daño disparatado", () => {
    expect(dadosSensatos("1d6", 1)).toBe("1d6");
    expect(dadosSensatos("20d12", 1)).toBe("3d6");
    expect(dadosSensatos("mucho", 1)).toBe("");
  });
  it("si se rinden todos, acaba el combate con su experiencia", () => {
    let f = srd5.aplicarSalida(ficha(), { enemigos_nuevos: [{ nombre: "Bandido", perfil: "bandido" }, { nombre: "Bandido", perfil: "bandido" }] }, ctx(), rngConSemilla(1), () => {}).ficha;
    expect(f.combate!.enemigos.map((e) => e.nombre)).toEqual(["Bandido", "Bandido 2"]);
    f = srd5.aplicarSalida(f, { enemigos_cambian: [{ nombre: "Bandido", como: "huye" }, { nombre: "Bandido 2", como: "se_rinde" }] }, ctx(), rngConSemilla(1), () => {}).ficha;
    expect(f.combate).toBeNull();
    expect(f.px).toBe(50);
  });
});

describe("cambios entre turnos", () => {
  it("equipar a dos manos guarda el escudo, y al revés", () => {
    const f = ficha();
    f.inventario = ["Mandoble", "Espada larga", "Escudo"].map((n) => ({ nombre: n, tipo: n === "Escudo" ? "armadura" : "arma", detalle: "", cantidad: 1, equipado: false, ref: { Mandoble: "espadon", "Espada larga": "espada_larga", Escudo: "escudo" }[n]! }));
    const puestos = (x: Ficha5e) => x.inventario.filter((o) => o.equipado).map((o) => o.nombre);
    let x = srd5.ajustar(f, { tipo: "equipar", indice: 1 });
    x = srd5.ajustar(x, { tipo: "equipar", indice: 2 });
    expect(puestos(x)).toEqual(["Espada larga", "Escudo"]);
    x = srd5.ajustar(x, { tipo: "equipar", indice: 0 });
    expect(puestos(x)).toEqual(["Mandoble"]);
    x = srd5.ajustar(x, { tipo: "equipar", indice: 2 });
    expect(puestos(x)).toEqual(["Escudo"]);
  });

  it("solo se sube de nivel con experiencia bastante", () => {
    const f = ficha();
    expect(() => srd5.ajustar(f, { tipo: "nivel", elecciones: {} })).toThrow(/subir de nivel/);
    expect(srd5.ajustar({ ...f, px: 300 }, { tipo: "nivel", elecciones: {} }).nivel).toBe(2);
  });

  it("los conjuros se cambian solo tras un descanso largo", () => {
    const f = ficha({ clase: "mago" });
    const ids = ["dormir", "escudo"];
    expect(() => srd5.ajustar(f, { tipo: "conjuros", ids })).toThrow(/descanso largo/);
    expect(srd5.ajustar({ ...f, descansado: true }, { tipo: "conjuros", ids }).preparados.slice(0, 2)).toEqual(ids);
  });
});
