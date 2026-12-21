// Tipos comunes a cualquier sistema de reglas.
// El motor es puro: no hace llamadas de red ni a la base de datos.

/** Generador de números aleatorios inyectable (permite tests con semilla). */
export interface Rng {
  /** Entero uniforme en [1, caras]. */
  dado(caras: number): number;
  /** Descripción de la semilla, para el registro de tiradas. */
  semilla: string;
}

/** Lo que el jugador elige en un turno, además de lo que escribe. */
export interface OpcionElegida {
  habilidad: string | null;
  dificultad: string | null;
  pnj: string | null;
}

export interface ContextoSistema {
  nombre: string;
  letalidad: "baja" | "media" | "alta";
  inspiracion?: boolean;
  reacciones?: string[];
  /** Confianza (-100..100) de alguien a quien el personaje conoce; null si no se conocen. */
  confianza?: (nombre: string) => number | null;
}

/** Cambio en la partida que la web enseña bajo la narración. */
export interface Cambio {
  tipo: string;
  texto: string;
  tono: "bueno" | "malo" | "neutro";
  datos?: Record<string, unknown>;
}

export interface Resolucion<F, M> {
  ficha: F;
  /** Tiradas y sucesos, en orden, para el jugador. */
  mecanica: M[];
  /** Lo que ha pasado, sin números, para el narrador. */
  hechos: string[];
  /** Momento del día en que deja la acción, si lo cambia (dormir hasta el amanecer). */
  momento?: string;
}

/**
 * Un sistema de reglas. El turno va siempre en el mismo orden: se decide qué se
 * intenta (`I`), el código lo resuelve con sus dados y solo después se narra.
 */
export interface SistemaReglas<F = unknown, I = unknown, M = unknown> {
  id: string;
  nombre: string;
  /** Texto de licencia o atribución que hay que enseñar. */
  atribucion: string;
  validarFicha(datos: unknown): F;
  crearFicha(entrada: unknown): F;
  habilidades: { id: string; nombre: string }[];
  dificultades: { id: string; nombre: string; cd: number }[];

  /** Lee lo que manda la web (acción estructurada). null si no es válida. */
  leerIntencion(datos: unknown): I | null;
  /** Intención de una opción sugerida que ya anunciaba su tirada. null si hay que interpretarla. */
  intencionDeOpcion(o: OpcionElegida, texto: string, ficha: F): I | null;
  /** true si el turno no depende de lo que escriba el jugador (p. ej. salvación pendiente). */
  forzada(ficha: F): I | null;
  /** Esquema y guía para que un modelo barato traduzca texto libre a una intención. */
  interprete(ficha: F): { esquema: Record<string, unknown>; guia: string };
  /** Convierte la respuesta del intérprete en una intención. */
  leerInterprete(datos: unknown, ficha: F): I;
  resolver(ficha: F, intencion: I, ctx: ContextoSistema, rng: Rng, alAnotar: (m: M) => void): Resolucion<F, M>;

  /** Propiedades del JSON con las que el narrador propone cambios de reglas. */
  esquemaSalida: Record<string, unknown>;
  aplicarSalida(ficha: F, salida: Record<string, unknown>, ctx: ContextoSistema, rng: Rng, alAnotar: (m: M) => void): Resolucion<F, M> & { cambios: Cambio[] };
  /** El día ha cambiado de momento. */
  pasaElTiempo(ficha: F, antes: string, ahora: string): F;

  /** Cambios que hace el jugador en su ficha entre turnos: subir de nivel, equiparse… */
  ajustar(ficha: F, cambio: unknown): F;
  /** Pasa a una ficha nueva lo que llevaba el personaje con un reglamento anterior. */
  heredar(ficha: F, antigua: unknown): F;

  textoReglas: string;
  fichaParaNarrador(ficha: F): string;
}

/** Error que se enseña tal cual al jugador: lo que ha pedido no se puede hacer. */
export class ErrorReglas extends Error {}
