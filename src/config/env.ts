import { z } from "zod";

const esquema = z.object({
  ANTHROPIC_API_KEY: z.string().optional(),
  DATABASE_URL: z.string().default("file:local.db"),
  DATABASE_AUTH_TOKEN: z.string().optional(),
  APP_PASSWORD: z.string().optional(),
  SESSION_SECRET: z.string().default("desarrollo-local-no-usar-en-produccion"),
  LIMITE_MENSUAL_USD: z.coerce.number().min(0).default(0),
  DJ_SIMULADO: z.string().optional(),
  PORT: z.coerce.number().default(3000),
  NODE_ENV: z.string().optional(),
});

const crudo = esquema.parse(process.env);

export const env = {
  ...crudo,
  ANTHROPIC_API_KEY: crudo.ANTHROPIC_API_KEY || undefined,
  APP_PASSWORD: crudo.APP_PASSWORD || undefined,
  DATABASE_AUTH_TOKEN: crudo.DATABASE_AUTH_TOKEN || undefined,
  djSimulado: crudo.DJ_SIMULADO === "1" || crudo.DJ_SIMULADO === "true",
  produccion: crudo.NODE_ENV === "production",
};

if (env.produccion && !env.APP_PASSWORD) {
  console.warn("AVISO: APP_PASSWORD no está definida; la web está abierta a cualquiera.");
}
if (env.produccion && env.SESSION_SECRET === "desarrollo-local-no-usar-en-produccion") {
  console.warn("AVISO: define SESSION_SECRET en producción.");
}
