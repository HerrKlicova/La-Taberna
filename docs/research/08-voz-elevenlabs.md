# 08 · Narración con voz (ElevenLabs)

> Solo análisis, no se implementa en el MVP. Eugenio ya tiene suscripción a ElevenLabs. Datos de la documentación oficial de modelos de ElevenLabs y de una recopilación de precios del 22-11-2026; **hay que confirmar el plan y los créditos de su cuenta** antes de implementarlo.

## Modelos con español

| Modelo | Latencia (según ElevenLabs) | Uso recomendado | Precio API por 1.000 caracteres |
|---|---|---|---|
| `eleven_flash_v2_5` | ~100 ms | Tiempo real, bajo coste | ~0,04 $ (50 % más barato por carácter) |
| `eleven_v4_turbo` | ~100 ms | Tiempo real con más calidad; admite *audio tags* | ~0,04 $ |
| `eleven_v3_conversational` | ~165-280 ms | Tiempo real expresivo; *audio tags* | ~0,04 $ |
| `eleven_v3` / `eleven_v4` | Mayor | Máxima expresividad, diálogo con varias voces | ~0,08 $ |
| `eleven_multilingual_v2` | Mayor que Flash | Narración larga estable | ~0,08 $ |

Las latencias que publica ElevenLabs no incluyen la red. Una medición independiente (Coval, agosto 2026) dio más de 1 s hasta el primer audio en todos los modelos de ElevenLabs probados. Hay que contar con **~0,5-1,5 s** desde que llega el texto hasta que suena.

## Planes y créditos

| Plan | Precio/mes | Créditos/mes |
|---|---|---|
| Free | 0 $ | 10.000 (sin licencia comercial) |
| Starter | 6 $ | 30.000 |
| Creator | 22 $ | 121.000 |
| Pro | 99 $ | 600.000 |
| Scale | 299 $ | 1.800.000 |

- En texto a voz, **1 crédito ≈ 1 carácter** (los modelos Flash/Turbo, 0,5-1 crédito por carácter en la API). Los créditos de la suscripción se pueden gastar desde la API.
- Los créditos no usados se acumulan hasta dos meses (máximo 3× la cuota mensual).

## Coste estimado

Una narración típica de 200-350 palabras en español son **~1.200-2.000 caracteres**. Tomamos 1.600:

| Modelo | Créditos por turno | Turnos con el plan Creator (121k) | Turnos con el plan Pro (600k) | Equivalente API |
|---|---|---|---|---|
| Flash v2.5 (0,5 crédito/carácter) | ~800 | ~150 | ~750 | ~0,06 $/turno |
| v3 / Multilingual (1 crédito/carácter) | ~1.600 | ~75 | ~375 | ~0,13 $/turno |

**Conclusión: la voz cuesta 10-200 veces más que el texto** (Haiku ~0,0006 $/turno, Sonnet ~0,01 $/turno). Con el plan Creator, una sesión de 60 turnos con voz en todo consumiría la mayor parte de los créditos del mes. Por eso:
- Voz **desactivada por defecto**, o solo en momentos destacados (inicio de escena, diálogo de PNJ, desenlace).
- **Botón "escuchar"** por turno (bajo demanda), con caché del audio generado.
- Narración más corta cuando la voz está activa.
- El contador de coste debe mostrar también los créditos de ElevenLabs gastados (la API devuelve el número de caracteres cobrados).

## Cómo encajaría técnicamente

### Opción 1 · Por turno, tras narrar (la más sencilla)
1. Claude termina la narración (streaming de texto a la pantalla).
2. El servidor envía el texto a la API de texto a voz de ElevenLabs con *streaming* de audio y lo reenvía al navegador.
3. Latencia añadida: el tiempo de la narración completa + ~1 s.

### Opción 2 · Streaming en paralelo (más inmersiva)
- ElevenLabs tiene un **WebSocket de entrada en streaming**: se le van enviando trozos de texto según Claude los genera y devuelve audio en tiempo real.
- El servidor reenvía los *deltas* de texto de Claude a ElevenLabs por frase completa; el audio empieza a sonar ~1-2 s después de empezar la narración.
- Más compleja (gestión de dos streams, cortes, reintentos), pero da la sensación de un narrador en vivo.

### Voces por personaje
- **Voz del narrador** fija por campaña.
- **Voces de PNJ**: ElevenLabs permite **diseñar una voz a partir de una descripción** ("enano viejo, voz grave y ronca, acento rural") y guardarla. Se haría al crear un PNJ importante y se guardaría su `voice_id`.
- Para mezclar narrador y PNJ en un turno, el narrador debería devolver la narración **segmentada** (`{narrador: "...", "Borin": "..."}`) mediante salida estructurada, y cada segmento iría con su voz. Los modelos v3/v4 admiten diálogo con varias voces en una sola petición.
- *Audio tags* (en v3 conversacional y v4 turbo): indicaciones como susurrar o reír, que Claude puede insertar en el texto.

### Entrada por voz (opcional, más adelante)
- ElevenLabs también ofrece **voz a texto** (transcripción): el jugador podría hablar su acción. Alternativa: la API de reconocimiento de voz del propio navegador (gratis, calidad variable).
- Un "agente de voz" completo (conversación continua) existe en ElevenLabs, pero aquí no encaja: el DJ necesita nuestro motor de reglas y nuestro estado. Mejor usar solo las piezas de texto a voz y voz a texto.

### Seguridad y alojamiento
- La clave de ElevenLabs va como **secreto del hosting**, igual que la de Anthropic. Nunca en el navegador.
- El audio generado se puede guardar en almacenamiento de objetos en la nube para no volver a pagarlo al reproducirlo otra vez.

## Recomendación
- Fase posterior a las imágenes (o en paralelo, es independiente).
- Empezar por la **Opción 1 con un botón "escuchar"**, modelo **Flash v2.5** (español, más barato, baja latencia) y una sola voz de narrador.
- Después: streaming en paralelo, voces por PNJ y *audio tags*.
- Antes de implementarlo: comprobar el plan de Eugenio y los créditos disponibles.

## Fuentes
- Modelos de ElevenLabs (oficial): <https://elevenlabs.io/docs/overview/models>
- Texto a voz (oficial): <https://elevenlabs.io/docs/overview/capabilities/text-to-speech>
- Recopilación de planes y precios (Cartesia, 22-11-2026; fuente de un competidor): <https://www.cartesia.ai/learn/elevenlabs-pricing>
- Optimización de latencia (ElevenLabs): <https://elevenlabs.io/blog/voice-agent-latency-optimization>
