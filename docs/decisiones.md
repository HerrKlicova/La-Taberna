# Registro de decisiones

Decisiones tomadas sin preguntar cuando algo era ambiguo (se eligió la opción más sencilla). Cualquiera se puede revertir.

| Fecha | Fase | Decisión | Motivo |
|---|---|---|---|
| 2026-12-21 | 0 | La investigación se escribe en español, en `docs/research/`, un archivo por punto (`01`…`06`) más `00-conclusiones.md`. | Idioma del proyecto; numeración = orden de lectura. |
| 2026-12-21 | 0 | "Artifice" se identifica como **artificerpg.com** (juego de navegador con DJ de IA y reglas 5e). | Es el único producto con ese nombre que encaja con la descripción. |
| 2026-12-21 | 0 | Los costes se estiman con un turno tipo de ~11.000 tokens de entrada y ~500 de salida, en lugar de medirlos con la API. | Aún no hay código ni clave configurada; se medirán con `usage` en la Fase 2. |
| 2026-12-21 | 0 | Precios tomados de la documentación oficial de Anthropic a 21-12-2026; los precios de imagen, de agregadores públicos (nov-dic 2026). | Fuente oficial para la API; para imagen no hay una fuente única. |
| 2026-12-21 | 0 | **Todo el proyecto se aloja en la nube** (hosting, base de datos y despliegue), sin depender de un ordenador físico. SQLite solo en su versión gestionada en la nube (Turso/libSQL o Cloudflare D1). | Requisito de Eugenio (por voz, 21-12-2026). |
| 2026-12-21 | 0 | El contenedor de Claude Code en la nube sirve para desarrollar, **no para alojar** la web: es efímero. La web irá en un hosting propio. | El contenedor se recicla tras un tiempo de inactividad. |
| 2026-12-21 | 0 | Las licencias de Pathfinder 2e (ORC) y de OSE/Basic Fantasy (OGL) se citan sin verificar. | No afectan a la recomendación. |
