# Diseño · La Taberna (MVP de rol en solitario con DJ de IA)

> Fase 1, actualizado el 21-12-2026 con las reglas de quinta edición y el turno en tres pasos. Basado en la investigación aprobada (`docs/research/`): reglas en código, estado estructurado, memoria jerárquica, coste medido por turno y **todo alojado en la nube**. Las decisiones menores están en `docs/decisiones.md`.

## 1. Objetivos y alcance

**El MVP (Fase 2) incluye**
- Crear personaje (ficha de quinta edición, SRD 5.2.1) y campaña (mundo predefinido + "sesión cero").
- Bucle de juego en texto con **narración en streaming**.
- **Tiradas hechas por código**, visibles para el jugador.
- **Guardado automático** de todo en cada turno.
- **Memoria de campaña** con resúmenes y lorebook.
- **Contador de tokens y coste** por turno y acumulado.
- Desplegado en la nube y accesible desde cualquier navegador.

**Fuera del MVP** (sección 11): interfaz cuidada, imágenes, voz, multijugador, app móvil, otros sistemas de reglas, creación de mundos asistida por IA (queda diseñada, no implementada).

**Orden de entrega**: primero una versión **solo de texto, funcional y fea**; después una interfaz más cuidada sobre la misma API.

## 2. Arquitectura

```
Navegador (React, texto)
   │  HTTPS: REST + SSE (streaming de la narración)
   ▼
Servidor Node + Hono (TypeScript) ── alojado en Railway
   ├── API HTTP            (campañas, personajes, turnos, coste)
   ├── Orquestador de turno (une las piezas de abajo)
   ├── Motor de reglas     (puro, determinista, sin red; módulo intercambiable)
   ├── Constructor de contexto (prompt ordenado para caché + memoria + lorebook)
   ├── Cliente Anthropic   (SDK oficial; Haiku 5.5 / Sonnet 5.5)
   └── Contabilidad de coste (usage → $ con tabla de precios)
   │
   ▼
Base de datos SQLite gestionada: Turso (libSQL)
```

### Hosting en la nube (decisión)
| Pieza | Elección | Por qué | Coste |
|---|---|---|---|
| App (servidor + web estática) | **Railway** (despliegue automático desde GitHub) | Node normal, sin límites de CPU por petición (las narraciones en streaming duran segundos), variables de entorno en su panel, se despliega solo al hacer *push* a `main`. | Plan Hobby 5 $/mes (incluye 5 $ de uso) |
| Base de datos | **Turso** (libSQL = SQLite compatible) | Es SQLite (lo que pediste) pero gestionado y con copias; el mismo cliente sirve para un archivo local en desarrollo y para Turso en producción. | Gratis (5 GB, 500 M lecturas/mes) |
| Secretos | Variables de entorno de Railway | `ANTHROPIC_API_KEY`, `DATABASE_URL`, `DATABASE_AUTH_TOKEN`, `APP_PASSWORD`. Nunca en el repositorio ni en el navegador. | — |
| Código y CI | GitHub (`HerrKlicova/La-Taberna`) + GitHub Actions (tests en cada PR) | Ya existe. | Gratis |

Alternativa considerada: Cloudflare Workers + D1 (gratis y también SQLite), descartada para el MVP por el límite de CPU del plan gratuito y porque obliga a un entorno de ejecución distinto de Node. El código usa Hono y un cliente de base de datos abstracto, así que migrar más adelante es viable.

**Acceso**: el MVP es para un solo jugador (tú). Se protege con una contraseña (`APP_PASSWORD`) y una cookie de sesión firmada. Las cuentas de usuario se dejan para cuando haya multijugador.

## 3. Modelo de datos

Tablas (SQLite/libSQL, con SQL directo en `src/db/repos.ts`). Los campos JSON se validan con Zod.

```text
mundos
  id, nombre, descripcion, tono, sistema_id ("srd5"),
  datos JSON  -- lugares, facciones, PNJ semilla, oráculos temáticos, estilo visual
  origen ("predefinido" | "generado"), creado_en

campanas
  id, mundo_id, titulo, sistema_id, modelo_narrador ("claude-haiku-5-5" | "claude-sonnet-5-5"),
  sesion_cero JSON  -- tono, letalidad, líneas, velos, temas deseados, estilo de narración
  estado_mundo JSON -- lugar_actual, hora, relojes de amenaza/facción, pistas reveladas
  escena_actual_id, turno_actual, creado_en, actualizado_en

personajes
  id, campana_id, nombre, descripcion, trasfondo,
  ficha JSON        -- específica del sistema (ver `esquemaFicha` en `src/engine/srd5/ficha.ts`)
  inventario JSON, condiciones JSON

pnjs
  id, campana_id, nombre, descripcion, actitud, estado ("vivo"|"muerto"|…), ubicacion,
  conoce JSON       -- ids de hechos que este PNJ sabe (contra la omnisciencia)

escenas
  id, campana_id, numero, titulo, tipo ("exploracion"|"social"|"combate"|"respiro"),
  lugar, abierta (bool), resumen (texto, al cerrar), turno_inicio, turno_fin

turnos               -- historial completo, uno por intervención del jugador
  id, campana_id, escena_id, numero,
  accion_jugador, narracion,
  mecanica JSON     -- acción, tiradas y consecuencias
  cambios_estado JSON -- cambios aplicados y su resultado
  snapshot_estado JSON -- estado tras el turno (permite "deshacer")
  creado_en

tiradas              -- registro auditable de dados
  id, turno_id, tipo ("accion"|"progreso"|"oraculo"), dados JSON, total, resultado, semilla_rng

lore                 -- lorebook
  id, campana_id (o mundo_id), titulo, contenido, palabras_clave JSON,
  constante (bool), prioridad, visibilidad ("publico"|"secreto_dj"), origen, creado_en

resumenes
  id, campana_id, nivel ("escena"|"campana"), referencia_id, texto, hasta_turno, creado_en

uso_api              -- contabilidad de coste
  id, campana_id, turno_id, proposito ("narracion"|"resumen"|"creacion"|…), modelo,
  input_tokens, cache_write_tokens, cache_read_tokens, output_tokens, coste_usd, creado_en
```

Notas:
- El **estado de verdad** es `personajes.ficha` + `campanas.estado_mundo` + `pnjs` + `lore`. La narración es solo texto.
- `turnos.snapshot_estado` permite **deshacer o regenerar** el último turno.
- Los precios por modelo están en `config/precios.ts` (con fecha de verificación), no en la base de datos.

## 4. Motor de reglas intercambiable

El motor es TypeScript **puro** (sin red ni base de datos) con un generador de dados inyectable, así que se prueba con semillas fijas. Cada sistema implementa `SistemaReglas` (`src/engine/tipos.ts`) y se registra en `src/engine/registro.ts`. El orquestador, la base de datos (la ficha es JSON) y el narrador no conocen ninguna regla concreta.

**Quinta edición (SRD 5.2.1)**, en `src/engine/srd5/`:

| Archivo | Qué hace |
|---|---|
| `datos/` | Clases, especies, trasfondos, equipo, conjuros y monstruos, como datos |
| `ficha.ts` | Esquema, creación y todo lo que se calcula (CA, ataques, salvaciones, CD) |
| `intencion.ts` | Acciones posibles y su validación |
| `resolutor.ts`, `combate.ts`, `conjurar.ts` | Resuelven una acción y devuelven tiradas y consecuencias |
| `menu.ts` | Lo que el personaje puede hacer ahora mismo en un combate |
| `descansos.ts` | Descansos cortos y largos |
| `salida.ts` | Valida y aplica los cambios que propone el narrador |
| `herencia.ts` | Pasa lo que conserva una partida de los sistemas retirados |

El navegador importa los mismos archivos para enseñar la ficha y los botones, de modo que lo que se ve y lo que se aplica no pueden discrepar. Quien decide siempre es el servidor.

## 5. Mundos como datos

- **Mundos predefinidos** en `content/mundos/*.json` (validados por `esquemaMundo`). El MVP trae **uno**: una tierra fronteriza de fantasía oscura en español, original (no se usa el escenario de las Tierras de Hierro).
- Un mundo contiene: descripción, tono, estilo visual, lugares, facciones (con reloj), PNJ semilla, verdades del mundo, oráculos temáticos y **entradas de lorebook** iniciales.
- Al crear una campaña, el mundo se **copia** a la campaña (sus entradas pasan al lorebook de la campaña), así la campaña puede cambiar el mundo sin afectar al original.
- **Creación asistida por IA (diseñada, no en el MVP)**: el jugador escribe una idea ("un archipiélago de piratas con magia de mareas"); Sonnet 5.5 genera un JSON que cumple `esquemaMundo` mediante salida estructurada; el jugador lo revisa y lo edita; se guarda como `mundos.origen = "generado"` y sus entradas van al lorebook.

## 6. Flujo de un turno

```
1. QUÉ SE INTENTA
     salvación o muerte pendiente → esa tirada, obligatoria
     botón de combate, conjuro o descanso → la acción exacta
     opción elegida → la tirada que ya anunciaba
     texto libre → Haiku lo traduce a una acción de reglas (JSON)
2. EL CÓDIGO RESUELVE
     tira los dados, aplica daño, gastos y condiciones, y juegan los enemigos.
     Cada tirada se envía al navegador antes que ningún texto: el dado 3D rueda
     y la narración espera.
3. EL NARRADOR CUENTA
     una sola llamada, sin herramientas, que recibe lo ocurrido como hechos cerrados
     y responde un JSON: `narracion` primero (se enseña según llega) y después
     opciones, lugar, personas, objetos, misiones… que el código valida y aplica.
4. Se guarda todo en una transacción con su coste. Si toca, Haiku resume en segundo plano.
```

**Por qué así.** Antes el narrador pedía las tiradas con herramientas a mitad del texto, y sus comentarios entre medias llegaban al jugador. Con un campo `narracion` dentro de un JSON no hay lugar para comentarios. Como segunda barrera, `limpiarNarracion` descarta frases que hablen de reglas o de instrucciones, también en el historial que se reenvía al modelo.

Eventos hacia el navegador: `mecanica`, `texto`, `cambio`, `opciones`, `aviso`, estado final con el coste y `error`.

### Configuración de la llamada
- Modelo: `campanas.modelo_narrador` (Sonnet 5.5 por defecto, Haiku 5.5 a elección). Haiku interpreta, resume y completa opciones.
- Esfuerzo `low` y salida con esquema JSON. Haiku va sin razonar; en Sonnet, el razonamiento llega en bloques aparte que no se leen.
- Si la API rechaza el esquema, se repite sin él y se lee el JSON con tolerancia.
- Si faltan opciones, se piden aparte a Haiku: siempre hay al menos dos.

## 7. Contexto y caché

Orden del prompt (lo estable arriba):

| # | Bloque | Dónde | Caché |
|---|---|---|---|
| 2 | Prompt del DJ + reglas del sistema (`textoReglasParaPrompt`) | `system` | **corte 1** |
| 3 | Ficha de campaña: mundo, sesión cero, PJ (trasfondo), lore constante | `system` | **corte 2** |
| 4 | Resumen de campaña + resúmenes de las últimas escenas | primer mensaje `user` | **corte 3** |
| 5 | Historial reciente (ventana de 10-20 turnos que avanza de 10 en 10) | `messages` | caché automática |
| 6 | Estado actual (ficha, lugar, PNJ presentes, relojes, votos) + lore activado | mensaje `role: "system"` al final | no |
| 7 | Acción del jugador | último `user` | no |

- **Lore activado**: palabras clave buscadas en los últimos 3 turnos + la acción; presupuesto de ~800 tokens; primero las constantes, después por prioridad. Las entradas `secreto_dj` se envían marcadas como "solo para el DJ".
- Nada variable (fechas, ids aleatorios) en los bloques 1-3; JSON serializado con claves ordenadas.
- Contexto objetivo: 6-25 mil tokens; **alarma si pasa de 60 mil** (lejos de los 100 mil en que Haiku cobra 5×).

## 8. Prompt del sistema del DJ

Vive en `src/dj/prompt.ts`, y las instrucciones propias de las reglas en `src/engine/srd5/index.ts`. Ideas principales:

- Narra en segunda persona y presente («abres la puerta»), en 40 a 90 palabras (25 a 60 en combate), y termina donde el jugador tiene que decidir.
- Lo ocurrido con los dados ya está decidido: se cuenta, no se cambia.
- Nada de números, reglas ni comentarios sobre la propia tarea dentro de la narración.
- Un solo momento por turno: sin cambiar de lugar ni de hora si el jugador no lo pide.
- Al menos dos opciones, que son el siguiente gesto de la misma escena, con su habilidad y dificultad si hay riesgo.
- Las personas tienen objetivos propios y solo saben lo que han visto.

## 9. Coste visible

- Cada llamada guarda `usage` en `uso_api` y calcula el coste con `config/precios.ts`:
  `coste = in×precio_in + cache_write×precio_write + cache_read×precio_read + out×precio_out`.
- La interfaz muestra por turno: tokens (entrada / caché leída / caché escrita / salida), coste del turno, coste acumulado de la campaña y del mes, y el % de caché leída.
- Límite de gasto mensual opcional (`LIMITE_MENSUAL_USD`): al superarlo, la app avisa y no lanza más turnos.

## 10. Estructura del proyecto

```text
/
├─ src/
│  ├─ engine/          # reglas: interfaz común, registro y srd5/
│  ├─ dj/              # turno, prompt, contexto, lectura de la respuesta, memoria, cliente de Claude y DJ simulado
│  ├─ db/              # esquema y consultas
│  ├─ server/          # Hono: rutas REST y turno en streaming, contraseña
│  ├─ client/          # React: páginas, ficha, combate, dado 3D, ilustraciones
│  ├─ comun/           # lo que comparten servidor y navegador
│  └─ config/          # precios, modelos y variables de entorno
├─ content/mundos/     # mundos en JSON
├─ tests/
├─ docs/
└─ CREDITS.md          # atribución del SRD 5.2.1
```

**Stack**: TypeScript, Node 22, Hono, React + Vite, `@libsql/client` (archivo local en desarrollo, Turso en producción), Zod, SDK oficial `@anthropic-ai/sdk`, Vitest.

**Pruebas**: el motor se prueba con semillas fijas (resultados exactos); el orquestador con un cliente de Claude simulado que devuelve respuestas predefinidas; una prueba manual "de humo" contra la API real antes de cada despliegue.

## 11. Plan de la Fase 2 (MVP) en pasos pequeños

> Plan original, ya ejecutado. Donde dice Ironsworn, hoy es la quinta edición.

1. Esqueleto: Hono + React + Vitest + CI de GitHub Actions; despliegue vacío en Railway con Turso.
2. Motor Ironsworn reducido + tests.
3. Esquema de base de datos y repositorios.
4. Crear personaje y campaña (mundo predefinido + sesión cero).
5. Orquestador de turno con streaming y herramientas.
6. Memoria (resúmenes, lorebook) y contexto con caché.
7. Contador de coste y límite mensual.
8. Deshacer último turno; pulido del texto; instrucciones de uso.

**Lo que necesitaré de ti en la Fase 2**: crear una cuenta en Railway y otra en Turso (o darme acceso), y poner tu clave de Anthropic como variable de entorno en Railway. No la necesito en el repositorio. Mientras tanto se puede desarrollar y probar con la base de datos local y un cliente simulado.

## 12. Mejoras futuras (sin implementar)

### Interfaz cuidada (después del MVP de texto)
- Panel lateral con ficha, votos y barras de progreso; registro de tiradas con dados animados; mapa de lugares visitados; temas visuales por mundo; versión móvil (PWA antes que app nativa).

### Imágenes (Fase 3, ver `research/06` y `research/07`)
- **Avatares**: procedural con DiceBear (gratis, instantáneo) desde la interfaz cuidada; retrato IA a partir de la descripción del jugador (Haiku escribe el prompt y la ficha visual; 3-4 variantes; el elegido es la referencia canónica).
- **Escenas**: botón "ilustrar escena" y generación automática en momentos que decide el código (lugar nuevo, PNJ importante, combate, cierre de capítulo), con límite por sesión, imagen reutilizada por lugar y generación asíncrona.
- Proveedor detrás de la interfaz `GeneradorImagen` (FLUX o Gemini Flash Image primero). Almacenamiento en la nube (Cloudflare R2 o S3). ~0,20-0,40 $ por sesión con escenas automáticas.

### Voz con ElevenLabs (ver `research/08`)
- Botón "escuchar" por turno con `eleven_flash_v2_5` y una voz de narrador; después streaming en paralelo (WebSocket) mientras Claude escribe, voces diseñadas para PNJ importantes y *audio tags*.
- Es el añadido más caro: ~800-1.600 créditos por turno (unos 150 turnos con el plan Creator), así que irá desactivado por defecto y con contador propio.

### Otros
- Niveles 6 a 20 y el resto de conjuros y monstruos del SRD 5.2.1.
- Otros sistemas de reglas (módulos nuevos junto a `srd5`).
- Creación de mundos asistida por IA (diseñada en la sección 5).
- Búsqueda semántica en el lorebook (embeddings) cuando crezca.
- Cuentas de usuario y multijugador.
