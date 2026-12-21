import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { env } from "../config/env.js";
import { migrar } from "../db/cliente.js";
import { guardarMundo } from "../db/repos.js";
import { registrarSimulado } from "../dj/claude.js";
import { esquemaMundo } from "../dj/mundo.js";
import { clienteSimulado } from "../dj/simulado.js";
import { crearApp } from "./app.js";

async function cargarMundosPredefinidos(): Promise<void> {
  const dir = path.resolve("content/mundos");
  for (const f of await readdir(dir)) {
    if (!f.endsWith(".json")) continue;
    const m = esquemaMundo.parse(JSON.parse(await readFile(path.join(dir, f), "utf8")));
    await guardarMundo(m, "predefinido");
  }
}

async function main(): Promise<void> {
  registrarSimulado(clienteSimulado);
  await migrar();
  await cargarMundosPredefinidos();

  const app = crearApp();
  // En producción, el mismo servidor sirve la web compilada.
  app.use("/*", serveStatic({ root: "dist/client" }));
  app.get("*", serveStatic({ path: "dist/client/index.html" }));

  serve({ fetch: app.fetch, port: env.PORT, hostname: "0.0.0.0" }, (info) => {
    console.log(`La Taberna escuchando en http://localhost:${info.port}`);
    if (env.djSimulado || !env.ANTHROPIC_API_KEY) console.log("Modo DJ simulado (no se llama a la API de Anthropic).");
  });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
