// Tipos comunes a todos los sistemas de reglas.
// El motor es puro: no hace llamadas de red ni a la base de datos.

/** Generador de números aleatorios inyectable (permite tests con semilla). */
export interface Rng {
  /** Entero uniforme en [1, caras]. */
  dado(caras: number): number;
  /** Descripción de la semilla, para el registro de tiradas. */
  semilla: string;
}

export type GradoResultado = "exito_fuerte" | "exito_debil" | "fallo";

/** Nombre de un recurso de la ficha (depende del sistema). */
export type Recurso = string;
export type RecursoIronsworn = "salud" | "espiritu" | "suministros" | "impulso";

/** Consecuencia que el narrador DEBE aplicar tras un éxito débil o un fallo. */
export interface ConsecuenciaExigida {
  /** Recursos entre los que el narrador puede elegir para pagar el coste. */
  opciones: Recurso[];
  /** Cuánto debe bajar (en total) uno de esos recursos. */
  cantidad: number;
  /** Lo que se aplica si el narrador no aplica nada. */
  porDefecto: { recurso: Recurso; cantidad: number };
}

/** Resultado de una tirada, común a todos los sistemas. */
export interface ResultadoMecanico {
  /** Sistema que lo produjo ("ironsworn", "d20"…), para que la web sepa pintarlo. */
  sistema?: string;
  tipo: string;
  movimiento: string;
  nombreMovimiento: string;
  atributo: string | null;
  dados: Record<string, unknown>;
  grado: string;
  /** Dobles en los dados de desafío. */
  giro: boolean;
  /** Cambios que el motor ya ha aplicado a la ficha (p. ej. +2 impulso). */
  efectosAplicados: CambioRecurso[];
  consecuenciaExigida: ConsecuenciaExigida | null;
  /** Texto para el narrador con el significado del resultado. */
  textoParaNarrador: string;
}

export interface CambioRecurso {
  recurso: Recurso;
  cantidad: number;
  motivo: string;
}

export interface PeticionMovimiento {
  movimiento: string;
  atributo: string | null;
  pistaId: string | null;
  bonificacion: number;
}

export interface DefMovimiento {
  id: string;
  nombre: string;
  tipo: "accion" | "progreso";
  atributos: string[];
  cuando: string;
}

/** Definición de herramienta en el formato de la API de Anthropic. */
export interface DefHerramienta {
  name: string;
  description: string;
  input_schema: Record<string, unknown>;
}

export interface ResultadoCambio<F> {
  ficha: F;
  ok: boolean;
  mensaje: string;
}

/** Datos del mundo que pueden influir en una tirada. */
export interface ContextoTirada {
  /** Confianza de un PNJ en el personaje, o null si no se conoce. */
  confianza?: (nombre: string) => { nombre: string; confianza: number } | null;
}

/** Tirada que se anunció al jugador en la opción que ha elegido. */
export interface TiradaAnunciada {
  habilidad: string;
  dificultad: string | null;
  pnj: string | null;
}

export interface SistemaReglas<F> {
  id: string;
  nombre: string;
  validarFicha(datos: unknown): F;
  crearFicha(entrada: unknown): F;
  movimientos: DefMovimiento[];
  /** Nombre de la herramienta con la que el narrador pide una tirada. */
  herramientaTirada: string;
  /** Resuelve la tirada a partir de la entrada de esa herramienta. Lanza un error si no es válida. */
  resolverHerramienta(entrada: unknown, ficha: F, rng: Rng, contexto?: ContextoTirada): { ficha: F; resultado: ResultadoMecanico };
  /** Ajusta la entrada de la tirada a lo que se anunció al jugador (misma habilidad y dificultad). */
  respetarAnuncio?(entrada: unknown, anuncio: TiradaAnunciada): unknown;
  /** Aplica un cambio a la ficha propuesto por el narrador (validado). */
  aplicarHerramienta(nombre: string, entrada: unknown, ficha: F): ResultadoCambio<F> | null;
  herramientas(): DefHerramienta[];
  textoReglasParaPrompt(): string;
  fichaParaPrompt(ficha: F): string;
}
