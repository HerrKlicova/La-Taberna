// Ideas de partida para quien no quiere escribir el personaje desde cero.

export const TRASFONDOS: Record<string, string[]> = {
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
  trovador: [
    "Contó una historia en la corte y resultó ser verdad. Tuvo que marcharse esa misma noche.",
    "Va de posada en posada buscando la segunda mitad de una canción que le enseñó su abuela.",
    "Se hizo pasar por noble tanto tiempo que ahora alguien reclama su herencia.",
  ],
  sanador: [
    "Atendió a un moribundo que le confió un secreto y una llave. Le gustaría no haber escuchado el secreto.",
    "Dejó el templo cuando sus oraciones empezaron a funcionar demasiado bien.",
    "Persigue una enfermedad de aldea en aldea. Siempre llega un día tarde.",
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
