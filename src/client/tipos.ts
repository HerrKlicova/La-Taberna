import type { Escena } from "../comun/escenas";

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
  nieve?: boolean;
  momento?: string;
  escena?: Escena;
  /** Nombres propios del mundo, para sugerir uno al crear el personaje. */
  nombres?: string[];
}

export interface CampanaResumen {
  id: string;
  titulo: string;
  personaje: string;
  mundo: string;
  sistema_id: string;
  lugar: string;
  momento: string;
  escena: Escena;
  nieve: boolean;
  extracto: string;
  ficha: Partial<FichaD20>;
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
  sistema?: string;
  tipo: string;
  movimiento: string;
  nombreMovimiento: string;
  atributo: string | null;
  dados: Record<string, unknown>;
  grado: string;
  giro: boolean;
}

export interface DadosD20 {
  d20: number;
  modificador: number;
  bonificacion: number;
  confianza?: number;
  pnj?: string | null;
  total: number;
  cd: number;
  dificultad: string;
  motivo?: string;
  mejora?: number | null;
}

export interface Opcion {
  texto: string;
  habilidad: string | null;
  dificultad: string | null;
  pnj?: string | null;
}

export interface ObjetoD20 {
  nombre: string;
  tipo: "arma" | "armadura" | "consumible" | "objeto";
  detalle: string;
  equipado: boolean;
}

export interface MisionD20 {
  id: string;
  titulo: string;
  descripcion: string;
  objetivo: string;
  estado: "activa" | "completada" | "fallida";
  notas: string[];
  xp: number;
}

export interface FichaD20 {
  arquetipo: string;
  nivel: number;
  xp: number;
  vida: number;
  vidaMax: number;
  monedas: number;
  habilidades: Record<string, { mod: number; usos: number }>;
  inventario: ObjetoD20[];
  misiones: MisionD20[];
  condiciones: string[];
}

export interface ReglasD20 {
  arquetipos: { id: string; nombre: string; descripcion: string; mods: Record<string, number>; inventario: { nombre: string; tipo: string; detalle: string }[]; monedas: number }[];
  habilidades: { id: string; nombre: string; grupo: string }[];
  dificultades: Record<string, { nombre: string; cd: number }>;
}

export interface CambioTurno {
  herramienta: string;
  ok: boolean;
  mensaje: string;
  entrada?: Record<string, unknown>;
  datos?: Record<string, unknown>;
  automatico?: boolean;
}

export interface Escenario {
  lugar?: string;
  momento?: string;
  escena?: Escena;
}

export interface Turno {
  numero: number;
  escena: number;
  accion_jugador: string;
  narracion: string;
  mecanica: ResultadoMecanico[];
  cambios: CambioTurno[];
  coste_usd: number;
  escenario?: Escenario;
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
    sistema_id: string;
    estado_mundo: { lugar_actual: string; lugares_visitados: string[]; relojes: Reloj[]; momento?: string; escena: Escena; opciones?: (Opcion | string)[] };
    mundo: { id: string; nombre: string; inicio: string; lugares?: string[]; facciones?: string[]; nieve: boolean; inicial: Required<Escenario> };
  };
  personaje: { nombre: string; descripcion: string; trasfondo: string; ficha: Ficha | FichaD20 };
  pnjs: Pnj[];
  turnos: Turno[];
  costeCampana: number;
}

export interface Pnj {
  id: string;
  nombre: string;
  descripcion: string;
  actitud: string;
  estado: string;
  ubicacion: string;
  confianza?: number;
  relacion?: string;
  presente?: boolean;
  recuerdos?: { turno: number; cambio: number; motivo: string }[];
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
  opciones: Opcion[];
  uso: UsoTurno;
  costeCampana: number;
  costeMes: number;
}
