// Última barrera entre el modelo y el jugador: quita de la historia las frases
// que hablan del juego por dentro (herramientas, tiradas, esquemas, el propio
// director) y detecta cuándo el narrador se ha salido de su papel y contesta
// como un asistente. Se usa al narrar y al enseñar turnos antiguos.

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

/**
 * El narrador contesta como un asistente: habla del encargo, del formato o de
 * que va a seguir escribiendo. Solo se mira fuera de los diálogos, porque un
 * personaje sí puede decir «dime qué quieres».
 */
const ASISTENTE: RegExp[] = [
  /\b(?:me|nos) (?:has|habéis|han|ha) (?:pasado|enviado|mandado|pedido|dado|compartido|facilitado)\b/i,
  /\b(?:me|se me) (?:pediste|pides|pidió|piden|pasas|envías|enviaste|pasaste|ha pedido)\b/i,
  /\bbloque de (?:instrucciones|estado|texto|datos)\b/i,
  /\bestado (?:actual )?de la partida\b/i,
  /\b(?:instrucciones|indicaciones) (?:del sistema|que (?:me|he)|internas|recibidas)\b/i,
  /\bformato (?:que|pedido|solicitado|indicado|de (?:salida|respuesta))\b/i,
  /\b(?:narro|narraré|la narración|esta narración|mi respuesta|tu mensaje|tu petición|este turno|próximo turno|turno anterior)\b/i,
  /\b(?:sigo|continúo|retomo|reanudo|seguiré|continuaré|seguimos|continuamos|puedo (?:seguir|continuar|retomar)) (?:con )?(?:la|esta) (?:escena|historia|partida|aventura)\b/i,
  /^\s*(?:sigo|continúo|retomo|reanudo|escribo|describo|cuento|redacto|paso a|procedo a)\b/i,
  /^\s*(?:aquí (?:tienes|va|está|continúa) (?:la|el|tu|mi) (?:escena|narración|historia|continuación|turno|JSON|respuesta)|entendido\b)/i,
  /\ben prosa\b/i,
  /\b(?:puedo|podría|quiero|voy a|déjame|permíteme) (?:decirte|contarte|ofrecerte|explicarte|describirte|narrarte|resumirte|proponerte)\b/i,
  /\b(?:pasado|pasa|ocurrido|ocurre|sucedido|sucede) en (?:la|esta) escena\b/i,
  /^\s*si (?:quieres|deseas|prefieres) (?:seguir|continuar|avanzar|que (?:siga|continúe))\b/i,
  /^\s*¿(?:y )?(?:qué|cómo) (?:haces|vas a hacer|quieres hacer|decides|respondes|reaccionas)(?: (?:ahora|tú|a continuación))?\?/i,
  /^\s*(?:si (?:quieres|lo prefieres|te parece)|cuando quieras),? (?:sigo|continúo|puedo|retomo|seguimos|te)\b/i,
  /\bdime (?:qué|cómo|cuál|si)\b/i,
  /\bacción (?:del|de la|de tu) (?:jugador|jugadora|personaje)\b/i,
  /\b(?:partida|juego) de rol\b/i,
  /\bno puedo (?:ayudar|ayudarte|continuar|generar|escribir|narrar|cumplir|responder)(?:te)?\b/i,
  /\b(?:soy|como) (?:una? )?(?:IA|inteligencia artificial|modelo de lenguaje|asistente)\b/i,
  /\b(?:I'll|I'm|I can|let me|here is|here's|the player|the user|the character)\b/i,
].map(conTildes);

/** El mismo texto con los diálogos en blanco, sin mover nada de sitio. */
export const sinDialogos = (t: string): string => t.replace(/«[^»]*?(?:»|(?=\n\n)|$)|“[^”]*?(?:”|(?=\n\n)|$)|"[^"\n]*(?:"|$)|(?:^|[.!?…:] )\s*[—–][^\n]*/gm, (x) => x.replace(/[^\n]/g, " "));

const esAsistente = (frase: string): boolean => ASISTENTE.some((r) => r.test(frase));

export const esMeta = (frase: string): boolean => META.some((r) => r.test(frase)) || esAsistente(sinDialogos(frase));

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
  const historia = texto.replace(/\n?\[OPCIONES\][\s\S]*$/, "").replace(/^\s*\[(?:Tirada|Cambios)\].*$/gm, "");
  const mudo = sinDialogos(historia);
  let pos = 0;
  // Si al quitar una frase se queda un párrafo vacío, se cierra el hueco.
  return arreglar(
    frases(historia)
      .map((f) => {
        const fuera = mudo.slice(pos, (pos += f.length));
        const interna = META.some((r) => r.test(f)) || esAsistente(fuera);
        return interna ? (/\n\s*$/.test(f) ? "\n\n" : "") : f;
      })
      .join(""),
  );
}

export type Defecto = "asistente" | "interna" | "persona";

/**
 * Qué tiene de malo una narración recién escrita.
 * - "asistente": se ha salido de la historia. No se enseña nunca.
 * - "interna": es historia con notas del juego por medio. Merece un segundo
 *   intento; si no, se enseña sin ellas.
 * - "persona": es historia, pero habla de sí mismo o cuenta al personaje desde
 *   fuera en vez de hablarle de tú. Merece un segundo intento.
 */
export function defectoNarracion(texto: string, personaje: string): Defecto | null {
  const fuera = sinDialogos(texto);
  const suyas = frases(fuera).map(esAsistente);
  const limpio = limpiarNarracion(texto);
  // Una coletilla al empezar («Sigo la escena.») o al acabar («¿Qué haces?») se puede quitar; en medio, no hay quien lo salve.
  if (!limpio || suyas.slice(1, -1).includes(true) || (suyas.includes(true) && limpio.length < texto.length / 3)) return "asistente";
  if (suyas.includes(true) || frases(texto).some((f) => META.some((r) => r.test(f)))) return "interna";
  const nombre = personaje.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (nombre && conTildes(new RegExp(`\\b${nombre}\\b`)).test(fuera)) return "persona";
  return PRIMERA.test(fuera) ? "persona" : null;
}
const PRIMERA = conTildes(/\b(?:yo|me|mí|conmigo|nosotros|puedo|quiero|debo|necesito|creo|prefiero|entiendo|lamento|estoy|soy)\b/i);

/** Lo que han resuelto las reglas, contado en llano, para cuando no hay una narración que enseñar. */
export function hechosEnLlano(hechos: string[]): string {
  const frase = (h: string) =>
    h
      .replace(/ ?\([^)]*\)/g, "")
      .replace("NO LO CONSIGUES", "No lo consigues")
      .replace("LO CONSIGUES", "Lo consigues")
      .replace("NO LO SUPERAS", "No lo superas")
      .replace("LO SUPERAS", "Lo superas");
  return hechos.map(frase).join(" ") || "La escena sigue igual.";
}

/** Lo que se enseña y se recuerda de un turno ya jugado. */
export const narracionDe = (t: { narracion: string; hechos: string[] }): string => limpiarNarracion(t.narracion) || hechosEnLlano(t.hechos);
