/** Dinero siempre igual: dólares con coma, más decimales si es poco. */
export const usd = (n: number) => `${n.toLocaleString("es-ES", { minimumFractionDigits: n < 1 ? 3 : 2, maximumFractionDigits: n < 1 ? 3 : 2 })} $`;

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
  critico: "Crítico",
  exito: "Éxito",
  parcial: "Éxito con coste",
  pifia: "Pifia",
};

export const EXPLICA_GRADO: Record<string, string> = {
  critico: "Sale mejor de lo que esperabas.",
  exito: "Lo consigues.",
  parcial: "Lo consigues, pero tiene un precio.",
  fallo: "No sale, y la cosa se complica.",
  pifia: "Sale todo lo mal que podía salir.",
};

/** Clase de color de cada grado: bien, medio o mal. */
export const TONO_GRADO: Record<string, "bien" | "medio" | "mal" | "oro"> = {
  exito_fuerte: "bien",
  exito: "bien",
  critico: "oro",
  exito_debil: "medio",
  parcial: "medio",
  fallo: "mal",
  pifia: "mal",
};

export const sig = (n: number) => (n >= 0 ? `+${n}` : `−${-n}`);
export const miles = (n: number) => n.toLocaleString("es-ES");

export const NOMBRE_DIFICULTAD: Record<string, [string, number]> = {
  muy_facil: ["Muy fácil", 6],
  facil: ["Fácil", 9],
  normal: ["Normal", 12],
  dificil: ["Difícil", 15],
  muy_dificil: ["Muy difícil", 18],
  casi_imposible: ["Casi imposible", 21],
};

/** Número que hay que sacar en el dado para lograrlo (el 1 siempre falla y el 20 siempre entra). */
export const necesita = (cd: number, suma: number) => Math.max(2, Math.min(20, cd - suma));

export const mayuscula = (s: string) => s.charAt(0).toLocaleUpperCase("es") + s.slice(1);

export function haceCuanto(fecha: string): string {
  const t = Date.parse(fecha.includes("T") ? fecha : `${fecha.replace(" ", "T")}Z`);
  if (Number.isNaN(t)) return "";
  const min = Math.round((Date.now() - t) / 60000);
  const f = new Intl.RelativeTimeFormat("es", { numeric: "auto" });
  if (min < 2) return "ahora mismo";
  if (min < 60) return f.format(-min, "minute");
  if (min < 60 * 24) return f.format(-Math.round(min / 60), "hour");
  return f.format(-Math.round(min / 1440), "day");
}
