# 00 · Conclusiones de la Fase 0

## Resumen

1. **Lo que hace bueno a un DJ** (01): decisiones con consecuencias, mundo coherente, riesgo real, ritmo variado y PNJ con voluntad propia. La sesión cero (tono, límites, objetivos del personaje) y la preparación por *situaciones, secretos y pistas* en lugar de trama fija evitan el railroading.
2. **Sistemas** (02): los que mejor encajan con una IA en solitario son los de **resolución con tres grados y poco estado** (Ironsworn, PbtA, Blades). D&D 5e funciona, pero exige un motor de reglas grande.
3. **La competencia** (03): todas cobran por turno o por suscripción (0,03-0,10 $ por turno). Las quejas se repiten: **muro de pago por turno, memoria que falla (objetos que desaparecen, PNJ omniscientes), estado escondido en el texto y combates en bucle**. Las mejores (Artifice, Tavern, Friends & Fables) separan reglas en código y narración por IA.
4. **Fallos del LLM** (04): olvida, se contradice, es complaciente y blando con las consecuencias, inventa números. La solución probada es **arquitectónica**: motor determinista + estado estructurado + memoria con resúmenes + lorebook, con el narrador cambiando el estado solo a través de herramientas validadas.
5. **Costes** (05, precios oficiales del 21-12-2026): con caché, un turno típico cuesta **~0,0006 $ con Haiku 5.5** y **~0,01 $ con Sonnet 5.5**. Con 100 $/mes: ~160 sesiones de 2 h con Sonnet, prácticamente ilimitado con Haiku. La palanca principal es limitar la salida (y apagar el razonamiento); la segunda, ordenar el prompt para la caché.
6. **Imágenes** (06): 0,02-0,05 $ por imagen; una por escena (no por turno) y con retrato de referencia del personaje. En una sesión cuestan más que todo el texto con Haiku. Se deja para la Fase 3.
7. **Alojamiento** (requisito añadido por Eugenio): todo debe vivir en la nube, sin depender de un ordenador físico. SQLite sigue siendo viable en la nube con un servicio gestionado compatible (Turso/libSQL o Cloudflare D1), ambos con plan gratuito suficiente para el MVP.

## Recomendación única de sistema de reglas para el MVP

### **Ironsworn (SRD, CC BY 4.0), en versión reducida y traducida al español**

**Mecánica central**: tirada de acción = **1d6 + atributo (+ ajustes)** contra **2d10 de desafío**.
- Supera los dos → **éxito fuerte**.
- Supera uno → **éxito débil** (lo consigues con un coste o una elección difícil).
- No supera ninguno → **fallo** (el DJ aplica una consecuencia).
- Dobles en los d10 → **giro** (oportunidad o complicación inesperada).

Para el MVP solo haría falta: 5 atributos (Agilidad, Corazón, Hierro, Sombra, Ingenio), 4 contadores (Salud, Espíritu, Suministros, Impulso), una docena de movimientos básicos (enfrentar el peligro, obtener ventaja, recabar información, sanar, golpear, contraatacar, jurar un voto, cumplir un voto…), **votos con barras de progreso** y **oráculos** (acción/tema, sí/no con probabilidad).

**Por qué este y no otro**
1. **Es el único diseñado para jugar sin DJ humano.** Sus oráculos y movimientos ya cumplen parte del trabajo del DJ, así que la IA tiene menos margen para inventar o hacer trampas.
2. **Tres grados de resultado** que el código calcula sin interpretación y que dan al narrador una consecuencia obligatoria. Esto ataca directamente el "dice siempre que sí" y el "no hay consecuencias".
3. **Muy poco estado**: 5 atributos, 4 contadores y unos votos. Menos tokens por turno, menos errores y una hoja de personaje fácil de mostrar.
4. **Votos con progreso**: dan estructura a campañas largas (el arco de la campaña es literalmente una barra) sin railroading.
5. **Oráculos aleatorios** contra la repetición, el fallo que más se critica en las apps de la competencia.
6. **Licencia limpia**: el SRD, el texto de los movimientos y las tablas de oráculos son CC BY 4.0, que permite uso comercial con atribución. Podemos traducirlo y adaptarlo. D&D 5e también es CC BY 4.0, pero necesita mucho más motor; Cthulhu no es usable.
7. **Sirve para cualquier género** cambiando el tema de los oráculos (Starforged, también CC BY 4.0, cubre ciencia ficción).

**Qué cedemos**: no es D&D, así que no tendrá el atractivo de "clases, conjuros y niveles" del que presumen Old Greg's Tavern o Artifice. Lo compensamos con un motor de reglas detrás de una interfaz común, para poder añadir más adelante un módulo "d20 ligero" sin rehacer el juego.

## Las 5 decisiones de diseño más importantes

1. **Reglas en código y la IA solo narra.** El motor (TypeScript, determinista y testeable) decide si hay tirada, tira los dados, calcula el grado y fija la consecuencia obligatoria. El modelo recibe el resultado cerrado y lo cuenta. Las tiradas se muestran al jugador.
2. **El estado estructurado en la base de datos es la fuente de verdad.** Personaje, inventario, PNJ (qué saben), lugares, votos y relojes. El narrador solo lo cambia mediante **herramientas con esquema estricto** que el código valida antes de aplicar. La hoja de personaje y los votos se ven siempre en pantalla, no escondidos en el texto.
3. **Memoria jerárquica.** Últimas ~10 intervenciones literales, resúmenes de escena y de campaña generados con Haiku, y un **lorebook** de hechos canónicos activado por palabras clave. Así el contexto se mantiene en 5-25 mil tokens aunque la campaña dure meses (y siempre por debajo de los 100 mil a partir de los cuales Haiku cobra 5×).
4. **Coste bajo y medible desde el primer turno.** Prompt ordenado para la caché (lo estable arriba, el estado del turno al final como mensaje de sistema), ventana de historial que avanza a saltos, narración acotada, razonamiento apagado o bajo. **Haiku 5.5 por defecto y Sonnet 5.5 opcional por campaña.** Se guarda `usage` de cada llamada y se muestra el coste por turno y acumulado.
5. **Todo en la nube desde el día 1.** Una única aplicación TypeScript (servidor + web) desplegada en un servicio en la nube, con **SQLite gestionado (Turso/libSQL)** y la clave de Anthropic como **secreto/variable de entorno del hosting**. Sin dependencias de un ordenador local. La elección concreta del hosting (Railway, Fly.io, Render o Cloudflare) se justifica en la Fase 1.

## Pendiente de tu aprobación

- ¿Apruebas **Ironsworn reducido** como sistema del MVP?
- ¿Apruebas las 5 decisiones? En particular, **Haiku 5.5 como narrador por defecto** (con Sonnet 5.5 como opción) y **SQLite gestionado en la nube** en lugar de un archivo SQLite local.

Las decisiones menores que he tomado sin preguntar están en [`/docs/decisiones.md`](../decisiones.md).
