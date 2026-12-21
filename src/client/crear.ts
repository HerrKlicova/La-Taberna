import type { Car, Hab } from "../engine/srd5/datos/base";
import { clase } from "../engine/srd5/datos/clases";
import { especie } from "../engine/srd5/datos/origenes";
import { crearFicha, habilidadesElegibles, mejorasRecomendadas, repartoRecomendado, type Ficha5e } from "../engine/srd5/ficha";

// Elecciones al crear un personaje. Las reglas son las mismas del servidor: la
// ficha de muestra se calcula aquí con el mismo código que la creará de verdad.

export interface Eleccion {
  clase: string;
  especie: string;
  linaje: string | null;
  trasfondo: string;
  caracteristicas: Record<Car, number>;
  mejoras: Partial<Record<Car, number>>;
  habilidades: string[];
  pericias: string[];
  dote: string | null;
  estilo: string | null;
  orden: string | null;
  invocaciones: string[];
  trucos: string[];
  conjuros: string[];
  equipo: number;
}

const SIN_LISTAS = { habilidades: [], pericias: [], invocaciones: [], trucos: [], conjuros: [] };

export const nTrucos = (e: Pick<Eleccion, "clase" | "orden">): number => {
  const c = clase(e.clase).conjuros;
  return c ? c.trucos[1]! + (e.orden === "taumaturgo" || e.orden === "mago" ? 1 : 0) : 0;
};

export function muestra(e: Eleccion): Ficha5e | null {
  try {
    return crearFicha(e);
  } catch {
    return null;
  }
}

/** Rellena con lo recomendado lo que falte y descarta lo que ya no encaje. */
function cuadrar(e: Eleccion): Eleccion {
  const f = muestra(e) ?? crearFicha({ ...e, ...SIN_LISTAS });
  const fijas = habilidadesElegibles(e).fijas;
  return {
    ...e,
    linaje: f.linaje,
    orden: f.orden,
    estilo: f.estilo,
    habilidades: f.competencias.filter((h) => !fijas.includes(h)),
    pericias: f.pericias,
    invocaciones: f.invocaciones,
    trucos: f.trucos.slice(0, nTrucos({ clase: e.clase, orden: f.orden })),
    conjuros: f.preparados,
  };
}

const deClase = (id: string, trasfondo: string) => ({
  clase: id,
  caracteristicas: repartoRecomendado(clase(id)),
  mejoras: mejorasRecomendadas(clase(id), trasfondo),
  estilo: null,
  orden: null,
  equipo: 0,
  ...SIN_LISTAS,
});

export const eleccionInicial = (id = "guerrero"): Eleccion => cuadrar({ ...deClase(id, "soldado"), especie: "humano", linaje: null, trasfondo: "soldado", dote: "habilidoso" });

export function cambiarEleccion(e: Eleccion, c: Partial<Eleccion>): Eleccion {
  if (c.clase && c.clase !== e.clase) return cuadrar({ ...e, ...deClase(c.clase, e.trasfondo) });
  if (c.trasfondo && c.trasfondo !== e.trasfondo) return cuadrar({ ...e, trasfondo: c.trasfondo, mejoras: mejorasRecomendadas(clase(e.clase), c.trasfondo), habilidades: [], pericias: [] });
  if (c.especie && c.especie !== e.especie) return cuadrar({ ...e, especie: c.especie, linaje: especie(c.especie).linajes?.opciones[0]?.id ?? null, dote: c.especie === "humano" ? "habilidoso" : null, habilidades: [], pericias: [] });
  if ("orden" in c || "dote" in c) return cuadrar({ ...e, ...c, ...("dote" in c ? { habilidades: [], pericias: [] } : {}) });
  const r = { ...e, ...c };
  // La pericia solo vale en lo que se domina.
  if (c.habilidades) r.pericias = r.pericias.filter((h) => c.habilidades!.includes(h) || habilidadesElegibles(e).fijas.includes(h as Hab));
  return r;
}
