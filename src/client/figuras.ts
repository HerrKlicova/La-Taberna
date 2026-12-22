import { conjuro } from "../engine/srd5/datos/conjuros";
import type { TipoDano } from "../engine/srd5/datos/base";
import type { TipoCriatura } from "../engine/srd5/datos/monstruos";
import type { Boton } from "../engine/srd5/menu";

// Qué dibujo lleva cada cosa del combate. Los nombres son los de ACTOS.

const POR_DANO: Record<TipoDano, string> = {
  acido: "gota",
  contundente: "maza",
  cortante: "espada",
  electrico: "rayo",
  fuego: "llama",
  fuerza: "estrella",
  frio: "copo",
  necrotico: "calavera",
  perforante: "lanza",
  psiquico: "ojo",
  radiante: "sol",
  trueno: "onda",
  veneno: "gota",
};
const POR_ESCUELA: Record<string, string> = { abjuración: "guardia", adivinación: "ojo", conjuración: "estrella", encantamiento: "loto", evocación: "sol", ilusionismo: "luna", nigromancia: "calavera", transmutación: "pluma" };
const POR_ARMA: [RegExp, string][] = [
  [/^bestia:/, "garra"],
  [/desarmado/, "puno"],
  [/arco|ballesta|honda|dardo/i, "arco"],
  [/daga/i, "dagas"],
  [/hacha/i, "hacha"],
  [/bast[oó]n/i, "baston"],
  [/garrote|maza|martillo|mayal|lucero/i, "maza"],
  [/lanza|jabalina|alabarda|guja|pica|tridente/i, "lanza"],
];
const POR_TIPO: Record<string, string> = {
  aliento: "llama",
  chispa_danar: "sol",
  chispa_curar: "corazon",
  expulsar: "sol",
  preservar_vida: "corazon",
  ayuda_tierra: "hoja",
  esquivar: "guardia",
  esconderse: "capucha",
  huir: "huida",
  pocion: "frasco",
  segunda_arma: "dagas",
  golpe_marcial: "puno",
  rafaga: "puno",
  defensa_paciente: "loto",
  furia: "furia",
  punteria: "diana",
  hechiceria: "estrella",
  tomar_aliento: "corazon",
  imponer_manos: "corazon",
  forma_salvaje: "garra",
  subidon: "furia",
};

export function figuraDe(b: Boton<string>): string {
  if (b.tipo === "ataque") return POR_ARMA.find(([r]) => r.test(`${b.ref} ${b.nombre}`))?.[1] ?? "espada";
  if (b.tipo !== "conjuro") return POR_TIPO[b.tipo] ?? "estrella";
  const c = conjuro(b.ref);
  if (!c) return "estrella";
  if (c.mec?.t === "cura" || c.mec?.t === "temporales") return "corazon";
  if (c.mec && "tipo" in c.mec && c.mec.tipo) return POR_DANO[c.mec.tipo];
  if (["enredar", "telarana", "golpe_apresador"].includes(c.id)) return "hoja";
  return POR_ESCUELA[c.escuela] ?? "estrella";
}

export const figuraExtra = (id: string): string =>
  (({ temerario: "furia", oleada: "rayo", arma_sagrada: "sol", golpe_aturdidor: "puno", golpe_astuto: "dagas", potenciar: "llama", intensificar: "ojo", gigante: "torre", perdonar: "loto", escudo: "guardia", represion_infernal: "llama", palabras_cortantes: "laud", gigante_piedra: "torre", gigante_tormenta: "rayo" }) as Record<string, string>)[id] ?? "estrella";

export const figuraEnemigo = (t: TipoCriatura | undefined): string =>
  t ? { bestia: "garra", humanoide: "espada", muerto_viviente: "calavera", monstruosidad: "ojo", feerico: "luna", infernal: "llama", gigante: "maza", elemental: "copo", constructo: "torre", celestial: "sol" }[t] : "espada";
