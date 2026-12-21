export const usd = (n: number) => (n < 0.01 ? `${(n * 100).toFixed(3)} ¢` : `${n.toFixed(n < 1 ? 3 : 2)} $`);

export const NOMBRE_ATRIBUTO: Record<string, string> = {
  agilidad: "Agilidad",
  corazon: "Corazón",
  hierro: "Hierro",
  sombra: "Sombra",
  ingenio: "Ingenio",
};

export const NOMBRE_GRADO: Record<string, string> = {
  exito_fuerte: "Éxito fuerte",
  exito_debil: "Éxito débil",
  fallo: "Fallo",
  critico: "¡Crítico!",
  exito: "Éxito",
  parcial: "Éxito parcial",
  pifia: "Pifia",
};

export const sig = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

export const NOMBRE_DIFICULTAD: Record<string, [string, number]> = {
  muy_facil: ["Muy fácil", 6],
  facil: ["Fácil", 9],
  normal: ["Normal", 12],
  dificil: ["Difícil", 15],
  muy_dificil: ["Muy difícil", 18],
  casi_imposible: ["Casi imposible", 21],
};

export const miles = (n: number) => n.toLocaleString("es-ES");
