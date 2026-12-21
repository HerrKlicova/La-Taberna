# 04 · Fallos típicos de un LLM como DJ y cómo evitarlos

## Evidencia

- **ChatRPG** (arXiv 2502.19519): con un único prompt que contenía todo el estado, el DJ cambiaba detalles (número de enemigos, objetos), **olvidaba objetos recién recogidos**, empeoraba según se llenaba el contexto, gestionaba mal el combate y era **demasiado permisivo** con lo que proponía el jugador. Separar el DJ en un **Narrador** y un **Archivista** con herramientas mejoró 9 de 14 medidas. Los ejemplos *few-shot* en los prompts y en las descripciones de herramientas fueron, según los autores, el factor que más rendimiento aportó.
- **RPGBench** (arXiv 2502.00595): los LLM son buenos en coherencia narrativa, pero **la corrección mecánica es su punto débil** (el mejor modelo, un 76,5 %). La calidad y la corrección de las mecánicas bajan al alargar la partida de 10 a 25 rondas.
- **Reseñas de apps** (ver 03): objetos que desaparecen, PNJ omniscientes, curaciones que no se registran, combates en bucle, aventuras que se repiten.
- **TaleWeaver**: con un solo prompt para reglas y narración, "mato al dragón con una cuchara" recibe un "sí, lo haces".

## Catálogo de fallos → técnica

| # | Fallo | Por qué pasa | Técnica principal |
|---|---|---|---|
| 1 | **Olvida datos** (PG, inventario, PNJ, pistas) | El estado vive en el texto; el contexto se recorta o se diluye. | **Estado estructurado** en base de datos como fuente de verdad, inyectado cada turno en forma compacta. |
| 2 | **Se contradice** (el muerto habla, el objeto vendido vuelve) | Igual que el anterior, más la tendencia a "rellenar". | Estado + **lorebook** de hechos canónicos; el narrador solo puede cambiar el estado a través de herramientas que el código valida. |
| 3 | **Hace trampas con los dados** (inventa tiradas, "repite" hasta acertar, ajusta el resultado) | Si el modelo genera el número, el número es texto. | **Dados en código** (RNG del servidor), registro auditable de cada tirada visible para el jugador. El modelo nunca escribe un resultado. |
| 4 | **Dice siempre que sí** (complacencia o *sycophancy*) | El entrenamiento premia ayudar al usuario. | El **código** decide si una acción requiere tirada y el resultado; el prompt incluye principios explícitos ("los PNJ tienen sus propios objetivos y pueden negarse"; "no concedas lo imposible"). Validar las acciones imposibles contra el estado (no tienes cuerda → no hay cuerda). |
| 5 | **No pone consecuencias reales** | Mismo sesgo; evita "castigar" al jugador. | El motor devuelve un resultado con grado (**éxito / éxito con coste / fallo**) y, si hay coste, el **tipo de consecuencia obligatoria** (daño, pérdida de recurso, avance de reloj de amenaza, complicación). El narrador debe aplicarla mediante una herramienta; el código comprueba que se aplicó. |
| 6 | **Railroading** (lleva la historia a donde quiere) | Tiende a seguir un "plan" del prompt. | Preparar **situaciones, secretos y pistas flotantes** en vez de trama fija (método Lazy DM); **oráculos aleatorios** para decidir giros; pedir al modelo que termine con opciones abiertas, no con una sola salida. |
| 7 | **Repetición** (mismas estructuras, mismos adjetivos) | Distribución de probabilidad estrecha; contexto que se retroalimenta. | **Tablas de oráculos** aleatorias (Ironsworn) como semillas de ideas; variar el tipo de escena; resumir el historial antiguo en vez de mantenerlo literal. |
| 8 | **Pierde coherencia con el tiempo** | Contexto largo, detalles enterrados. | **Memoria jerárquica**: últimas N jugadas literales + resúmenes de escena + resumen de campaña + lorebook recuperado por palabras clave. |
| 9 | **PNJ omniscientes** | El modelo ve todo el estado, incluidos los secretos. | Marcar los hechos como *públicos* / *conocidos por X* / *secretos del DJ* y decir explícitamente quién sabe qué. Opcional: no enviar secretos que no son relevantes en la escena. |
| 10 | **Juega por el jugador** (decide lo que hace o siente su personaje) | Escribe la historia "completa". | Regla en el prompt: termina cuando el personaje tiene que decidir; nunca describas acciones ni sentimientos del PJ más allá de lo declarado. Límite de longitud. |
| 11 | **Meta-juego / se rompe la cuarta pared** | Responde como asistente. | Separar comandos de interfaz (inventario, tirar dado, deshacer) de las acciones de ficción; el modelo solo ve acciones de ficción. |
| 12 | **Salidas mal formadas** (JSON roto, herramienta llamada dos veces) | Libertad del modelo. | *Structured outputs* / herramientas con `strict: true`; validar en código; reintentar o rechazar el cambio. Nunca aplicar cambios no validados. |

## Técnicas en detalle

### Motor de reglas determinista, separado del narrador
Patrón que usan Tavern, TaleWeaver, LoreKit y Artifice. Flujo de un turno:

1. El jugador escribe su acción.
2. Un paso de **interpretación** (modelo barato, salida estructurada) convierte la acción en una intención: `{tipo: "acción arriesgada", habilidad: "sigilo", objetivo: "pasar al guardia"}` o "no requiere tirada".
3. El **motor** (código) comprueba que es posible con el estado, tira los dados, calcula el grado del resultado y la consecuencia obligatoria.
4. El **narrador** recibe la acción + resultado cerrado + estado relevante y escribe la escena; propone cambios de estado mediante herramientas (`añadir_objeto`, `dañar`, `mover_a`, `avanzar_reloj`…).
5. El código **valida y aplica** los cambios y los guarda.

Ventaja extra: el paso 2 se puede omitir si el narrador usa herramientas directamente ("pide una tirada de sigilo"), con lo que hay una sola llamada por turno. El coste y la fiabilidad de cada opción se analizan en 05 y en el diseño.

### Estado estructurado
- Personaje: atributos, PG/salud, recursos, inventario, condiciones, votos/objetivos.
- Mundo: lugar actual, PNJ conocidos (actitud, estado, qué saben), facciones y relojes, pistas reveladas y pendientes.
- Se envía al modelo como bloque compacto (YAML/JSON) en cada turno. Es la "hoja de personaje" que el usuario también ve en pantalla.

### Memoria con resúmenes
- **Ventana corta**: las últimas 6-12 intervenciones literales.
- **Resumen de escena**: al cerrar una escena (o cada ~10 turnos), un modelo barato resume lo ocurrido en 5-10 frases y extrae hechos nuevos para el lorebook.
- **Resumen de campaña**: se reescribe cada pocas escenas (≤ 500 palabras).
- Los resúmenes se generan con Haiku (barato) y se pueden hacer en segundo plano.
- La API de Claude tiene **compactación** en servidor (beta) y **edición de contexto**; aun así, un resumen propio es más controlable y portable.

### Lorebook (al estilo World Info / Story Cards)
- Entradas con palabras clave; si la palabra aparece en los últimos N mensajes, la entrada se inyecta. Entradas "constantes" que van siempre (tono, reglas de la casa).
- **Presupuesto de tokens**: si se activan muchas, se priorizan las constantes y las de mayor prioridad. (Así lo hace SillyTavern: profundidad de escaneo, recursión, presupuesto, orden de inserción.)
- MVP: coincidencia por palabras clave en código. Más adelante: búsqueda semántica (embeddings).

### Otras técnicas útiles
- **Principios del DJ en el prompt** (estilo PbtA): sé fan de los personajes, dirígete al personaje, haz preguntas, da información para decidir, termina con "¿qué haces?".
- **Ejemplos few-shot** en el prompt y en las descripciones de herramientas (el mayor factor según ChatRPG).
- **Longitud acotada** de la narración (p. ej., 80-200 palabras) → menos coste y menos "jugar por el jugador".
- **Registro visible** de tiradas y cambios de estado: genera confianza y permite al jugador detectar errores.
- **Deshacer / regenerar** turno: barato de implementar si el estado se guarda por turno.
- **Mensajes de sistema a mitad de conversación** (en Haiku 5.5 y Sonnet 5.5): permiten inyectar el estado nuevo sin invalidar la caché del prefijo (ver 05).

## Fuentes

- *Static vs. Agentic Game Master AI for Facilitating Solo Role-Playing Experiences* (ChatRPG): <https://arxiv.org/html/2502.19519v1>
- *RPGBench: Evaluating LLMs as Role-Playing Game Engines*: <https://arxiv.org/html/2502.00595v1>
- *CALYPSO: LLMs as Dungeon Masters' Assistants*: <https://arxiv.org/pdf/2308.07540>
- TaleWeaver (dos pasadas): <https://dev.to/jschm42/how-i-built-a-self-hosted-ai-gamemaster-that-actually-enforces-rpg-rules-fastapi-vue-45nm>
- LoreKit (motor determinista + MCP): <https://dev.to/matluz/i-built-an-ai-that-gms-full-ttrpg-campaigns-774>
- Tavern (reglas en código + Claude): <https://t11z.github.io/tavern>
- SillyTavern World Info: <https://docs.sillytavern.app/usage/core-concepts/worldinfo/>
- Sly Flourish, Lazy DM: <https://slyflourish.com/eight_steps_2023.html>
