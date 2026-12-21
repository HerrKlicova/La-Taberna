import type { ReactNode } from "react";

const TRAZOS: Record<string, ReactNode> = {
  historia: <path d="M12 6.5C10 5 7 4.5 3.5 4.8v13.7c3.5-.3 6.5.2 8.5 1.7 2-1.5 5-2 8.5-1.7V4.8C17 4.5 14 5 12 6.5Zm0 0v13.5" />,
  personas: <path d="M4.5 4h9v6.5c0 3.5-2 5.7-4.5 7-2.5-1.3-4.5-3.5-4.5-7V4ZM13.5 7h6v5.5c0 3-1.7 4.9-3.8 6-.9-.5-1.7-1.1-2.4-1.9" />,
  habilidades: <path d="M12 2.5l8.3 4.7v9.6L12 21.5l-8.3-4.7V7.2L12 2.5Zm0 4.7l-5 8.3h10l-5-8.3Zm0 0V2.5M7 15.5l-3.3 1.3M17 15.5l3.3 1.3M12 21.5l-5-6M12 21.5l5-6" />,
  misiones: <path d="M6 21.5V3M6 4h12.5l-3 4.5 3 4.5H6" />,
  mochila: <path d="M6 10a6 6 0 0 1 12 0v9.5c0 .8-.5 1.3-1.3 1.3H7.3c-.8 0-1.3-.5-1.3-1.3V10Zm3.3-5.3V3.5h5.4v1.2M6 13.5h12M10 13.5v2.7h4v-2.7" />,
  ajustes: <path d="M4 7h9m4.5 0H20M4 12h2.5m4.5 0h9M4 17h9m4.5 0H20M15.2 5v4M8.7 10v4M15.2 15v4" />,
  atras: <path d="M14.5 5L7.5 12l7 7" />,
  cerrar: <path d="M6 6l12 12M18 6L6 18" />,
  enviar: <path d="M4 12h15M13 6l6 6-6 6" />,
  abajo: <path d="M12 5v14M6 13l6 6 6-6" />,
  moneda: <path d="M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17ZM8 14.5h8l.7-5-2.7 2-2-3.5-2 3.5-2.7-2 .7 5Z" />,
  vida: <path d="M12 20S4 15 4 9.3A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.3C20 15 12 20 12 20Z" />,
  xp: <path d="M12 3l2.3 6 6.2.3-4.9 3.9 1.7 6.1L12 15.8l-5.3 3.5 1.7-6.1-4.9-3.9L9.7 9 12 3Z" />,
  condicion: <path d="M12 3.5c3.5 4.2 5.7 7.3 5.7 10.6a5.7 5.7 0 0 1-11.4 0C6.3 10.8 8.5 7.7 12 3.5Z" />,
  arma: <path d="M19.5 4.5L9.5 14.5M19.5 4.5l-4.5.7L8 12.2l3.8 3.8 7-7 .7-4.5ZM6 12.5l5.5 5.5M8.2 15.8L4.5 19.5" />,
  armadura: <path d="M5 5l4-1.5c.8 1.5 5.2 1.5 6 0L19 5l1 4.5-2.5 1.3V20h-11v-9.2L4 9.5 5 5ZM12 5v15" />,
  consumible: <path d="M9.5 3.5h5M10.5 3.5v5L6.3 16c-1.1 2.2.2 4.5 2.7 4.5h6c2.5 0 3.8-2.3 2.7-4.5l-4.2-7.5v-5M7.7 14h8.6" />,
  objeto: <path d="M12 3.5l7.5 4v9L12 20.5l-7.5-4v-9L12 3.5Zm-7.5 4l7.5 4 7.5-4M12 11.5v9" />,
  deshacer: <path d="M8.5 5L4 9.5 8.5 14M4 9.5h10a5.5 5.5 0 0 1 0 11h-3" />,
  borrar: <path d="M5 7h14M9.5 7V4.5h5V7M7 7l1 13h8l1-13M10.5 10.5v6M13.5 10.5v6" />,
  azar: <path d="M12 2.5l8.3 4.7v9.6L12 21.5l-8.3-4.7V7.2L12 2.5Zm0 4.7l-5 8.3h10l-5-8.3Z" />,
  mas: <path d="M12 5v14M5 12h14" />,
  si: <path d="M5.5 12.5l4.2 4.2L18.5 7.5" />,
  ficha: <path d="M6 3.5h12v17H6v-17ZM9 8h6M9 12h6M9 16h3.5" />,
  conjuros: <path d="M5 19.5L15.5 9M17.5 3.5v4M15.5 5.5h4M9 3.8v3M7.5 5.3h3M19 12.5v3M17.5 14h3M14 7.5l2.5 2.5" />,
  descanso: <path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10Z" />,
  dano: <path d="M12 3l2 5.5 5.5-2-2.5 5 4 3.5-5.5.5L14.5 21 12 16.5 9 21l-.5-5.5L3 15l4-3.5-2.5-5 5.5 2L12 3Z" />,
  escudo: <path d="M12 3l7.5 2.5V12c0 4.5-3.2 7.5-7.5 9-4.3-1.5-7.5-4.5-7.5-9V5.5L12 3Z" />,
  subir: <path d="M12 19V6M6 12l6-6 6 6" />,
  chevron: <path d="M6 9.5l6 6 6-6" />,
};

export function Icono({ n, className = "" }: { n: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`icono ${className}`} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {TRAZOS[n]}
    </svg>
  );
}

/** Silueta de dado de 20 caras con un número dentro. */
export function Dado20({ valor, clase = "", lleno = false }: { valor: ReactNode; clase?: string; lleno?: boolean }) {
  return (
    <span className={`dado20 ${lleno ? "lleno" : ""} ${clase}`}>
      <svg viewBox="0 0 48 52" aria-hidden="true">
        <path className="cuerpo" d="M24 2L45 14V38L24 50 3 38V14Z" />
        <path className="aristas" d="M24 2V9M45 14L39 17M3 14L9 17M3 38L10 36M45 38L38 36M24 50V43" />
      </svg>
      <span>{valor}</span>
    </span>
  );
}
