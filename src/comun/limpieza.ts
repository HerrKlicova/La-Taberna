// Última barrera entre el modelo y el jugador: quita de la historia las frases
// que hablan del juego por dentro (herramientas, tiradas, esquemas, el propio
// director). Trabaja frase a frase y no toca lo que es narración. Se usa al
// narrar y al enseñar turnos antiguos.

const HABS = "persuasión|engaño|intimidación|percepción|perspicacia|investigación|atletismo|acrobacias|sigilo|supervivencia|medicina|arcanos|historia|religión|naturaleza|interpretación|juego de manos|agilidad|filo|corazón|hierro|ingenio|sombra";

/** `\b` no entiende las tildes («éxito», «haré»): se cambia por un límite de palabra que sí. */
const L = "[\\p{L}\\p{N}_]";
const conTildes = (r: RegExp) => new RegExp(r.source.replaceAll("\\b", `(?:(?<!${L})(?=${L})|(?<=${L})(?!${L}))`), `${r.flags}u`);

const META: RegExp[] = [
  /\b[a-záéíóúñ]+(?:_[a-záéíóúñ0-9]+)+\b/, // actualizar_pnj, enfrentar_peligro
  /\[(?:tirada|cambios|opciones|sistema|estado|nota)\b/i,
  /\bCD\s*(?:de\s*)?\d+/,
  /\b\d*d(?:4|6|8|10|12|20|100)\b/i,
  /\b(?:PJ|PNJ|PNJs|DJ|HP|PX|XP|JSON|API)\b/,
  /\bpuntos? de (?:golpe|vida|experiencia)\b/i,
  /\bclase de (?:armadura|dificultad)\b/i,
  /\b(?:bonificador|modificador)(?:es)?\b/i,
  new RegExp(`\\b(?:tirada|prueba|chequeo)s?\\s+de\\s+(?:habilidad|salvación|ataque|iniciativa|dados|${HABS})\\b`, "i"),
  /\b(?:pido|pedir|pediré|necesito|hago|haré|resuelvo|resolver|espero|falta|lanzo|solicito)\b[^.!?]{0,40}\b(?:tirada|tiradas|movimiento)\b/i,
  /\b(?:tirada|tiradas)\s+(?:pendiente|resuelta|fallida|exitosa|correspondiente)s?\b/i,
  /\b(?:este|ese|el) movimiento (?:exige|requiere|pide|se resuelve|es)\b/i,
  /\b(?:llamo|llamar|invoco|invocar|uso|usar|usaré|llamaré)\b[^.!?]{0,25}\bherramientas?\b/i,
  /\b(?:el|la) jugador(?:a)?\s+(?:ha|quiere|elige|eligió|declara|decide|pide|escribe|debe|tendrá|no ha|todavía)\b/i,
  /\b(?:voy a|debo|tengo que|toca|procedo a|ahora)\s+(?:narrar|registrar|actualizar|resolver la|generar|describir (?:la escena|el desenlace)|pedir la)\b/i,
  /\b(?:como (?:director de juego|narrador|modelo|asistente|IA))\b/i,
  /\b(?:éxito|resultado) (?:débil|parcial|fuerte)\b/i,
].map(conTildes);

export const esMeta = (frase: string): boolean => META.some((r) => r.test(frase));

/** Corta en frases sin perder los espacios que las siguen. */
const FRASE = /[^\n]*?(?:[.!?…]+[»")\]]*(?=\s|$)|\n|$)\s*/y;

function frases(texto: string): string[] {
  const r: string[] = [];
  FRASE.lastIndex = 0;
  while (FRASE.lastIndex < texto.length) {
    const m = FRASE.exec(texto);
    if (!m || !m[0]) break;
    r.push(m[0]);
  }
  return r;
}

const arreglar = (t: string) =>
  t
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

/** Quita las frases internas de una narración completa. */
export function limpiarNarracion(texto: string): string {
  const sinBloques = texto.replace(/\n?\[OPCIONES\][\s\S]*$/, "").replace(/^\s*\[(?:Tirada|Cambios)\].*$/gm, "");
  // Si al quitar una frase se queda un párrafo vacío, se cierra el hueco.
  return arreglar(
    frases(sinBloques)
      .map((f) => (esMeta(f) ? (/\n\s*$/.test(f) ? "\n\n" : "") : f))
      .join(""),
  );
}

/** Versión para el texto que va llegando: suelta cada frase cuando está completa y limpia. */
export function filtroNarracion(emitir: (t: string) => void): { meter(delta: string): void; cerrar(): void } {
  let resto = "";
  let algo = false;
  let hueco = "";
  const soltar = (f: string) => {
    if (esMeta(f)) {
      if (/\n\s*$/.test(f)) hueco = "\n\n";
      return;
    }
    const t = algo ? hueco + f : f.trimStart();
    hueco = "";
    if (!t) return;
    // Los saltos de línea del final esperan a la frase siguiente, por si no hay más.
    const cuerpo = t.trimEnd();
    if (!cuerpo) {
      hueco = t.includes("\n") ? "\n\n" : t;
      return;
    }
    const cola = t.slice(cuerpo.length);
    emitir(cuerpo);
    algo = true;
    hueco = cola.includes("\n") ? "\n\n" : cola;
  };
  return {
    meter(delta) {
      resto += delta;
      const l = frases(resto);
      // La última puede estar a medias: se queda esperando.
      resto = l.pop() ?? "";
      l.forEach(soltar);
    },
    cerrar() {
      if (resto) soltar(resto);
      resto = "";
    },
  };
}
