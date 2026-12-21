import { z } from "zod";
import type { ContextoSistema, Rng, SistemaReglas } from "../tipos.js";
import { condicion, DIFICULTADES, HABILIDADES, IDS_DIF, NIVEL_MAX, nivelPorPx, NOMBRE_CAR, NOMBRE_HAB } from "./datos/base.js";
import { clase } from "./datos/clases.js";
import { conjuro } from "./datos/conjuros.js";
import { MONSTRUOS } from "./datos/monstruos.js";
import { especie, trasfondo } from "./datos/origenes.js";
import { conjurosListos, crearFicha, equipar, ErrorReglas, espacios, esquemaFicha, esquemaNivel, prepararConjuros, puedeSubir, subirNivel, type Ficha5e } from "./ficha.js";
import { Descansante } from "./descansos.js";
import { forzada, intencionDeOpcion, interprete, leerIntencion, leerInterprete, type Intencion } from "./intencion.js";
import { salud } from "./combate.js";
import { aplicarSalida, dinero, esquemaSalida } from "./salida.js";
import { actitudDe, nombrePrueba, type Mecanica } from "./tiradas.js";
import { heredar } from "./herencia.js";

// Quinta edición con el SRD 5.2.1. Este archivo une las piezas para el turno.

export const ATRIBUCION =
  'Esta obra incluye material procedente del documento de referencia del sistema 5.2.1 («SRD 5.2.1») de Wizards of the Coast LLC, disponible en https://www.dndbeyond.com/srd. El SRD 5.2.1 se distribuye bajo la licencia Creative Commons Atribución 4.0 Internacional, disponible en https://creativecommons.org/licenses/by/4.0/legalcode.';


function resolver(ficha: Ficha5e, i: Intencion, ctx: ContextoSistema, rng: Rng, alAnotar: (m: Mecanica) => void) {
  const r = new Descansante(ficha, rng, ctx, alAnotar);
  switch (i.tipo) {
    case "narrar":
      break;
    case "muerte":
      r.jugarseLaVida();
      break;
    case "salvacion": {
      const s = r.f.salvacion!;
      r.f.salvacion = null;
      const libra = r.salvar(s.car, s.cd, s.motivo, s.condicion);
      r.hecho(`${ctx.nombre} se enfrenta a esto: ${s.motivo}. ${libra ? "LO SUPERA" : "NO LO SUPERA"}${libra && s.mitad && s.dano ? ", aunque se lleva parte del daño" : ""}.`);
      if (s.dano && (!libra || s.mitad)) {
        const n = r.rodar(s.dano);
        r.herir(libra ? Math.floor(n / 2) : n, s.tipo, s.motivo);
      }
      if (!libra && s.condicion && r.f.pg > 0 && r.ponerCondicion(s.condicion)) {
        r.suceso(`${ctx.nombre}: ${condicion(s.condicion)!.nombre.toLowerCase()}.`, "malo");
        r.hecho(`${ctx.nombre} queda ${condicion(s.condicion)!.nombre.toLowerCase()}.`);
      }
      break;
    }
    case "prueba": {
      const p = i.prueba;
      const actitud = p.persona ? actitudDe(ctx.confianza?.(p.persona)) : null;
      const que = p.que as Parameters<typeof r.prueba>[0];
      const t = r.prueba(que, p.cd, p.motivo, {
        actitud,
        ventajas: p.ventaja === 1 ? [p.razon || "la situación ayuda"] : [],
        desventajas: p.ventaja === -1 ? [p.razon || "la situación complica las cosas"] : [],
      });
      const margen = t.total - p.cd;
      r.hecho(
        t.grado === "exito"
          ? `${ctx.nombre} LO CONSIGUE (${nombrePrueba(que)})${margen >= 8 ? ", y con mucha soltura" : margen <= 1 ? ", por los pelos" : ""}.`
          : `${ctx.nombre} NO LO CONSIGUE (${nombrePrueba(que)})${margen <= -8 ? ", y sale francamente mal" : margen >= -2 ? ", por muy poco" : ""}. La situación cambia a peor: no se queda igual que antes.`,
      );
      break;
    }
    case "descanso":
      if (i.largo) r.descansoLargo();
      else r.descansoCorto();
      break;
    case "volver_forma":
      r.volverDeForma();
      break;
    case "maniobra": {
      if (!r.f.combate && i.enemigos.length) r.empezar(i.enemigos, i.sorpresa ? "enemigos" : "");
      if (r.f.combate) {
        // «Ataco al leñador»: el objetivo llega por su nombre.
        const pone = (a: { objetivo: string | null } | null) => {
          const e = r.f.combate!.enemigos.find((x) => x.nombre.toLocaleLowerCase("es") === a?.objetivo?.toLocaleLowerCase("es"));
          if (a && e) a.objetivo = e.id;
        };
        const m = structuredClone(i.maniobra);
        pone(m.accion);
        pone(m.adicional);
        r.ronda(m);
      } else r.fueraDeCombate(i.maniobra);
      break;
    }
  }
  if (r.f.muerte?.estable) r.despertarDerrotado();
  return { ficha: r.f, mecanica: r.mecanica, hechos: r.hechos, ...(i.tipo === "descanso" && i.largo ? { momento: "amanecer" } : {}) };
}

const TEXTO_REGLAS = [
  "Quinta edición (SRD 5.2.1). El código tira los dados y lleva la ficha; tú recibes lo que ha pasado y propones consecuencias.",
  `Habilidades para las opciones: ${HABILIDADES.map((h) => `${h.id} (${h.nombre})`).join(", ")}. Si ninguna encaja: fue, des, con, int, sab, car.`,
  `Dificultades: ${IDS_DIF.map((d) => `${d} (${DIFICULTADES[d].nombre.toLowerCase()})`).join(", ")}. Lo normal es facil o media; dificil para oposición seria. Elige según la ficción, no según lo que le convenga al personaje.`,
  "Combate: para empezar una pelea, pon a los enemigos en enemigos_nuevos con el perfil que más se parezca y termina la narración con la amenaza encima, sin golpes: los golpes los resuelve el código en el turno siguiente. Un personaje solo de nivel 1 o 2 aguanta un enemigo de VD 1/2, o dos de VD 1/8 o 1/4; a nivel 3 a 5, uno de VD 2 o tres de VD 1/2. Algo mayor es para huir o negociar, y debe notarse.",
  `Perfiles (VD): ${MONSTRUOS.map((m) => `${m.id} ${m.vd === 0.125 ? "1/8" : m.vd === 0.25 ? "1/4" : m.vd === 0.5 ? "1/2" : m.vd}`).join(", ")}.`,
  "En pleno combate, enemigos_cambian sirve para que alguno huya, se rinda o caiga por algo que ha hecho el personaje y que no sea un ataque. Los enemigos sensatos huyen o se rinden cuando van perdiendo.",
  "peligro: una trampa, un derrumbe, un veneno, un hechizo ajeno. Deja la narración justo antes del desenlace; la salvación se tira en el turno siguiente. Si no hay, caracteristica \"\".",
  "dano y curacion: dados (\"1d6\", \"2d4+2\") solo para lo que NO venga ya en lo ocurrido: una quemadura, una caída, los cuidados de un curandero. Si no hay, \"\". Una caída hace 1d6 por cada 3 metros.",
  "oro: en piezas de oro, con decimales (0.1 = una de plata, 0.01 = una de cobre); negativo si paga. Una jarra de cerveza cuesta 0.04, una noche en posada 0.5, un jornal 1.",
  "misiones: crea una cuando el personaje acepte un encargo o se fije un objetivo; avanza con una nota cuando descubra algo; completa o falla cuando toque. Usa siempre el mismo título.",
  "logro: pequeno por resolver con ingenio algo importante, grande por un hito de la historia. Casi siempre ninguno. inspiracion: true solo si el jugador ha interpretado a su personaje de forma memorable.",
].join("\n");

function fichaParaNarrador(f: Ficha5e): string {
  const c = clase(f.clase);
  const armas = f.inventario.filter((o) => o.equipado).map((o) => o.nombre);
  const resto = f.inventario.filter((o) => !o.equipado).map((o) => (o.cantidad > 1 ? `${o.nombre} ×${o.cantidad}` : o.nombre));
  const l: string[] = [
    `${especie(f.especie).nombre}, ${c.nombre.toLowerCase()} de nivel ${f.nivel}${f.nivel >= 3 ? ` (${c.subclase.nombre})` : ""}, de trasfondo ${trasfondo(f.trasfondo).nombre.toLowerCase()}.`,
    `Se le dan bien: ${f.competencias.map((h) => NOMBRE_HAB[h]).join(", ")}.`,
    `Salud: ${f.muerto ? "muerto" : f.muerte ? "moribundo" : salud({ pg: f.pg, pgMax: f.pgMax })}.${f.condiciones.length ? ` Está ${f.condiciones.map((x) => condicion(x)?.nombre.toLowerCase()).join(", ")}.` : ""}`,
    `Lleva en uso: ${armas.join(", ") || "nada"}. Además: ${resto.join(", ") || "nada"}. Dinero: ${dinero(f.cobre)}.`,
  ];
  const conj = conjurosListos(f);
  if (conj.length) l.push(`Conjuros que conoce: ${conj.map((id) => conjuro(id)!.nombre).join(", ")}. ${espacios(f).some((e) => e.quedan > 0) || !espacios(f).length ? "" : "No le quedan espacios de conjuro."}`);
  if (f.forma) l.push(`Ahora mismo tiene forma de animal (${f.forma}): no puede hablar.`);
  const ef = f.efectos.filter((e) => !e.id.startsWith("resistir:")).map((e) => e.nombre);
  if (ef.length) l.push(`Efectos activos: ${ef.join(", ")}.`);
  const mis = f.misiones.filter((m) => m.estado === "activa");
  l.push(`Misiones activas: ${mis.map((m) => `«${m.titulo}»: ${m.objetivo}`).join(" | ") || "ninguna"}.`);
  if (f.combate) {
    l.push(`EN COMBATE. Enemigos: ${f.combate.enemigos.map((e) => `${e.nombre} (${e.estado === "vivo" ? [salud(e), ...e.condiciones.map((x) => condicion(x.id)?.nombre.toLowerCase())].join(", ") : e.estado})`).join("; ")}.`);
  }
  if (nivelPorPx(f.px) > f.nivel && f.nivel < NIVEL_MAX) l.push("Tiene experiencia para subir de nivel (lo hace el jugador en su ficha).");
  return l.join("\n");
}

const esquemaAjuste = z.discriminatedUnion("tipo", [
  z.object({ tipo: z.literal("nivel"), elecciones: esquemaNivel }),
  z.object({ tipo: z.literal("conjuros"), ids: z.array(z.string()).max(40) }),
  z.object({ tipo: z.literal("equipar"), indice: z.number().int().min(0) }),
]);

export const srd5: SistemaReglas<Ficha5e, Intencion, Mecanica> = {
  id: "srd5",
  nombre: "Quinta edición (SRD 5.2.1)",
  atribucion: ATRIBUCION,
  validarFicha: (d) => esquemaFicha.parse(d),
  crearFicha,
  habilidades: [...HABILIDADES.map((h) => ({ id: h.id as string, nombre: h.nombre as string })), ...Object.entries(NOMBRE_CAR).map(([id, nombre]) => ({ id, nombre }))],
  dificultades: IDS_DIF.map((id) => ({ id, ...DIFICULTADES[id] })),
  leerIntencion,
  intencionDeOpcion,
  forzada,
  interprete,
  leerInterprete,
  resolver,
  esquemaSalida,
  aplicarSalida,
  pasaElTiempo(f, antes, ahora) {
    const noche = (m: string) => /noche|anochec|madrugada/i.test(m);
    return f.descansado && !noche(antes) && noche(ahora) ? { ...f, descansado: false } : f;
  },
  ajustar(f, cambio) {
    const c = esquemaAjuste.safeParse(cambio);
    if (!c.success) throw new ErrorReglas("Ese cambio no se entiende.");
    switch (c.data.tipo) {
      case "nivel":
        if (!puedeSubir(f)) throw new ErrorReglas("Ahora mismo no puedes subir de nivel.");
        return subirNivel(f, c.data.elecciones);
      case "conjuros":
        return prepararConjuros(f, c.data.ids);
      case "equipar":
        return equipar(f, c.data.indice);
    }
  },
  heredar,
  textoReglas: TEXTO_REGLAS,
  fichaParaNarrador,
};
