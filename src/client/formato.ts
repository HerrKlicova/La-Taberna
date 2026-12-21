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
};

export const miles = (n: number) => n.toLocaleString("es-ES");
