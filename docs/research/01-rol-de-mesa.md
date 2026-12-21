# 01 · Cómo funciona el rol de mesa

> Objetivo: entender qué hace un buen director de juego (DJ) humano para poder replicarlo (o al menos no romperlo) con una IA.

## 1. El papel del DJ

En una partida de rol el DJ tiene cuatro trabajos a la vez:

| Rol | Qué hace | Implicación para una IA |
|---|---|---|
| **Narrador** | Describe el mundo, los PNJ y el resultado de las acciones. | Es lo que mejor hace un LLM. |
| **Árbitro** | Aplica las reglas, decide cuándo se tira y qué significa el resultado. | Es lo que peor hace un LLM: debe salir del modelo y pasar a código. |
| **Simulador del mundo** | Mantiene la coherencia: quién sabe qué, dónde está cada cosa, qué hacen las facciones cuando el jugador no mira. | Requiere estado estructurado persistente, no "memoria" del modelo. |
| **Moderador de la experiencia** | Ajusta ritmo, tono y dificultad; respeta los límites acordados. | Se puede guiar con el prompt y con datos de la sesión cero. |

Principio clave de los juegos modernos (PbtA, Blades): el DJ **es fan de los personajes jugadores pero no les regala nada**. Les pone en apuros interesantes y deja que el dado decida.

## 2. Sesión cero

Antes de la primera partida el grupo acuerda:

- **Tono y género** (fantasía heroica, horror, intriga, humor…).
- **Expectativas**: ¿más combate, más exploración, más intriga social? ¿Qué letalidad?
- **Herramientas de seguridad**: *líneas* (temas que no aparecen nunca) y *velos* (temas que pasan "fuera de cámara"). También la "carta X" para cortar una escena.
- **Creación de personajes conectada al mundo**: cada personaje tiene un motivo para estar ahí, vínculos y un objetivo personal.
- **Ganchos**: qué quiere el personaje, qué teme, qué le persigue.

**Para la app**: la sesión cero se traduce en un formulario de creación de campaña (género, tono, letalidad, líneas y velos, objetivos del personaje) cuyos datos se inyectan siempre en el prompt del DJ. Es barato y mejora mucho la experiencia.

## 3. Ritmo de una sesión

La guía "Lazy DM" de Sly Flourish (Michael Shea) resume la preparación de una sesión en ocho pasos: repasar los personajes, preparar un **inicio fuerte**, esbozar escenas posibles, definir **secretos y pistas** (sin decidir cómo se descubren), lugares fantásticos, PNJ importantes, monstruos y tesoros. Lo útil para nosotros:

- **Inicio fuerte**: cada sesión (y cada escena) arranca con algo que obliga a actuar.
- **Secretos y pistas flotantes**: el DJ tiene una lista de 5-10 verdades del mundo y las revela cuando el jugador hace algo que lo justifique, en vez de atarlas a un lugar fijo. Así se evita el *railroading* sin perder dirección.
- **Escenas como borrador, no guion**: se preparan situaciones, no resultados.
- **Ritmo**: alternar tensión y respiro. Cortar las escenas cuando ya no aportan ("¿qué hacéis a continuación?"). Una sesión típica de 3-4 h tiene 3-6 escenas.

## 4. Tipos de escena

| Tipo | Objetivo | Mecánica típica | Riesgo con IA |
|---|---|---|---|
| **Exploración** | Descubrir lugares, pistas, recursos. | Tiradas de percepción/supervivencia, encuentros aleatorios, oráculos. | Descripciones genéricas y repetitivas; olvidar el mapa. |
| **Social** | Negociar, engañar, convencer. | Tiradas de persuasión/engaño; actitud del PNJ. | El PNJ cede siempre ("dice siempre que sí"). |
| **Combate** | Resolver un conflicto violento. | Iniciativa, ataques, daño, PG, condiciones. | Inventar números, olvidar PG, enemigos que aparecen/desaparecen. |
| **Respiro / *downtime*** | Curarse, comprar, avanzar proyectos personales. | Reglas de descanso, economía. | Saltárselo o resolverlo sin coste. |

Una buena partida mezcla las cuatro. Para el MVP basta con que el motor de reglas soporte una **tirada genérica de habilidad** (sirve para exploración y social) y un **combate sencillo**.

## 5. Tiradas y consecuencias

- **Solo se tira cuando hay incertidumbre y algo en juego.** Si fallar no cambia nada, no hay tirada: se narra el éxito.
- **Declarar antes de tirar** qué se arriesga ("si fallas, la guardia te ve"). Esto hace que el resultado sea justo y legible.
- **Fallar hacia delante** (*fail forward*): un fallo no detiene la historia, la complica. "No abres la cerradura" es aburrido; "la abres, pero se rompe la ganzúa y oyes pasos" es interesante.
- **Tres niveles de resultado** (PbtA 10+/7-9/6-, Blades 6/4-5/1-3): éxito, éxito con coste, fallo con complicación. El nivel intermedio es el que más historia genera.
- **Consecuencias reales**: daño, pérdida de recursos, tiempo, reputación, relojes de amenaza que avanzan. Sin consecuencias no hay tensión.

**Para la app**: el código decide el tipo de resultado (éxito / éxito con coste / fallo) y se lo pasa al narrador como hecho cerrado. El narrador solo elige *cómo* contarlo, nunca *si* ha salido bien.

## 6. Campañas largas

- **Arcos** de varias sesiones con objetivos claros, más una trama de fondo (las facciones avanzan aunque el jugador no actúe).
- **Relojes de facción / de amenaza** (Blades): un contador de 4-8 segmentos que avanza con el tiempo o con los fallos. Hacen que el mundo esté vivo.
- **Notas de campaña**: el DJ humano apunta PNJ, lugares, promesas, deudas, pistas reveladas. Para la IA esto es el **estado estructurado + lorebook + resúmenes** (ver 04).
- **Recapitulación** al inicio de cada sesión ("la última vez…"). Para la app, un resumen automático al reanudar.
- **Progresión** del personaje: niveles, nuevas habilidades, equipo. Da sensación de avance.
- **Callbacks**: que vuelvan PNJ y decisiones antiguas. Es lo que más valoran los usuarios en las reseñas de apps de IA (ver 03).

## 7. Qué hace que una partida sea buena o mala

**Buena**
- Las decisiones del jugador importan y tienen consecuencias visibles.
- El mundo es coherente: lo que se estableció sigue siendo cierto.
- Hay riesgo real y la victoria se siente ganada.
- Ritmo variado; las escenas aburridas se cortan.
- PNJ con motivaciones propias que a veces dicen que no.
- El DJ da información suficiente para tomar buenas decisiones ("ves que el puente está podrido").

**Mala**
- *Railroading*: haga lo que haga el jugador, la historia va al mismo sitio.
- El extremo opuesto: todo vale, nada cuesta, no hay reto ("modo dios").
- Contradicciones (el PNJ muerto vuelve a hablar, el objeto vendido sigue en la mochila).
- Reglas opacas o arbitrarias; tiradas que parecen amañadas.
- Descripciones largas y genéricas que no dan opciones claras.
- Ignorar los límites acordados en la sesión cero.

## Fuentes

- Sly Flourish, *The Eight Steps of the Lazy DM (2023)*: <https://slyflourish.com/eight_steps_2023.html>
- Sly Flourish, *Using the Eight Steps at the Table*: <https://slyflourish.com/using_the_8_steps_at_the_table.html>
- Sly Flourish, *Running Session Zeros*: <https://www.goodreads.com/author_blog_posts/21156197-running-session-zeros>
- Blades in the Dark SRD (posición, efecto, relojes): <https://raw.githubusercontent.com/amazingrando/blades-in-the-dark-srd-content/master/Blades-in-the-Dark-SRD.md>
- Powered by the Apocalypse (Wikipedia): <https://en.wikipedia.org/wiki/Powered_by_the_Apocalypse>
