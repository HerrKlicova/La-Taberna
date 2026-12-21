// Ideas de partida para quien no quiere escribir el personaje desde cero.

export const PASADOS: Record<string, string[]> = {
  barbaro: [
    "Dejó su clan la noche en que su propio padre le pidió que lo hiciera. Todavía no sabe si fue un castigo o un favor.",
    "Peleaba en ferias por dinero hasta que un rival no se levantó. Desde entonces cuenta hasta diez, y a veces llega.",
    "Persigue a la bestia que se llevó a su hermana. Ha matado a tres; ninguna era.",
  ],
  guerrero: [
    "Sirvió diez años en una guarnición que ya no existe. Fue el único que volvió, y nadie le ha preguntado cómo.",
    "Era guardia de una caravana hasta que aceptó dinero por mirar hacia otro lado. Busca a la familia a la que falló.",
    "Heredó la espada de su madre y también sus enemigos.",
  ],
  picaro: [
    "Robó algo que no sabe qué es a alguien que sí lo sabe. Desde entonces duerme cada noche en un sitio distinto.",
    "Trabajó para una banda de contrabandistas y se fue sin despedirse. Le deben dinero; les debe más.",
    "Creció abriendo cerraduras por encargo. La última casa en la que entró era la suya.",
  ],
  mago: [
    "Le expulsaron de la escuela por leer el libro equivocado. Se lo llevó consigo.",
    "Hizo un pacto para curar a su hermano. Aún no le han dicho cuál es el precio.",
    "Copiaba manuscritos hasta que una página empezó a contestarle.",
  ],
  explorador: [
    "Guiaba a colonos por el bosque. El último grupo no llegó, y las huellas acaban en mitad de un claro.",
    "Vive solo desde que su pueblo se quedó vacío en una noche. Sigue volviendo a mirar.",
    "Dibuja el primer mapa fiable de la frontera. Hay un sitio que cambia de lugar cada vez que vuelve.",
  ],
  bardo: [
    "Contó una historia en la corte y resultó ser verdad. Tuvo que marcharse esa misma noche.",
    "Va de posada en posada buscando la segunda mitad de una canción que le enseñó su abuela.",
    "Se hizo pasar por noble tanto tiempo que ahora alguien reclama su herencia.",
  ],
  clerigo: [
    "Atendió a un moribundo que le confió un secreto y una llave. Le gustaría no haber escuchado el secreto.",
    "Dejó el templo cuando sus oraciones empezaron a funcionar demasiado bien.",
    "Persigue una enfermedad de aldea en aldea. Siempre llega un día tarde.",
  ],
  brujo: [
    "Pidió ayuda al borde de un pozo y algo contestó. Desde entonces sueña con cosas que aún no han pasado.",
    "Firmó un contrato que no supo leer. Ahora aprende ese idioma para encontrar la trampa.",
    "Heredó el pacto de su abuela junto con la casa. La casa se quemó; el pacto no.",
  ],
  druida: [
    "Cuidaba un bosque que alguien compró. Los árboles siguen hablándole, pero ahora solo le piden una cosa.",
    "Vivió dos inviernos con los lobos y volvió porque se lo dijeron ellos.",
    "Busca una semilla que no debería existir antes de que alguien la plante.",
  ],
  hechicero: [
    "En su infancia, cada vez que lloraba se apagaban las velas. Su familia dejó de encenderlas, y después dejó de llamarle.",
    "Una tormenta le tiró del caballo y se levantó con chispas en los dedos. El caballo sigue sin acercarse.",
    "Alguien paga bien por gente con su sangre, y no la quiere viva.",
  ],
  monje: [
    "Barrió el mismo patio doce años hasta que el maestro le dijo que ya estaba limpio. Al día siguiente, el maestro había desaparecido.",
    "Rompió un voto por salvar a un desconocido. El desconocido resultó no merecerlo.",
    "Lleva un cuenco de barro que debe entregar sin romperlo. Nadie le ha dicho a quién.",
  ],
  paladin: [
    "Juró proteger a un señor que resultó ser el monstruo. Cumplió el juramento de la única forma que quedaba.",
    "Su orden se disolvió por orden del rey. Es la última persona que todavía lleva el emblema.",
    "Prometió algo ante una tumba y lleva años sin atreverse a volver a ella.",
  ],
};

export const ASPECTOS = [
  "Alta, pelo muy corto y una cicatriz en la ceja. Habla poco y se ríe de repente.",
  "Bajo y ancho de hombros, manos quemadas. Educado hasta cuando amenaza.",
  "Delgada, ojos claros, capa demasiado grande. Lo pregunta todo.",
  "Barba descuidada y botas buenas. Cuenta chistes cuando tiene miedo.",
  "Pelo blanco antes de tiempo. Se fija en lo que los demás pasan por alto.",
];

export const TONOS = ["Misterio", "Acción", "Terror", "Humor", "Intriga", "Exploración", "Drama entre personas"];

/** Elige otro elemento distinto del actual. */
export function otro<T>(lista: readonly T[], actual: T | undefined): T | undefined {
  const resto = lista.filter((x) => x !== actual);
  return resto[Math.floor(Math.random() * resto.length)] ?? actual;
}
