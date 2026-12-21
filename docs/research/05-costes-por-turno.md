# 05 · Costes por turno y prompt caching

> Precios verificados el 21-12-2026 en la documentación oficial de Anthropic (<https://platform.claude.com/docs/en/about-claude/pricing>). En USD por millón de tokens (MTok).

## Precios oficiales

| Modelo | Entrada | Escritura caché 5 min | Escritura caché 1 h | Lectura de caché | Salida |
|---|---|---|---|---|---|
| **claude-haiku-5-5** (prompt ≤ 100.000 tokens) | 0,10 $ | 0,125 $ | 0,20 $ | **0,01 $** (0,1×) | 0,50 $ |
| claude-haiku-5-5 (prompt > 100.000 tokens) | 0,50 $ | 0,625 $ | 1,00 $ | 0,05 $ | 2,50 $ |
| **claude-sonnet-5-5** | 2,00 $ | 2,50 $ | 4,00 $ | **0,10 $** (0,05×) | 10,00 $ |

Notas importantes:
- **Haiku 5.5 multiplica por 5 su precio si el prompt pasa de 100.000 tokens** (incluidas las lecturas de caché). Hay que mantener el contexto por debajo de ese límite. Con el diseño propuesto estaremos en 5-25 mil.
- Sonnet 5.5 cobra la lectura de caché a 0,05× (más barata de lo normal).
- **Batch API**: −50 %, pero es asíncrona (no sirve para el turno; sí para resúmenes nocturnos o tareas de mantenimiento).
- **Thinking** (razonamiento) se cobra como **salida**. Haiku 5.5 y Sonnet 5.5 lo activan por defecto (modo adaptativo). Para narrar no aporta mucho y puede duplicar el coste: hay que **desactivarlo o usar `effort: "low"`** en la llamada de narración y medir.
- El tokenizador de los modelos Claude 4.7 y posteriores produce ~30 % más tokens que el anterior para el mismo texto. Las estimaciones de abajo son aproximadas; el número real se mide con el endpoint `count_tokens` y con el campo `usage` de cada respuesta.
- Datos de residencia en EE. UU. (`inference_geo: "us"`) suben un 10 %. No lo necesitamos.

## Reglas del prompt caching (resumen)

- La caché funciona por **prefijo exacto** en este orden: `tools` → `system` → `messages`. Cualquier cambio de un byte invalida todo lo que va detrás.
- **Mínimo cacheable**: 512 tokens en Haiku 5.5 y Sonnet 5.5 (si el prefijo es más corto, no se cachea y no da error).
- **Duración**: 5 minutos por defecto (se renueva gratis con cada lectura) o 1 hora (`ttl: "1h"`, escritura a 2×).
- **Hasta 4 puntos de corte** (`cache_control`). Existe **caché automática** (un `cache_control` en la raíz de la petición que avanza solo con la conversación).
- **Mensajes de sistema a mitad de conversación** (`role: "system"` dentro de `messages`, disponible en Haiku 5.5 y Sonnet 5.5): permiten meter instrucciones o estado nuevo sin tocar el `system` de arriba, así que no invalidan la caché.
- Se comprueba con `usage.cache_read_input_tokens` y `usage.cache_creation_input_tokens`.
- Invalidan la caché: cambiar herramientas, cambiar el modelo, cambiar los parámetros de thinking o `effort`, añadir o quitar imágenes, poner la fecha/hora en el `system`, JSON con claves en orden variable.

## Anatomía de un turno (estimación)

| Bloque | Tokens aprox. | ¿Cambia? | Caché |
|---|---|---|---|
| Herramientas (cambios de estado) + prompt del DJ (principios, reglas, ejemplos) | 3.000 | Nunca | Punto de corte 1 |
| Ficha de campaña (sesión cero, mundo, PJ, lore constante) | 1.500 | Rara vez | Punto de corte 2 |
| Resumen de campaña + resúmenes de escena | 1.000 | Cada ~10 turnos | Punto de corte 3 |
| Historial reciente (≈10 intervenciones) | 4.500 | Crece cada turno | Caché automática |
| Estado actual + lore activado (mensaje de sistema al final) | 800 | Cada turno | Sin caché |
| Acción del jugador | 60 | Cada turno | Sin caché |
| **Total entrada** | **≈ 11.000** | | |
| **Salida**: narración 200-350 palabras + llamadas a herramientas | **≈ 500** | | |

Con caché, en un turno típico se leen ≈ 9.700 tokens de caché, se escriben ≈ 500 (el turno anterior) y ≈ 860 van sin caché.

Además, amortizado por turno: una llamada de **resumen con Haiku** cada 10 turnos (≈ 6.000 de entrada, 400 de salida) y la **reescritura de la caché del historial** cuando la ventana avanza (se hace en bloques de 10 turnos para que ocurra 1 de cada 10 veces).

## Coste por turno

Cálculo con los precios de arriba (script reproducible en el apartado final). "Salida 1.500" simula que se cuela razonamiento (thinking) o una narración larga.

| Escenario (entrada) | Modelo | Salida | Sin caché | **Con caché + resúmenes** | Turnos con 100 $ |
|---|---|---|---|---|---|
| Inicio de campaña (6k) | Haiku 5.5 | 500 | 0,00085 $ | **0,0006 $** | ~170.000 |
| Inicio de campaña (6k) | Sonnet 5.5 | 500 | 0,017 $ | **0,0098 $** | ~10.000 |
| **Típico (11k)** | **Haiku 5.5** | 500 | 0,00135 $ | **0,00064 $** | **~157.000** |
| Típico (11k) | Haiku 5.5 | 1.500 | 0,00185 $ | 0,00114 $ | ~88.000 |
| **Típico (11k)** | **Sonnet 5.5** | 500 | 0,027 $ | **0,0103 $** | **~9.700** |
| Típico (11k) | Sonnet 5.5 | 1.500 | 0,037 $ | 0,0203 $ | ~4.900 |
| Campaña grande (25k) | Haiku 5.5 | 500 | 0,00275 $ | 0,00078 $ | ~129.000 |
| Campaña grande (25k) | Sonnet 5.5 | 500 | 0,055 $ | 0,0117 $ | ~8.600 |

### Lectura de los números
- **Con Sonnet 5.5 el coste lo domina la salida** (500 tokens = 0,005 $, la mitad del turno). Acortar la narración y apagar el razonamiento es la palanca principal; la caché es la segunda (divide la entrada por ~6).
- **Con Haiku 5.5 el turno cuesta menos de una décima de céntimo.** Con 100 $/mes el límite práctico es el tiempo de juego, no el dinero.
- **Comparativa con apps comerciales**: Old Greg's Tavern cobra ~0,05-0,10 $ por ronda; AI Game Master ~0,03-0,04 $. Con Sonnet 5.5 y caché nuestro coste es ~0,01 $; con Haiku 5.5, ~0,0006 $.
- **Una sesión de 2 h (≈ 60 turnos)**: ~0,04 $ con Haiku, ~0,62 $ con Sonnet. Con 100 $/mes: ~160 sesiones con Sonnet, prácticamente ilimitado con Haiku.
- **Fallos de caché**: si el jugador tarda más de 5 minutos entre turnos, la caché caduca y el siguiente turno reescribe ~11k tokens (Sonnet: +0,027 $, como 2-3 turnos; Haiku: +0,0014 $). Opciones: aceptar el coste, usar `ttl: "1h"` en el bloque estable, o enviar un "mantener viva" con `max_tokens: 0` antes de que caduque. Para el MVP: medir primero.

### Estrategia recomendada
1. **Modelo mixto configurable**: Haiku 5.5 para resúmenes, extracción de hechos y clasificación de acciones; el narrador configurable por campaña (Haiku por defecto, Sonnet como "calidad alta").
2. **Orden del prompt pensado para caché**: lo estable arriba; el estado del turno al final como mensaje de sistema a mitad de conversación; nada de fechas ni IDs variables en el `system`.
3. **Ventana de historial que avanza a saltos** (cada 10 turnos) para no invalidar la caché cada turno.
4. **Thinking apagado o `effort: "low"`** en la narración; medir si mejora la calidad antes de subirlo.
5. **Límite de longitud** de la narración (por prompt y con `max_tokens` de seguridad).
6. **Medir siempre**: guardar `usage` de cada llamada y calcular el coste con una tabla de precios en la configuración. Mostrarlo al jugador por turno y acumulado (requisito del MVP).

## Script de cálculo

```python
# Precios USD/MTok (21-12-2026)
P = {'haiku': dict(i=0.10, w=0.125, r=0.01, o=0.50),
     'sonnet': dict(i=2.0, w=2.5, r=0.10, o=10.0)}

def turno(m, leidos, escritos, entrada, salida):
    p = P[m]
    return (leidos*p['r'] + escritos*p['w'] + entrada*p['i'] + salida*p['o']) / 1e6

# Turno típico: 11k de contexto, 500 de salida
ctx, out = 11000, 500
for m in P:
    base = turno(m, ctx - 1360, 500, 860, out)
    amort = 500*P[m]['w']/1e6 + turno('haiku', 0, 0, 6000, 400)/10  # ventana + resumen
    print(m, round(base + amort, 5))
```

## Fuentes

- Precios oficiales: <https://platform.claude.com/docs/en/about-claude/pricing>
- Prompt caching (mínimos, TTL, invalidación): <https://platform.claude.com/docs/en/build-with-claude/prompt-caching>
- Old Greg's Tavern (precio por ronda): <https://apps.apple.com/app/id6759301366>
- AI Game Master (precio por turno): <https://apps.apple.com/app/id6475002750>
- Tavern open source (~0,28 $ por sesión en solitario con Claude): <https://t11z.github.io/tavern>
