# Registro de decisiones

Decisiones tomadas sin preguntar cuando algo era ambiguo (se eligió la opción más sencilla). Cualquiera se puede revertir.
Cuando dos filas se contradicen, vale la última: las reglas de Ironsworn y del d20 propio se retiraron el 21-12-2026.

| Fecha | Fase | Decisión | Motivo |
|---|---|---|---|
| 2026-12-21 | 0 | La investigación se escribe en español, en `docs/research/`, un archivo por punto (`01`…`06`) más `00-conclusiones.md`. | Idioma del proyecto; numeración = orden de lectura. |
| 2026-12-21 | 0 | "Artifice" se identifica como **artificerpg.com** (juego de navegador con DJ de IA y reglas 5e). | Es el único producto con ese nombre que encaja con la descripción. |
| 2026-12-21 | 0 | Los costes se estiman con un turno tipo de ~11.000 tokens de entrada y ~500 de salida, en lugar de medirlos con la API. | Aún no hay código ni clave configurada; se medirán con `usage` en la Fase 2. |
| 2026-12-21 | 0 | Precios tomados de la documentación oficial de Anthropic a 21-12-2026; los precios de imagen, de agregadores públicos (nov-dic 2026). | Fuente oficial para la API; para imagen no hay una fuente única. |
| 2026-12-21 | 0 | **Todo el proyecto se aloja en la nube** (hosting, base de datos y despliegue), sin depender de un ordenador físico. SQLite solo en su versión gestionada en la nube (Turso/libSQL o Cloudflare D1). | Requisito de Eugenio (por voz, 21-12-2026). |
| 2026-12-21 | 0 | El contenedor de Claude Code en la nube sirve para desarrollar, **no para alojar** la web: es efímero. La web irá en un hosting propio. | El contenedor se recicla tras un tiempo de inactividad. |
| 2026-12-21 | 0 | Las licencias de Pathfinder 2e (ORC) y de OSE/Basic Fantasy (OGL) se citan sin verificar. | No afectan a la recomendación. |
| 2026-12-21 | 1 | Hosting: **Railway** para la app (Node) y **Turso** (libSQL) para la base de datos. Cloudflare Workers + D1 queda como alternativa. | Node sin límites de CPU por petición para el streaming; despliegue automático desde GitHub; Turso es SQLite gestionado y gratis para el MVP. |
| 2026-12-21 | 1 | El MVP es de **un solo jugador**, protegido con una contraseña (`APP_PASSWORD`). Sin cuentas de usuario. | Lo más sencillo para uso personal; las cuentas llegan con el multijugador. |
| 2026-12-21 | 1 | Stack: TypeScript, Hono, React + Vite, Drizzle + `@libsql/client`, Zod, Vitest, SDK oficial de Anthropic. Un solo paquete, sin monorepo. | Simple y portable; el mismo cliente de BD sirve en local y en Turso. |
| 2026-12-21 | 1 | Un turno = 1-2 llamadas a Claude con la misma caché: el narrador pide la tirada con la herramienta `hacer_movimiento` y el motor la resuelve. Sin paso previo de clasificación. | Menos llamadas y menos coste; se puede añadir un clasificador con Haiku si el DJ evita las tiradas. |
| 2026-12-21 | 1 | Si el DJ no aplica la consecuencia exigida por un fallo o éxito débil, el servidor aplica el mínimo por defecto. | Garantiza consecuencias reales sin depender del modelo. |
| 2026-12-21 | 1 | El MVP trae **un mundo predefinido original** (frontera de fantasía oscura), no el escenario de las Tierras de Hierro. | El SRD CC BY 4.0 cubre reglas y oráculos, no el arte ni la marca; un mundo propio evita dudas. |
| 2026-12-21 | 1 | Los atributos de Ironsworn se traducen como Agilidad, Corazón, Hierro, Sombra e Ingenio. | Traducción propia; no se ha comprobado si existe una traducción oficial. |
| 2026-12-21 | 1 | Imágenes y voz: desactivadas por defecto y con límite cuando se implementen. Voz con `eleven_flash_v2_5` primero. | Son el gasto dominante (la voz cuesta 10-200× más que el texto por turno). |
| 2026-12-21 | 2 | SQL directo con `@libsql/client` en vez de Drizzle. | Menos dependencias y menos magia para un esquema pequeño; las consultas están todas en `src/db/repos.ts`. |
| 2026-12-21 | 2 | Variables de la base de datos: `DATABASE_URL` y `DATABASE_AUTH_TOKEN` (en vez de `TURSO_*`). | Sirven igual para un archivo local y para Turso. |
| 2026-12-21 | 2 | Sin `eager_input_streaming` en las herramientas. | Sus entradas son pequeñas; así no hay que validar entradas truncadas. |
| 2026-12-21 | 2 | Sin modelo de respaldo en el servidor: si Claude se niega, se muestra un aviso y el jugador reformula. | Lo más sencillo; Haiku 5.5 no tiene respaldo en servidor. |
| 2026-12-21 | 2 | Tablas de oráculo propias en español, no las oficiales de Ironsworn. | Evita traducir textos largos del SRD; se pueden sustituir más adelante. |
| 2026-12-21 | 2 | En el MVP solo el DJ inicia los movimientos; el jugador escribe en texto libre. | Interfaz mínima; botones de movimientos quedan para la interfaz cuidada. |
| 2026-12-21 | 2 | Navegación por `#/ruta` sin librería de rutas. | Tres pantallas; no hace falta más. |
| 2026-12-21 | 2 | Railway compila con `npm install --include=dev` (no `npm ci`, que choca con la caché de Railway) para tener Vite y TypeScript aunque `NODE_ENV=production`. | Con `NODE_ENV=production`, npm omite las dependencias de desarrollo. |
| 2026-12-21 | 2 | Un DJ simulado (`DJ_SIMULADO=1` o sin clave) permite probar todo sin gastar. | Pruebas locales y tests sin coste. |
| 2026-12-21 | 2 | Opciones sugeridas: el narrador las escribe tras la marca `[OPCIONES]` en el mismo texto, sin llamada extra. Si da menos de 2, Haiku las genera aparte. Se guardan en `estado_mundo.opciones`. Pulsar una opción la envía tal cual, sin el atributo entre paréntesis. | Petición de Eugenio (al menos 2 opciones por turno). La marca no cuesta llamadas; el respaldo garantiza el mínimo. |
| 2026-12-21 | 2 | El prompt pide tirar ante la duda. | Eugenio quiere tiradas de habilidad frecuentes. |
| 2026-12-21 | 2 | Tras probarlo, Eugenio pidió un dado 3D con la dificultad y el modificador, opciones más descriptivas, mejor narración y relaciones de confianza (referencia: Old Greg's Tavern, solo como inspiración de mecánicas). Se añade un **sistema d20 propio** (d20 + habilidad contra CD, habilidades que mejoran con el uso, vida, nivel, monedas, misiones e inventario) y pasa a ser el de La Marca Gris. Ironsworn se mantiene para las campañas antiguas. | Un solo dado contra un número objetivo es lo que se puede mostrar en 3D y entender de un vistazo. |
| 2026-12-21 | 2 | El dado 3D se hace con three.js y se carga solo al tirar. El resultado lo decide el servidor; el cliente solo lo anima. La narración se pausa mientras rueda. | Las tiradas siguen siendo del código, no del modelo ni del navegador. |
| 2026-12-21 | 2 | Confianza con los PNJ de -100 a 100, con etiquetas (enemigo … leal). La cambia el narrador con actualizar_pnj. Solo se muestran los PNJ que el personaje conoce. | Sencillo y visible. |
| 2026-12-21 | 2 | Narración en tercera persona y presente. Los nombres de personajes y lugares se resaltan en la web automáticamente (sin marcas del modelo). | Más fiable y no gasta tokens. |
| 2026-12-21 | 2 | El narrador por defecto de las campañas nuevas pasa a ser Sonnet 5.5 (≈1-2 céntimos por turno); Haiku sigue disponible. | La calidad de la narración fue la queja principal. |
| 2026-12-21 | 2 | Retratos de personajes e imágenes: quedan para la Fase 3. | Es la fase acordada para imágenes. |
| 2026-12-21 | 2 | Interfaz rehecha entera a petición de Eugenio, con dirección propia: escenas que parecen **grabados en madera, dibujadas por código** en un canvas (14 tipos de lugar, cada lugar siempre igual). | Dan ambiente sin gastar en imágenes ni cambiar de fase; las imágenes generadas siguen siendo la Fase 3. |
| 2026-12-21 | 2 | Los colores de la web siguen la hora de la historia (alba, día, ocaso, noche). En Ajustes se pueden fijar oscuros o claros. | Une ilustración e interfaz; quien prefiera un tema fijo lo tiene. |
| 2026-12-21 | 2 | El narrador elige el tipo de escena al mover al personaje (`mover_a.escena`); si falta, se deduce del nombre del lugar. | Las campañas antiguas y los olvidos del modelo también tienen ilustración. |
| 2026-12-21 | 2 | La confianza suma de -3 a +3 en Persuasión y Engaño con esa persona, y cada cambio guarda su motivo (`pnjs.recuerdos`). | Que la confianza sirva para algo y se entienda por qué cambia. |
| 2026-12-21 | 2 | La tirada anunciada en una opción es la que se hace: el código impone habilidad, dificultad y persona aunque el narrador pida otra cosa. | El número que ve el jugador antes de elegir tiene que ser verdad. |
| 2026-12-21 | 2 | El dado espera a que el jugador lo lance y el resultado no se cierra solo, salvo con «Tirar el dado solo». | La queja era no saber cuándo se tira ni qué hay que sacar. |
| 2026-12-21 | 2 | La física del dado se simula con cannon-es antes de lanzar y se gira el dado de partida (es simétrico) para que quede arriba el número que decidió el servidor. | Rueda de verdad sin que el navegador decida nada. |
| 2026-12-21 | 2 | Tipografías servidas desde la propia web: Grenze (títulos y nombres), Grenze Gotisch (marca y resultados), Literata (lectura), Alegreya Sans (interfaz). | Sin peticiones a terceros. La gótica se limita a la marca porque en los nombres propios se confunden letras. |
| 2026-12-21 | 2 | **Reglas de quinta edición puras**, con el SRD 5.2.1 (CC BY 4.0). Sustituyen a Ironsworn y al d20 propio, que se borran del código. | Petición de Eugenio (21-12-2026, 22:08). Es la versión vigente del reglamento gratuito y su licencia permite usarlo citando la fuente. |
| 2026-12-21 | 2 | En la web se dice «Quinta edición (SRD 5.2.1)», con la atribución al pie de la lista de historias. No se usa la marca del juego. | La licencia cubre el texto del SRD, no la marca ni lo que solo sale en los manuales de pago. |
| 2026-12-21 | 2 | **El narrador ya no decide tiradas.** Primero se interpreta la acción, luego el código resuelve los dados y al final una sola llamada escribe la historia en un JSON con la narración aparte. Lo que no sea narración no se muestra. | El texto interno que vio Eugenio salía de los comentarios del modelo entre herramienta y herramienta. Ahora no hay herramientas ni sitio donde comentarlo, y además un filtro descarta frases internas. |
| 2026-12-21 | 2 | Las opciones y los botones de combate llevan la acción exacta y no gastan interpretación. El texto libre lo interpreta Haiku. | El número anunciado es el que se tira. Cuesta centésimas de céntimo solo cuando se escribe a mano. |
| 2026-12-21 | 2 | Todas las tiradas del jugador enseñan el dado 3D; con ventaja o desventaja, los dos. Las de los enemigos se cuentan en una línea. | Ver rodar cada ataque enemigo haría eternos los combates. |
| 2026-12-21 | 2 | Las partidas antiguas se conservan, pero para seguir piden una ficha nueva. Empiezan en nivel 1 con el equipo de su clase y mantienen historia, personas, objetos, dinero y misiones. | No hay equivalencia fiel entre las habilidades anteriores y las de quinta edición. |
| 2026-12-21 | 2 | Niveles 1 a 5 y una subclase por clase (la del SRD), que llega sola al nivel 3. En el nivel 4, solo mejora de características. | Es bastante partida para probar. Los niveles 6 a 20 se añaden como datos. |
| 2026-12-21 | 2 | Selección de conjuros (niveles 0 a 3) y de monstruos del SRD, no la lista completa. | Los que tienen sentido en solitario y se pueden resolver con código. |
| 2026-12-21 | 2 | Sin tablero ni distancias. Los conjuros de área alcanzan a un máximo de 4 enemigos. | Se juega leyendo; medir casillas no aporta nada en texto. |
| 2026-12-21 | 2 | Sin éxitos a medias. El 20 y el 1 naturales solo son especiales en ataques y salvaciones contra la muerte. | Así lo dice el SRD. |
| 2026-12-21 | 2 | La confianza de cada persona da ventaja o desventaja al convencerla, engañarla o intimidarla, en lugar de sumar puntos. | Es como la quinta edición trata la actitud. |
| 2026-12-21 | 2 | La inspiración heroica se activa antes de tirar y se gasta en la primera tirada fallada. | Evita interrumpir cada tirada con una pregunta. |
| 2026-12-21 | 2 | Las salvaciones contra la muerte se tiran seguidas en un solo turno. | En solitario no hay nadie que actúe entre medias. |
| 2026-12-21 | 2 | Letalidad de la mesa: baja, al caer despiertas con 1 punto de golpe; media, salvaciones contra la muerte; alta, además los enemigos pueden rematar. | Usa la opción que ya existía al crear la historia. |
| 2026-12-21 | 2 | Vida de los enemigos en palabras y barra, sin cifra. | Mantiene la incertidumbre como en una mesa. |
| 2026-12-21 | 2 | El daño que improvisa el narrador (caídas, trampas) tiene un tope según el nivel. La experiencia de una misión es una fracción de lo que falta para el siguiente nivel. | El modelo propone y el código pone límites. |
| 2026-12-21 | 2 | Un descanso largo al día. Los conjuros preparados se cambian el día del descanso largo. En combate no se cambia de armadura, y atacar con un arma la desenfunda. | Reglas del SRD, simplificadas donde haría falta contar acciones menores. |
| 2026-12-21 | 2 | La creación de personaje viene rellena con lo recomendado para cada clase. | Quien no conozca las reglas puede pulsar «Seguir» y jugar. |
| 2026-12-21 | 2 | La habilidad extra de los elfos es de libre elección. | El SRD da a elegir entre tres; una lista única es más simple. |
| 2026-12-21 | 2 | Algunos nombres de conjuros, rasgos y maestrías son traducción propia. | Del SRD oficial en español solo se pudo consultar la primera parte. |
