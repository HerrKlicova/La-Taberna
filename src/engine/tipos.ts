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

export type Recurso = "salud" | "espiritu" | "suministros" | "impulso";

/** Consecuencia que el narrador DEBE aplicar tras un éxito débil o un fallo. */
export interface ConsecuenciaExigida {
  /** Recursos entre los que el narrador puede elegir para pagar el coste. */
  opciones: Recurso[];
  /** Cuánto debe bajar (en total) uno de esos recursos. */
  cantidad: number;
  /** Lo que se aplica si el narrador no aplica nada. */
  porDefecto: { recurso: Recurso; cantidad: number };
}

export interface ResultadoMecanico {
  tipo: "accion" | "progreso";
  movimiento: string;
  nombreMovimiento: string;
  atributo: string | null;
  dados: {
    accion?: number;
    /** Valor de la tirada de acción tras modificadores (máx. 10). */
    puntuacion: number;
    desafio: [number, number];
    impulsoCancela?: boolean;
  };
  grado: GradoResultado;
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

export interface SistemaReglas<F> {
  id: string;
  nombre: string;
  validarFicha(datos: unknown): F;
  crearFicha(entrada: unknown): F;
  movimientos: DefMovimiento[];
  resolver(peticion: PeticionMovimiento, ficha: F, rng: Rng): { ficha: F; resultado: ResultadoMecanico };
  /** Aplica un cambio a la ficha propuesto por el narrador (validado). */
  aplicarHerramienta(nombre: string, entrada: unknown, ficha: F): ResultadoCambio<F> | null;
  herramientas(): DefHerramienta[];
  textoReglasParaPrompt(): string;
  fichaParaPrompt(ficha: F): string;
}
