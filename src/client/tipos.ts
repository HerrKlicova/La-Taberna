// Tipos que devuelve la API (copias ligeras de los del servidor).

export interface Config {
  modelos: { id: string; nombre: string }[];
  sistemas: { id: string; nombre: string }[];
  djSimulado: boolean;
  limiteMensualUsd: number;
  costeMes: number;
}

export interface MundoResumen {
  id: string;
  nombre: string;
  descripcion: string;
  sistema_id: string;
}

export interface CampanaResumen {
  id: string;
  titulo: string;
  personaje: string;
  mundo: string;
  turno_actual: number;
  modelo_narrador: string;
  coste_usd: number;
  actualizado_en: string;
}

export interface Pista {
  id: string;
  tipo: "voto" | "combate" | "viaje";
  titulo: string;
  rango: string;
  ticks: number;
  terminada: boolean;
}

export interface Ficha {
  atributos: Record<string, number>;
  salud: number;
  espiritu: number;
  suministros: number;
  impulso: number;
  impulsoMax: number;
  impulsoReinicio: number;
  experiencia: number;
  pistas: Pista[];
  inventario: string[];
  condiciones: string[];
}

export interface ResultadoMecanico {
  tipo: "accion" | "progreso";
  movimiento: string;
  nombreMovimiento: string;
  atributo: string | null;
  dados: { accion?: number; puntuacion: number; desafio: [number, number]; impulsoCancela?: boolean };
  grado: "exito_fuerte" | "exito_debil" | "fallo";
  giro: boolean;
}

export interface CambioTurno {
  herramienta: string;
  ok: boolean;
  mensaje: string;
  automatico?: boolean;
}

export interface Turno {
  numero: number;
  escena: number;
  accion_jugador: string;
  narracion: string;
  mecanica: ResultadoMecanico[];
  cambios: CambioTurno[];
  coste_usd: number;
}

export interface Reloj {
  nombre: string;
  segmentos: number;
  total: number;
}

export interface Partida {
  campana: {
    id: string;
    titulo: string;
    modelo_narrador: string;
    turno_actual: number;
    estado_mundo: { lugar_actual: string; lugares_visitados: string[]; relojes: Reloj[]; opciones?: string[] };
    mundo: { id: string; nombre: string; inicio: string };
  };
  personaje: { nombre: string; descripcion: string; trasfondo: string; ficha: Ficha };
  pnjs: { id: string; nombre: string; descripcion: string; actitud: string; estado: string; ubicacion: string }[];
  turnos: Turno[];
  costeCampana: number;
}

export interface UsoTurno {
  llamadas: number;
  input: number;
  cacheWrite: number;
  cacheRead: number;
  output: number;
  costeUsd: number;
}

export interface ResultadoTurno {
  numero: number;
  narracion: string;
  opciones: string[];
  uso: UsoTurno;
  costeCampana: number;
  costeMes: number;
}
