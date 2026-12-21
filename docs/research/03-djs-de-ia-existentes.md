# 03 · DJs de IA existentes

> Datos recogidos el 21-12-2026 de las fichas de App Store, páginas de producto y reseñas. Las reseñas de terceros pueden estar sesgadas (se indica cuándo).

## Old Greg's Tavern

- **Qué es**: RPG de texto en formato mesa, partidas rápidas por **rondas**, sistema propio "DnD-lite". iOS y web. 4,8★ con ~7,7 mil valoraciones en App Store.
- **Funciones**: DJ de IA, hojas de personaje, combate por turnos, mapas que se amplían al explorar, PNJ que recuerdan tu reputación, historias ramificadas, constructor de mundos publicables, **multijugador** por enlace, modo "DJ" que permite corregir errores de la IA.
- **Monetización**: la primera hora gratis; después **pago por ronda**. Adventurer 5 $ pago único = 5 créditos (50 rondas); Hero 15 $/mes = 200 rondas; Legend 25 $/mes = 450 rondas. Paquetes de 10/20/50 créditos de 9,99 $ a 49,99 $. Es decir, unos **0,05-0,10 $ por ronda**.
- **Lo bueno**: libertad total de historia y personaje; atrae a jugadores de D&D que quieren jugar en vez de dirigir; poder corregir a la IA.
- **Quejas**: el **muro de pago por ronda rompe la inmersión**; mal seguimiento de la cronología; **PNJ que saben secretos que no deberían**; **objetos que desaparecen del inventario**; curaciones y cambios de PNJ que no se registran; cierres y bloqueos que pierden lo escrito. Según la comparativa de Friends & Fables (sesgada): sin generación de imágenes, sin mapas tácticos y **sin sistema de lore a largo plazo**.

## AI Dungeon (Latitude)

- **Qué es**: el veterano (2019). Historia libre con modos de entrada *Do / Say / Story / See*.
- **Funciones**: **Story Cards** (fichas de lore que se cargan solo cuando aparece su palabra clave), *Plot Essentials*, *Author's Notes*, resumen de historia, varios modelos (DeepSeek, GLM, 70B…), exportación de datos, generación de imagen; la suscripción cubre también **Voyage**, su plataforma de RPG multijugador.
- **Monetización**: suscripción que compra **contexto** y créditos. Gratis: 4K de contexto, 25 memorias. Journey 14,99 $/mes: 8K (modelos pequeños), 4K en los grandes. Legend 29,99 $: 16K. Mythic 49,99 $: 32K. Ultimate 99,99 $: 32K. Planes "Shadow" solo web hasta 128K.
- **Lo bueno**: plan gratis sin anuncios; límites de contexto publicados; Story Cards (es básicamente un *lorebook*).
- **Quejas**: **memoria débil**, repeticiones y detalles perdidos en historias largas (consecuencia directa de contextos de 4-16K); los modelos grandes tienen *menos* contexto en los planes baratos; desde el 28-09-2026 las cuentas nuevas comparten sus textos para entrenamiento por defecto; rechazos de contenido; fallos y problemas de inicio de sesión.
- **Lección**: es un "narrador de historias", **no un juego con reglas**: no hay motor de dados ni estado de personaje real.

## Artifice (artificerpg.com)

- **Qué es**: juego de navegador gratuito (Early Access, con registro) con DJ de IA.
- **Funciones**: eliges campaña y personaje, describes lo que haces; **un motor de reglas resuelve dados, combate y mecánicas** (D&D 5e 2024 ligeramente modificado; clases Bárbaro, Guerrero, Monje, Pícaro); compañeros reclutables; **mesa 3D con miniatura y dados 3D**; PNJ que recuerdan promesas y **facciones que actúan entre sesiones**. Multijugador planeado.
- **Monetización**: gratis de momento; no se publica modelo de pago.
- **Lección**: es la referencia más cercana a lo que queremos: **narración por IA + reglas por código + mundo que avanza solo**. Su apuesta por 3D es cara de construir y no necesaria para un MVP.

## Otros relevantes

### Friends & Fables (fables.gg)
- Motor de reglas inspirado en 5e, mapas, fichas, combate por turnos, **sistema de lore a largo plazo** que la IA consulta, estudio de imagen, voz (TTS), multijugador hasta 6.
- Gratis: 5-25 turnos de IA al día. Starter 19,95 $/mes (turnos ilimitados), Pro 29,95 $, Legend 39,95 $. Créditos aparte para imagen y voz premium.

### AI Game Master – Dungeon RPG (Digital Dynasty)
- iOS, 4,7★ (~5,7 mil). Creación de personaje y mundo por texto, compañeros con memoria, XP, niveles, dados, objetos; imágenes y vídeos ("Wonders"); narración por voz; multijugador.
- **Fichas de turno**: 25 turnos 0,99 $ · 150 por 4,99 $ · 350 por 9,99 $ (≈ 0,03-0,04 $/turno) + suscripciones de 14,99 a 34,99 $.
- **Quejas**: los turnos se agotan rápido; el combate entra en bucles (enemigo "intocable" tras varios fallos); las aventuras se parecen todas (mazmorra, búnker, mansión); encuentros mal medidos; **no hay menús de inventario ni de misiones** (todo va en el texto).

### Proyectos open source
| Proyecto | Idea clave |
|---|---|
| **Tavern** (t11z, Apache 2.0) | DJ con **Claude** y clave propia; reglas SRD 5.2.1 **en código**, deterministas y testeables; Claude recibe estado estructurado, no el reglamento. Calculan **~0,28 $ por sesión en solitario** y ~0,70 $ para 4 jugadores en 3 h. Docker, web, Discord. |
| **TaleWeaver** (artículo en dev.to) | Turno en **dos pasadas**: un modelo "lógico" valida la acción, hace tiradas d20 ocultas y emite un `GameEvent` JSON que actualiza la BD (SQLite); después un modelo "creativo" narra a partir del resultado ya guardado. |
| **LoreKit** (dev.to) | Motor de reglas puro (`cruncher`) + servidor MCP; la IA llama herramientas como haría un DJ humano; los sistemas son paquetes JSON; **el DJ nunca elige números**; si una herramienta falla, se para y lo dice (sin "arreglos narrativos"). |
| **ChatRPG** (artículo académico, arXiv 2502.19519) | Compara un DJ "estático" (un prompt gigante) con uno **agéntico** (Narrador + Archivista con herramientas). El agéntico gana en 9 de 14 medidas (control, inmersión, coherencia). Ver 04. |

## Patrones comunes

**Lo que funciona (y valoran los usuarios)**
1. Que la IA **recuerde** y retome hechos antiguos (callbacks, PNJ que vuelven).
2. Reglas, daño, curación e inventario que **se sienten de videojuego**: visibles y fiables.
3. Libertad para crear mundo y personaje.
4. Mundo que se mueve solo (facciones, reputación).

**Lo que falla (quejas repetidas)**
1. **Pago por turno / ronda** que corta la inmersión (justo lo que queremos evitar).
2. **Memoria**: contradicciones, objetos que desaparecen, PNJ omniscientes.
3. **Estado oculto en el texto**: sin menú de inventario, misiones o PG.
4. **Combate** en bucle o con resultados absurdos.
5. **Repetición** de estructuras y descripciones.

**Monetización observada**: entre **0,03 y 0,10 $ por turno** para el usuario final, o suscripciones de 15-40 $/mes. Con clave propia y caché, el coste real de API puede estar uno o dos órdenes de magnitud por debajo (ver 05).

## Fuentes

- Old Greg's Tavern en App Store: <https://apps.apple.com/app/id6759301366>
- Comparativa Old Greg's Tavern vs Friends & Fables (fuente sesgada): <https://fables.gg/blog/old-gregs-tavern-vs-friends--fables-plan--feature-comparison>
- Reseña de AI Dungeon (RoboRhythms): <https://www.roborhythms.com/ai-dungeon-review/>
- Planes de AI Dungeon: <https://help.aidungeon.com/memberships-benefits>
- Artifice: <https://artificerpg.com/blog/solo-rpg-games/>
- AI Game Master – Dungeon RPG en App Store: <https://apps.apple.com/app/id6475002750>
- Tavern (open source): <https://t11z.github.io/tavern>
- TaleWeaver: <https://dev.to/jschm42/how-i-built-a-self-hosted-ai-gamemaster-that-actually-enforces-rpg-rules-fastapi-vue-45nm>
- LoreKit: <https://dev.to/matluz/i-built-an-ai-that-gms-full-ttrpg-campaigns-774>
- *Static vs. Agentic Game Master AI* (arXiv): <https://arxiv.org/html/2502.19519v1>
