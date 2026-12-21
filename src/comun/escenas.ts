// Tipos de lugar y de luz que comparten el servidor (herramienta mover_a) y la
// web (ilustración de la escena y colores de la interfaz). Funciones puras.

export const ESCENAS = [
  "pueblo",
  "posada",
  "interior",
  "ciudad",
  "bosque",
  "camino",
  "rio",
  "montana",
  "tumulo",
  "torre",
  "templo",
  "cueva",
  "cripta",
  "campamento",
] as const;
export type Escena = (typeof ESCENAS)[number];

const norm = (s: string) =>
  s
    .toLocaleLowerCase("es")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

// El orden importa: gana la primera que encaje (lo más concreto, antes).
const PISTAS: [Escena, RegExp][] = [
  ["posada", /\b(posada|taberna|meson|cantina|barra|cerveceria)\b/],
  ["cripta", /\b(cripta|catacumba|mazmorra|calabozo|osario|sotano|pasadizo|tunel|camara)s?\b/],
  ["tumulo", /\b(tumulo|tumba|circulo de piedras|menhir|dolmen|cementerio)s?\b/],
  ["cueva", /\b(cueva|gruta|caverna|mina|sima)s?\b/],
  ["torre", /\b(torre|atalaya|campanario|castillo|fortaleza|faro|ruina)s?\b/],
  ["templo", /\b(templo|capilla|iglesia|santuario|ermita|monasterio|altar)\b/],
  ["campamento", /\b(campamento|hoguera|fogata|acampada)\b/],
  ["interior", /\b(casa|cabana|habitacion|cuarto|sala|almacen|granero|biblioteca|taller|herreria|tienda|cocina|desvan|establo|interior)\b/],
  ["ciudad", /\b(ciudad|puerto|barrio|mercado|muralla|callejon|calle)s?\b/],
  ["pueblo", /\b(pueblo|poblado|aldea|vado|plaza|villa|granja|empalizada)s?\b/],
  ["bosque", /\b(bosque|arboleda|espesura|claro|pinar|selva)\b/],
  ["rio", /\b(rio|orilla|lago|arroyo|puente|embarcadero|muelle|barca|pantano|mar|playa|costa)\b/],
  ["montana", /\b(montana|monte|pico|risco|paso|cumbre|barranco|acantilado|glaciar)s?\b/],
  ["camino", /\b(camino|sendero|cruce|colina|paramo|llanura|campo|valle)s?\b/],
];

/** Deduce el tipo de lugar a partir de su nombre o descripción. */
export function deducirEscena(texto: string): Escena | null {
  const t = norm(texto);
  return PISTAS.find(([, re]) => re.test(t))?.[0] ?? null;
}

export function esEscena(v: unknown): v is Escena {
  return typeof v === "string" && (ESCENAS as readonly string[]).includes(v);
}

/** Escena de un lugar: primero los lugares conocidos del mundo, luego el propio nombre. */
export function escenaDeLugar(lugar: string, conocidos: { nombre: string; descripcion: string; escena?: string }[] = []): Escena {
  const l = norm(lugar);
  const c = conocidos.filter((x) => l.includes(norm(x.nombre))).sort((a, b) => b.nombre.length - a.nombre.length)[0];
  if (c && esEscena(c.escena) && l === norm(c.nombre)) return c.escena;
  // «Vado del Cuervo, campanario»: manda el detalle si dice algo por sí mismo.
  const detalle = c ? l.replace(norm(c.nombre), " ") : l;
  return deducirEscena(detalle) ?? (c && esEscena(c.escena) ? c.escena : null) ?? (c ? (deducirEscena(c.nombre) ?? deducirEscena(c.descripcion)) : null) ?? "camino";
}

export type Luz = "alba" | "dia" | "ocaso" | "noche";

/** Luz que corresponde a un momento del día escrito en texto libre. */
export function luzDeMomento(momento: string | undefined): Luz {
  const m = norm(momento ?? "");
  if (/anochec|atardec|ocaso|crepusc|puesta/.test(m)) return "ocaso";
  if (/noche|madrugada|medianoche/.test(m)) return "noche";
  if (/amanec|alba|aurora/.test(m)) return "alba";
  if (/manana|mediodia|tarde|dia/.test(m)) return "dia";
  return "ocaso";
}
