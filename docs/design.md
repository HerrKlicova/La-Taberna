# Diseño · La Taberna (MVP de rol en solitario con DJ de IA)

> Fase 1. Basado en la investigación aprobada (`docs/research/`): **Ironsworn reducido**, reglas en código, estado estructurado, memoria jerárquica, coste medido por turno y **todo alojado en la nube**. Las decisiones menores están en `docs/decisiones.md`.

## 1. Objetivos y alcance

**El MVP (Fase 2) incluye**
- Crear personaje (ficha Ironsworn reducida) y campaña (mundo predefinido + "sesión cero").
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
| Secretos | Variables de entorno de Railway | `ANTHROPIC_API_KEY`, `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `APP_PASSWORD`. Nunca en el repositorio ni en el navegador. | — |
| Código y CI | GitHub (`HerrKlicova/La-Taberna`) + GitHub Actions (tests en cada PR) | Ya existe. | Gratis |

Alternativa considerada: Cloudflare Workers + D1 (gratis y también SQLite), descartada para el MVP por el límite de CPU del plan gratuito y porque obliga a un entorno de ejecución distinto de Node. El código usa Hono y un cliente de base de datos abstracto, así que migrar más adelante es viable.

**Acceso**: el MVP es para un solo jugador (tú). Se protege con una contraseña (`APP_PASSWORD`) y una cookie de sesión firmada. Las cuentas de usuario se dejan para cuando haya multijugador.

## 3. Modelo de datos

Tablas (SQLite/libSQL, con Drizzle ORM). Los campos JSON se validan con Zod.

```text
mundos
  id, nombre, descripcion, tono, sistema_id ("ironsworn"),
  datos JSON  -- lugares, facciones, PNJ semilla, oráculos temáticos, estilo visual
  origen ("predefinido" | "generado"), creado_en

campanas
  id, mundo_id, titulo, sistema_id, modelo_narrador ("claude-haiku-5-5" | "claude-sonnet-5-5"),
  sesion_cero JSON  -- tono, letalidad, líneas, velos, temas deseados, estilo de narración
  estado_mundo JSON -- lugar_actual, hora, relojes de amenaza/facción, pistas reveladas
  escena_actual_id, turno_actual, creado_en, actualizado_en

personajes
  id, campana_id, nombre, descripcion, trasfondo,
  ficha JSON        -- específica del sistema (Ironsworn: atributos, contadores, votos, vínculos, recursos)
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
  mecanica JSON     -- movimiento, tirada, resultado, consecuencia exigida
  cambios_estado JSON -- herramientas aplicadas y su resultado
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

El motor es un paquete TypeScript **puro** (sin red ni base de datos) con un RNG inyectable, así se puede testear con semillas fijas. Cada sistema implementa la misma interfaz:

```ts
interface SistemaReglas<Ficha> {
  id: string;                          // "ironsworn"
  nombre: string;
  esquemaFicha: z.ZodType<Ficha>;      // validación de la hoja de personaje
  crearFicha(entrada: EntradaCreacion): Ficha;
  movimientos: DefMovimiento[];        // catálogo: id, nombre, cuándo se usa, atributos válidos
  resolver(peticion: PeticionMovimiento, ficha: Ficha, rng: Rng): ResultadoMecanico;
  aplicarCambio(ficha: Ficha, cambio: CambioEstado): { ficha: Ficha; error?: string };
  oraculos: Record<string, TablaOraculo>;
  textoReglasParaPrompt(): string;     // resumen breve de reglas para el DJ (estable → cacheable)
  fichaParaPrompt(ficha: Ficha): string; // estado compacto para cada turno
  herramientas(): ToolDefinition[];    // herramientas que el narrador puede llamar
}

type ResultadoMecanico = {
  movimiento: string;
  tirada: { accion: number; modificador: number; desafio: [number, number] };
  grado: "exito_fuerte" | "exito_debil" | "fallo";
  giro: boolean;                       // dobles en los d10
  consecuencia_exigida?: {             // el narrador DEBE aplicarla
    tipo: "daño" | "estres" | "suministros" | "impulso" | "complicacion" | "reloj";
    rango?: [number, number];
  };
  texto_para_narrador: string;         // "Éxito débil: lo consigues, pero pagas un precio."
};
```

**Ironsworn reducido (MVP)**
- Atributos: Agilidad, Corazón, Hierro, Sombra, Ingenio (reparto 3/2/2/1/1).
- Contadores: Salud 5, Espíritu 5, Suministros 5, Impulso +2 (máx. +10, reinicio +2).
- Movimientos: Enfrentar el peligro, Obtener ventaja, Recabar información, Sanar, Reabastecerse, Emprender un viaje, Enfrentarse (inicio de combate), Golpear, Forcejear, Superar el daño, Superar el estrés, Jurar un voto, Alcanzar un hito, Cumplir un voto, Pagar el precio.
- Votos con progreso (problemático, peligroso, formidable, extremo, épico).
- Oráculos: Acción + Tema, Sí/No con probabilidad, nombres, lugares; más los temáticos de cada mundo.
- Atribución CC BY 4.0 a Shawn Tomkin en `CREDITS.md` y en el pie de la web.

**Añadir otro sistema** (p. ej., "d20 ligero") = nueva carpeta `src/engine/<sistema>/` que implemente la interfaz y se registre en `src/engine/registro.ts`. El orquestador, la base de datos (la ficha es JSON) y la interfaz no cambian; la vista de ficha se elige por `sistema_id`.

## 5. Mundos como datos

- **Mundos predefinidos** en `content/mundos/*.json` (validados por `esquemaMundo`). El MVP trae **uno**: una tierra fronteriza de fantasía oscura en español, original (no se usa el escenario de las Tierras de Hierro).
- Un mundo contiene: descripción, tono, estilo visual, lugares, facciones (con reloj), PNJ semilla, verdades del mundo, oráculos temáticos y **entradas de lorebook** iniciales.
- Al crear una campaña, el mundo se **copia** a la campaña (sus entradas pasan al lorebook de la campaña), así la campaña puede cambiar el mundo sin afectar al original.
- **Creación asistida por IA (diseñada, no en el MVP)**: el jugador escribe una idea ("un archipiélago de piratas con magia de mareas"); Sonnet 5.5 genera un JSON que cumple `esquemaMundo` mediante salida estructurada; el jugador lo revisa y lo edita; se guarda como `mundos.origen = "generado"` y sus entradas van al lorebook.

## 6. Flujo de un turno

```
1. Jugador envía acción ───────────────► POST /api/campanas/:id/turnos
2. Servidor guarda la acción (turno "pendiente") y construye el contexto
3. Llamada 1 a Claude (streaming)
     El DJ decide:
       a) No hace falta tirada → narra directamente (stream al jugador) → ir a 6
       b) Hace falta tirada → llama a la herramienta `hacer_movimiento`
4. El MOTOR resuelve en código: dados (RNG del servidor), grado, giro, consecuencia exigida.
   Se guarda en `tiradas` y se envía al navegador (el jugador ve la tirada antes de la narración).
5. Llamada 2 a Claude (misma caché, + tool_result con el resultado) → narra en streaming
6. El DJ llama herramientas de estado al final: `aplicar_cambio` (daño, objetos, impulso…),
   `mover_a`, `actualizar_pnj`, `avanzar_reloj`, `revelar_pista`, `nuevo_lore`, `cerrar_escena`.
   El código VALIDA cada una (aplicarCambio) y devuelve error si no es posible.
7. Comprobación de consecuencia: si había `consecuencia_exigida` y el DJ no aplicó un cambio
   de ese tipo, el servidor aplica el mínimo por defecto y lo marca en el registro.
8. Guardado automático en una transacción: turno, cambios, snapshot de estado, uso_api.
9. Respuesta final por SSE: estado actualizado (ficha, votos) + coste del turno + acumulado.
10. Tareas de fondo: si se cerró la escena o pasaron 10 turnos → resumen con Haiku
    (resumen de escena + hechos nuevos para el lorebook + resumen de campaña cada 3 escenas).
```

Eventos SSE hacia el navegador: `tirada`, `texto` (fragmentos de narración), `estado`, `coste`, `fin`, `error`.

**Normalmente hay 1-2 llamadas por turno** con el mismo prefijo, así que la segunda casi siempre lee de caché. No hay un paso de "interpretación" aparte: el narrador decide el movimiento con una herramienta y el motor lo resuelve. Si se ve que el DJ abusa o evita tiradas, la Fase 2 permite añadir un clasificador previo con Haiku sin cambiar el resto.

**Tirada iniciada por el jugador**: la interfaz también tiene un botón "Hacer movimiento" (movimiento + atributo). En ese caso el paso 3b lo hace el jugador y el DJ recibe el resultado directamente.

### Configuración de la llamada
- Modelo: `campanas.modelo_narrador` (Haiku 5.5 por defecto).
- Razonamiento: apagado o bajo en la narración (Haiku 5.5: `thinking: {type: "disabled"}`; Sonnet 5.5: `thinking: {type: "between_tools"}`). Se mide y se ajusta.
- `tool_choice: auto` (Sonnet 5.5 no admite forzar herramientas); herramientas con `strict: true`.
- `max_tokens` de seguridad ~1.200; la longitud deseada se pide en el prompt (80-200 palabras).
- Errores de API: reintentos del SDK; si falla, el turno queda "pendiente" y se puede reintentar sin perder la acción.

## 7. Contexto y caché

Orden del prompt (lo estable arriba):

| # | Bloque | Dónde | Caché |
|---|---|---|---|
| 1 | Herramientas del sistema de reglas | `tools` | sí (estable) |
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

Borrador (vive en `src/dj/prompt.ts`; se ajustará con pruebas):

```text
Eres el Director de Juego (DJ) de una partida de rol en solitario, en español.
Narras el mundo y das voz a sus personajes. No eres el árbitro de las reglas:
el motor del juego tira los dados y te da el resultado, que es definitivo.

# Principios
- Sé fan del personaje jugador, pero no le regales nada. El mundo es peligroso y coherente.
- Narra en segunda persona y en presente. Entre 80 y 200 palabras por respuesta.
- Termina siempre en un punto en el que el jugador tenga que decidir. Nunca decidas,
  hables ni sientas por el personaje jugador más allá de lo que ha declarado.
- Da información suficiente para tomar buenas decisiones: señala peligros, salidas y oportunidades.
- Los PNJ tienen objetivos propios y pueden negarse, mentir o pedir algo a cambio.
  Un PNJ solo sabe lo que figura en su lista de conocimientos o lo que ha visto.
- Respeta lo establecido: el estado y el lore que recibes son la verdad. Si algo no está, no existe todavía.
- Respeta siempre las líneas y velos de la sesión cero.

# Cuándo hay tirada
- Si la acción es arriesgada o su resultado es incierto y algo importa, llama a
  `hacer_movimiento` ANTES de narrar el desenlace. No escribas el resultado antes de recibirlo.
- Si no hay riesgo, narra el éxito sin tirar.
- Si la acción es imposible con el estado actual (no tiene el objeto, no está en el lugar), dilo
  dentro de la ficción y ofrece alternativas.

# Cómo usar el resultado
- Éxito fuerte: consigue lo que quería y quizá algo más.
- Éxito débil: lo consigue, pero con un coste, una complicación o una elección difícil.
- Fallo: no lo consigue y la situación empeora. Falla hacia delante: la historia avanza.
- Giro: introduce algo inesperado (bueno o malo) relacionado con la escena.
- Si el resultado trae una "consecuencia exigida", aplícala con `aplicar_cambio` y nárrala.

# Estado
- Usa las herramientas para TODO cambio: daño, objetos, lugar, PNJ, relojes, pistas, lore nuevo.
  Lo que no pase por una herramienta no habrá ocurrido.
- Cuando una escena termine de forma natural, llama a `cerrar_escena` con un título.

# Estilo
- Tono y estilo: {{tono_de_la_sesion_cero}}.
- Evita repetir estructuras y adjetivos de turnos anteriores. Si necesitas inspiración,
  usa la semilla del oráculo que recibes en el estado.
```

Más 2-3 **ejemplos breves** (turno con tirada y éxito débil, turno sin tirada, PNJ que se niega) y la descripción de cada herramienta con "cuándo usarla" y un ejemplo, que es lo que más mejoró la calidad en ChatRPG.

## 9. Coste visible

- Cada llamada guarda `usage` en `uso_api` y calcula el coste con `config/precios.ts`:
  `coste = in×precio_in + cache_write×precio_write + cache_read×precio_read + out×precio_out`.
- La interfaz muestra por turno: tokens (entrada / caché leída / caché escrita / salida), coste del turno, coste acumulado de la campaña y del mes, y el % de caché leída.
- Límite de gasto mensual opcional (`LIMITE_MENSUAL_USD`): al superarlo, la app avisa y no lanza más turnos.

## 10. Estructura del proyecto

```text
/
├─ src/
│  ├─ engine/                 # motor de reglas (puro, sin dependencias de red)
│  │  ├─ tipos.ts             # interfaz SistemaReglas, Rng, ResultadoMecanico
│  │  ├─ rng.ts               # RNG con semilla (crypto en producción)
│  │  ├─ registro.ts          # sistemas disponibles
│  │  └─ ironsworn/           # ficha, movimientos, oráculos, herramientas, textos
│  ├─ dj/                     # todo lo que habla con Claude
│  │  ├─ prompt.ts            # prompt del DJ y ejemplos
│  │  ├─ contexto.ts          # construcción del prompt ordenado para caché
│  │  ├─ lorebook.ts          # activación por palabras clave
│  │  ├─ memoria.ts           # resúmenes de escena y campaña
│  │  ├─ turno.ts             # orquestador del turno (bucle de herramientas)
│  │  └─ claude.ts            # cliente del SDK de Anthropic
│  ├─ db/                     # esquema Drizzle, migraciones, repositorios
│  ├─ server/                 # Hono: rutas REST + SSE, autenticación por contraseña
│  ├─ client/                 # React + Vite: crear PJ, crear campaña, partida, ficha, coste
│  └─ config/                 # precios.ts, modelos, variables de entorno (validadas con Zod)
├─ content/mundos/            # mundos predefinidos en JSON
├─ tests/                     # Vitest: motor (con semillas), contexto, coste, turno con Claude simulado
├─ docs/                      # investigación, diseño, decisiones
├─ CREDITS.md                 # atribución Ironsworn CC BY 4.0
└─ package.json               # un solo paquete; scripts dev, build, test, db:migrate
```

**Stack**: TypeScript, Node 22, Hono, React + Vite, Drizzle ORM + `@libsql/client` (archivo local en desarrollo, Turso en producción), Zod, SDK oficial `@anthropic-ai/sdk`, Vitest.

**Pruebas**: el motor se prueba con semillas fijas (resultados exactos); el orquestador con un cliente de Claude simulado que devuelve llamadas a herramientas predefinidas; una prueba manual "de humo" contra la API real antes de cada despliegue.

## 11. Plan de la Fase 2 (MVP) en pasos pequeños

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
- Otros sistemas de reglas (módulo "d20 ligero" compatible con el SRD 5.2.1).
- Creación de mundos asistida por IA (diseñada en la sección 5).
- Búsqueda semántica en el lorebook (embeddings) cuando crezca.
- Cuentas de usuario y multijugador.
