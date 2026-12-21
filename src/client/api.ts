// Cliente HTTP mínimo para la API del servidor.
import type { Intencion } from "../engine/srd5/intencion";

export class ErrorApi extends Error {
  constructor(
    mensaje: string,
    public estado: number,
  ) {
    super(mensaje);
  }
}

async function pedir<T>(metodo: string, ruta: string, cuerpo?: unknown): Promise<T> {
  const r = await fetch(ruta, {
    method: metodo,
    headers: cuerpo === undefined ? {} : { "content-type": "application/json" },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    credentials: "same-origin",
  });
  const datos = await r.json().catch(() => ({}));
  if (!r.ok) throw new ErrorApi((datos as { error?: string }).error ?? `Error ${r.status}`, r.status);
  return datos as T;
}

export const api = {
  get: <T>(ruta: string) => pedir<T>("GET", ruta),
  post: <T>(ruta: string, cuerpo?: unknown) => pedir<T>("POST", ruta, cuerpo ?? {}),
  patch: <T>(ruta: string, cuerpo: unknown) => pedir<T>("PATCH", ruta, cuerpo),
  del: <T>(ruta: string) => pedir<T>("DELETE", ruta),
};

export interface EventoSSE {
  evento: string;
  datos: unknown;
}

export interface PeticionTurno {
  accion: string;
  /** Opción del director que se ha elegido. */
  opcion?: number | null;
  /** Acción ya traducida a reglas: botones de combate, conjuros y descansos. */
  intencion?: Intencion | null;
  inspiracion?: boolean;
  reacciones?: string[];
}

/** Envía una acción y va entregando los eventos SSE del turno según llegan. */
export async function jugarTurno(campanaId: string, peticion: PeticionTurno, alEvento: (e: EventoSSE) => void): Promise<void> {
  const r = await fetch(`/api/campanas/${campanaId}/turnos`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(peticion),
    credentials: "same-origin",
  });
  if (!r.ok || !r.body) {
    const d = await r.json().catch(() => ({}));
    throw new ErrorApi((d as { error?: string }).error ?? `Error ${r.status}`, r.status);
  }
  const lector = r.body.pipeThrough(new TextDecoderStream()).getReader();
  let resto = "";
  for (;;) {
    const { value, done } = await lector.read();
    if (done) break;
    resto += value;
    let corte: number;
    while ((corte = resto.indexOf("\n\n")) >= 0) {
      const bloque = resto.slice(0, corte);
      resto = resto.slice(corte + 2);
      let evento = "message";
      const datos: string[] = [];
      for (const linea of bloque.split("\n")) {
        if (linea.startsWith("event:")) evento = linea.slice(6).trim();
        else if (linea.startsWith("data:")) datos.push(linea.slice(5).replace(/^ /, ""));
      }
      if (datos.length) alEvento({ evento, datos: JSON.parse(datos.join("\n")) });
    }
  }
}
