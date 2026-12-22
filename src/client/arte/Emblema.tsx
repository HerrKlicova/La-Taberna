import type { ReactNode } from "react";
import { azarDe } from "./pincel";

// Heráldica generada: cada persona tiene un escudo propio que sale de su nombre.

/** Figuras del escudo, dibujadas en un cuadro de 24×24. */
export const FIGURAS: Record<string, ReactNode> = {
  luna: <path d="M15 3a9.5 9.5 0 1 0 5.5 14.5A8.6 8.6 0 0 1 15 3Z" />,
  llave: <path fillRule="evenodd" d="M7.5 2a4.7 4.7 0 0 0-1.2 9.2V22h2.6v-2h3v-2.6h-3v-1.6h2.4v-2.5H8.9v-2.1A4.7 4.7 0 0 0 7.5 2Zm0 2.5a2.2 2.2 0 1 1 0 4.4 2.2 2.2 0 0 1 0-4.4Z" transform="translate(4)" />,
  espada: <path d="M12 1l1.9 3v10.5h4.3v2.2h-4.3v3.1a1.9 1.9 0 1 1-3.8 0v-3.1H5.8v-2.2h4.3V4L12 1Z" />,
  copa: <path d="M5 3h14c0 6-2 9.6-5.7 10.4v4.3l3.7 1.5V21H7v-1.8l3.7-1.5v-4.3C7 12.6 5 9 5 3Z" />,
  pino: <path d="M12 1l4.3 6h-2.2l4 5.2h-2.6l4.5 5.8h-6.6V23h-2.8v-5H4l4.5-5.8H5.9l4-5.2H7.7L12 1Z" />,
  pluma: <path d="M20 2C11 3 6 8 5.5 15.5L3 21.5l1.6.7 2-4.7C14 17.5 19.5 12 20 2Zm-3 4c-3.5 2.3-6.5 5.5-8.7 9.3C10 11 12.7 8 17 6Z" />,
  ojo: <path fillRule="evenodd" d="M12 5.5C6.5 5.5 3 9.5 1.5 12 3 14.5 6.5 18.5 12 18.5S21 14.5 22.5 12C21 9.5 17.5 5.5 12 5.5Zm0 2.3a4.2 4.2 0 1 1 0 8.4 4.2 4.2 0 0 1 0-8.4Zm0 2.3a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 0 0 0-3.8Z" />,
  corona: <path d="M2.5 6l5 4.5L12 3l4.5 7.5 5-4.5-2 11h-15l-2-11ZM4.5 18.7h15V21h-15v-2.3Z" />,
  torre: <path d="M5 2h3v2.5h2.5V2h3v2.5H16V2h3v7l-2 1.5V22h-3.3v-4a1.7 1.7 0 0 0-3.4 0v4H7V10.5L5 9V2Z" />,
  estrella: <path d="M12 1l2.3 7.2L21.5 6l-4.8 6 4.8 6-7.2-2.2L12 23l-2.3-7.2L2.5 18l4.8-6-4.8-6 7.2 2.2L12 1Z" />,
  pez: <path fillRule="evenodd" d="M2 12c3-5 8.5-6.3 14-1.8L21.5 6c-.8 4-.8 8 0 12L16 13.8C10.5 18.3 5 17 2 12Zm4.7-1.8a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6Z" />,
  campana: <path d="M10.7 1.5h2.6v2c3.5.7 4.7 3.5 4.7 7 0 3.3.7 5 2.5 6.5v1.5h-17V17C5.3 15.5 6 13.8 6 10.5c0-3.5 1.2-6.3 4.7-7v-2ZM9.5 20h5a2.5 2.5 0 0 1-5 0Z" />,
  llama: <path d="M13 1c.8 4.7 6.5 7.3 6.5 13.5A7.4 7.4 0 0 1 12 22a7.4 7.4 0 0 1-7.5-7.5c0-3.2 1.7-5 3-7 .4 1.7 1 2.7 2 3.3C9.3 7 10.5 3.5 13 1Zm-.8 11.5c-1.7 1.6-3 3-3 4.9a2.9 2.9 0 0 0 5.8 0c0-1.9-1.7-3-2.8-4.9Z" fillRule="evenodd" />,
  hoja: <path d="M20.5 3C10 2.5 4 7 4 13.5c0 1.7.4 3 1.2 4.2L3 21l1.5 1 2.3-3.2c1.2.8 2.6 1.2 4.2 1.2 6.5 0 10-6.5 9.5-17ZM16 7.5c-1.5 4-4 7-7.5 9.2C11 13.5 13 11 16 7.5Z" fillRule="evenodd" />,
  arco: (
    <path d="M3.4 1.4C14 1.6 22.4 10 22.6 20.6L20.3 20.8C18.6 11.9 12.1 5.4 3.2 3.7ZM3.3 3.1L6.6 17.4 20.9 20.7 21.1 19.6 7.7 16.3 4.4 2.9ZM2.2 20.1L15.9 6.4 17.6 8.1 3.9 21.8ZM22.6 1.4L20.6 9.2 14.8 3.4ZM.8 18.2L4 17.6 6.4 20 5.8 23.2 3.6 20.4Z" />
  ),
  laud: <path d="M17.5 1l3.5 3.5-1.7 1.7-.8-.4-4.2 4.2c1.8 3 1.3 6.5-1.3 9.2-3 3-7.3 3.3-9.6 1S1.5 13.8 4.5 10.8c2.6-2.6 6.2-3.1 9.2-1.3l-.9.7 4.1-4.2-.4-.8L17.5 1ZM8.3 11.7a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.8Z" fillRule="evenodd" transform="translate(.8 .8)" />,
  baston: <path d="M12 .6L15.2 5.4 12 10.2 8.8 5.4ZM4.6 3.6L7 6.6C7.4 9.6 9.3 11.4 12 11.4S16.6 9.6 17 6.6L19.4 3.6C19.9 9.4 17.3 12.9 13.4 13.6V23.4H10.6V13.6C6.7 12.9 4.1 9.4 4.6 3.6Z" />,
  dagas: <path d="M4 2l8 8 8-8 .5 3.5-6.7 6.7 2.7 2.7 1.7-1.2 1.3 1.3-1.9 1.9 3 3-1.7 1.7-3-3-1.9 1.9-1.3-1.3 1.2-1.7L12 14l-2 2 1.3 1.7-1.3 1.3-1.9-1.9-3 3L3.4 18.5l3-3-1.9-1.9 1.3-1.3 1.7 1.2 2.7-2.7L3.5 5.5 4 2Z" />,
  hacha: <path d="M10.7 1.5h2.6v3C16 4.6 18.7 3.4 20.6 2c2.2 4.2 2.2 8.8 0 13-1.9-1.4-4.6-2.6-7.3-2.5v10h-2.6v-10C8 12.4 5.3 13.6 3.4 15c-2.2-4.2-2.2-8.8 0-13 1.9 1.4 4.6 2.6 7.3 2.5v-3Z" />,
  sol: <path d="M12 7.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9ZM12 .8l1.5 4.9h-3L12 .8Zm0 22.4l-1.5-4.9h3L12 23.2ZM.8 12l4.9-1.5v3L.8 12Zm22.4 0l-4.9 1.5v-3l4.9 1.5ZM4.1 4.1l4.5 2.4-2.1 2.1-2.4-4.5Zm15.8 15.8l-4.5-2.4 2.1-2.1 2.4 4.5ZM19.9 4.1l-2.4 4.5-2.1-2.1 4.5-2.4ZM4.1 19.9l2.4-4.5 2.1 2.1-4.5 2.4Z" />,
  escudo: <path fillRule="evenodd" d="M12 1.2L21 4v8.2c0 5.2-3.6 9-9 10.8-5.4-1.8-9-5.6-9-10.8V4l9-2.8Zm-1.5 4.9v3.7H6.9v3h3.6v6h3v-6h3.6v-3h-3.6V6.1h-3Z" />,
  loto: <path d="M12 2.5c3.4 4.5 3.4 10.5 0 15.5-3.4-5-3.4-11 0-15.5ZM2.5 8.5c4.6.4 7.2 4.2 8 9.7C5.9 17.6 2.9 14.2 2.5 8.5Zm19 0c-.4 5.7-3.4 9.1-8 9.7.8-5.5 3.4-9.3 8-9.7Z" />,
  cuervo: <path d="M22 5.5l-4.2-.3C17 3.5 15.7 2.8 14 3c-2.7.3-3.8 2.4-4.3 4.7C8.6 12.3 5.5 15 1.5 17l5.7-.5-2 3 4-2.2.3 4.2h1.6l.3-4.2 1-.2 1 4h1.6l-.7-4.7C18 14 19.3 10.8 18.5 7.2L22 5.5ZM15 5.2a.9.9 0 1 1 0 1.8.9.9 0 0 1 0-1.8Z" fillRule="evenodd" />,
};

/** Figuras de las acciones de combate, con el mismo trazo que las de los escudos. */
export const ACTOS: Record<string, ReactNode> = {
  ...FIGURAS,
  puno: <path d="M5 9.5C5 8 6 7 7.3 7c.3-1.3 1.2-2 2.4-2 .9 0 1.6.4 2 1.1.4-.6 1.1-1 2-1 1.1 0 2 .7 2.3 1.7 1.7-.2 3 .9 3 2.7v4.5c0 2-.8 3.3-2 4.3V22H8v-3.5c-1.9-1.2-3-3-3-5.3V9.5Zm2 2.2h7.3c1.3 0 2.2 1 2.2 2.1h-3.7v1.4H18.5v-1.7c0-2-1.6-3.3-3.7-3.3H7v1.5Z" fillRule="evenodd" />,
  garra: <path d="M5 2c3.5 5 4.5 11.5 2.5 20C4.5 15.5 3.5 9 5 2Zm6.5-1c3.5 6 4.3 13.5 1.8 22-3.3-7-4-14.5-1.8-22ZM18 2c3 5.5 3.3 12 .8 19.5C16 15 15.5 8.5 18 2Z" />,
  lanza: <path d="M21.5 2.5l-1.7 8-2.5-1.3L5 21.5 2.5 19 14.8 6.7l-1.3-2.5 8-1.7Z" />,
  maza: <path d="M16 1l1.5 2.8L20.7 3l-.6 3.2L23 8l-2.8 1.7.6 3.2-3.2-.6L16 15l-1.9-2.7-1 .2L4.5 22.5 1.5 19.5 11.7 10.9l.1-1L9 8l2.8-1.8-.6-3.2 3.2.7L16 1Z" />,
  copo: <path d="M10.8 1h2.4v3.3l2.2-1.5 1.2 1.9-3.4 2.3v2.9l2.5-1.5.3-4 2.3.1-.2 2.7 2.9-1.7 1.2 2.1-2.9 1.7 2.4 1.2-1 2-3.7-1.7-2.6 1.5 2.6 1.5 3.7-1.7 1 2-2.4 1.2 2.9 1.7-1.2 2.1-2.9-1.7.2 2.7-2.3.1-.3-4-2.5-1.5V17l3.4 2.3-1.2 1.9-2.2-1.5V23h-2.4v-3.3l-2.2 1.5-1.2-1.9 3.4-2.3v-2.9l-2.5 1.5-.3 4-2.3-.1.2-2.7L3 18.5l-1.2-2.1 2.9-1.7-2.4-1.2 1-2L7 13.2l2.6-1.2L7 10.5l-3.7 1.7-1-2L4.7 9 1.8 7.3 3 5.2l2.9 1.7-.2-2.7 2.3-.1.3 4 2.5 1.5V7L7.4 4.7l1.2-1.9 2.2 1.5V1Z" />,
  rayo: <path d="M14.5 1L4 13.5h6.2L8 23 20 9.5h-6.7L17 1h-2.5Z" />,
  gota: <path fillRule="evenodd" d="M12 1.5c4.8 5.7 7.5 9.7 7.5 13.5a7.5 7.5 0 0 1-15 0C4.5 11.2 7.2 7.2 12 1.5ZM8 14.5c0 2.8 1.7 4.7 4.3 5v-1.9c-1.5-.3-2.4-1.4-2.4-3.1H8Z" />,
  calavera: <path fillRule="evenodd" d="M12 1.5c5.5 0 9 3.7 9 8.7 0 3.2-1.3 5.4-3.5 6.8v4.5h-2.7v-2.3h-1.5v2.3h-2.6v-2.3H9.2v2.3H6.5V17C4.3 15.6 3 13.4 3 10.2c0-5 3.5-8.7 9-8.7ZM8.2 9a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6Zm7.6 0a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6ZM12 13.5l-1.2 2.5h2.4L12 13.5Z" />,
  onda: <path d="M3 9.5h4L12.5 4v16L7 14.5H3v-5Zm12-1.7c2.2 2.3 2.2 6.1 0 8.4l1.5 1.5c3-3.1 3-8.3 0-11.4L15 7.8Zm3.3-3.3c4 4.1 4 10.9 0 15l1.5 1.5c4.9-4.9 4.9-13.1 0-18l-1.5 1.5Z" />,
  corazon: <path fillRule="evenodd" d="M12 21.5C5.5 17 1.5 13 1.5 8.3A5.5 5.5 0 0 1 12 6a5.5 5.5 0 0 1 10.5 2.3C22.5 13 18.5 17 12 21.5ZM10.7 8.5v2.7H8v2.6h2.7v2.7h2.6v-2.7H16v-2.6h-2.7V8.5h-2.6Z" />,
  guardia: <path fillRule="evenodd" d="M12 1.2L21 4v8.2c0 5.2-3.6 9-9 10.8-5.4-1.8-9-5.6-9-10.8V4l9-2.8Zm0 2.9L5.7 6.1v6.1c0 3.8 2.4 6.5 6.3 8V4.1Z" />,
  capucha: <path fillRule="evenodd" d="M12 1.5c5 2 8 6.5 8 12.5 0 3.3-.7 6-1.7 8.5H5.7C4.7 20 4 17.3 4 14 4 8 7 3.5 12 1.5Zm0 6.5c-2.8 1.2-4.3 3.5-4.3 6.3 0 2.2 1.6 3.9 4.3 5 2.7-1.1 4.3-2.8 4.3-5 0-2.8-1.5-5.1-4.3-6.3Z" />,
  huida: <path d="M3 2h10v5h-2.7V4.7H5.7v14.6h4.6V17H13v5H3V2Zm12.5 4.5L22 12l-6.5 5.5v-4H8.5v-3h7v-4Z" />,
  frasco: <path fillRule="evenodd" d="M8 1.5h8V4h-1.2v4.5l5 9c1.3 2.4-.2 5-2.9 5H7.1c-2.7 0-4.2-2.6-2.9-5l5-9V4H8V1.5ZM11.7 4v5.2L9 14h6l-2.7-4.8V4h-.6Z" />,
  furia: <path d="M12 1l2.5 5.8L19.8 3l-1.4 6.2 5.1 1.3-4.6 3.2 3.3 4.8-6-.6-.8 5.6L12 19l-3.4 4.5-.8-5.6-6 .6 3.3-4.8L.5 10.5l5.1-1.3L4.2 3l5.3 3.8L12 1Z" />,
  diana: <path fillRule="evenodd" d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20Zm0 2.7a7.3 7.3 0 1 0 0 14.6 7.3 7.3 0 0 0 0-14.6Zm0 2.6a4.7 4.7 0 1 1 0 9.4 4.7 4.7 0 0 1 0-9.4Zm0 2.7a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z" />,
};

export const FIGURA_CLASE: Record<string, string> = {
  barbaro: "hacha",
  bardo: "laud",
  brujo: "ojo",
  clerigo: "sol",
  druida: "hoja",
  explorador: "arco",
  guerrero: "espada",
  hechicero: "llama",
  mago: "baston",
  monje: "loto",
  paladin: "escudo",
  picaro: "dagas",
};

const COMUNES = ["luna", "llave", "copa", "pino", "pluma", "ojo", "corona", "torre", "estrella", "pez", "campana", "llama", "cuervo"];

const HUESO = "#ece3d0";
const TINTAS = ["#8c2f22", "#23525c", "#a06a1c", "#48592f", "#5a3454", "#2b3550", "#6b3a22"];

const ESCUDO = "M6 5H94V58C94 86 74 105 50 115C26 105 6 86 6 58Z";

const DIVISIONES: ((c: string) => ReactNode)[] = [
  () => null,
  (c) => <path d="M50 0H100V120H50Z" fill={c} />,
  (c) => <path d="M0 0H100V36H0Z" fill={c} />,
  (c) => <path d="M0 0H100L0 100Z" fill={c} />,
  (c) => <path d="M50 0H100V60H50ZM0 60H50V120H0Z" fill={c} />,
  (c) => <path d="M0 78L50 44 100 78V104L50 70 0 104Z" fill={c} />,
  (c) => <path d="M0 0H18V120H0ZM82 0H100V120H82Z" fill={c} />,
  (c) => <path d="M20 0H40V120H20ZM60 0H80V120H60Z" fill={c} />,
];

export function Emblema({ nombre, figura, className = "" }: { nombre: string; figura?: string; className?: string }) {
  const r = azarDe(`escudo ${nombre.toLocaleLowerCase("es")}`);
  for (let i = 0; i < 3; i++) r();
  const campo = TINTAS[Math.floor(r() * TINTAS.length)]!;
  const otra = TINTAS[(TINTAS.indexOf(campo) + 1 + Math.floor(r() * (TINTAS.length - 1))) % TINTAS.length]!;
  const division = DIVISIONES[Math.floor(r() * DIVISIONES.length)]!;
  const fig = figura ?? COMUNES[Math.floor(r() * COMUNES.length)]!;
  const claro = r() < 0.28;
  const fondo = claro ? HUESO : campo;
  const id = `e${Math.floor(r() * 1e9).toString(36)}`;
  return (
    <svg viewBox="0 0 100 120" className={`emblema ${className}`} aria-hidden="true">
      <clipPath id={id}>
        <path d={ESCUDO} />
      </clipPath>
      <g clipPath={`url(#${id})`}>
        <rect width="100" height="120" fill={fondo} />
        <g opacity={claro ? 0.32 : 1}>{division(claro ? campo : otra)}</g>
        {/* Rayado de grabado en el lado de sombra. */}
        <g stroke={claro ? campo : "#0b0c10"} strokeOpacity={claro ? 0.4 : 0.34} strokeWidth="1.5">
          {Array.from({ length: 13 }, (_, i) => (
            <path key={i} d={`M${100} ${10 + i * 8.5}L${66 + ((i * 7) % 5) * 3 + i} ${14 + i * 8.5}`} />
          ))}
        </g>
      </g>
      <g transform="translate(19 21) scale(2.58)" fill={claro ? campo : HUESO}>
        {ACTOS[fig] ?? FIGURAS.estrella}
      </g>
      <path d={ESCUDO} fill="none" stroke="var(--borde-escudo)" strokeWidth="4" />
    </svg>
  );
}
