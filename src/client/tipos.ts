import type { Escena } from "../comun/escenas";
import type { Ficha5e } from "../engine/srd5/ficha";
import type { Mecanica } from "../engine/srd5/tiradas";
import type { Cambio } from "../engine/tipos";

// Tipos que devuelve la API (copias ligeras de los del servidor).

export interface Config {
  modelos: { id: string; nombre: string }[];
  sistemas: { id: string; nombre: string; atribucion: string }[];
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
  ficha: { nivel?: number; clase?: string };
  turno_actual: number;
  modelo_narrador: string;
  coste_usd: number;
  actualizado_en: string;
}

export interface Opcion {
  texto: string;
  habilidad: string | null;
  dificultad: string | null;
  pnj?: string | null;
}

/** Tirada guardada por los reglamentos anteriores: solo se enseña en los turnos viejos. */
export interface TiradaAntigua {
  nombreMovimiento: string;
  grado: string;
  dados: Record<string, unknown>;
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
  mecanica: (Mecanica | TiradaAntigua)[];
  /** Los de los turnos antiguos tienen otra forma y no se enseñan. */
  cambios: (Cambio | { herramienta: string })[];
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
    /** Falso si se empezó con un reglamento anterior: hace falta una ficha nueva. */
    vigente: boolean;
    conversion_turno: number;
    estado_mundo: { lugar_actual: string; lugares_visitados: string[]; relojes: Reloj[]; momento?: string; escena: Escena; opciones: Opcion[] };
    mundo: { id: string; nombre: string; inicio: string; lugares?: string[]; facciones?: string[]; nieve: boolean; inicial: Required<Escenario> };
  };
  personaje: { nombre: string; descripcion: string; trasfondo: string; ficha: Ficha5e };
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
