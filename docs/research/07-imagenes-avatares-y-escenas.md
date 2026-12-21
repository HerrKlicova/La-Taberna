# 07 · Imágenes: avatares de personaje y escenas del entorno

> Amplía 06 con los dos casos que pidió Eugenio el 21-12-2026. Solo análisis, no se implementa en el MVP. Los precios por imagen salen de 06.

## Caso A · Avatares de personaje

### A1. Avatar procedural (sin IA, coste cero)
- **DiceBear**: librería open source (código MIT) que genera un **SVG a partir de una semilla** (por ejemplo, el id del personaje). La misma semilla da siempre el mismo avatar. Tiene 69 estilos, entre ellos personajes ilustrados y pixel art (*adventurer*, *pixel-art*). Cada estilo tiene la licencia de su artista; según DiceBear, todas permiten uso comercial, algunas con atribución.
- Se puede usar **como librería dentro de nuestra app**, sin llamadas externas. Su API HTTP alojada es gratuita solo para uso no comercial.
- Opciones del estilo (pelo, ropa, accesorios, color) → podemos mapear campos de la ficha (p. ej., "pelo rojo", "capa") a opciones del SVG.
- **Papel en el producto**: avatar por defecto instantáneo nada más crear el personaje, y respaldo si falla o no se quiere la imagen IA.

### A2. Avatar a partir de la descripción del jugador (IA)
Flujo propuesto:
1. El jugador describe a su personaje en lenguaje natural (en la creación de personaje).
2. **Haiku 5.5** convierte esa descripción en una **ficha visual estructurada** (especie, edad, complexión, cara, pelo, ropa, rasgos distintivos, paleta) y en un prompt de imagen en inglés con el **estilo fijo de la campaña**. Coste < 0,001 $.
3. El generador de imagen (FLUX, Gemini Flash Image o GPT Image) produce **3-4 variantes** pequeñas; el jugador elige una (≈ 0,05-0,20 $ en total).
4. La elegida se guarda como **retrato canónico** (imagen de referencia) junto con su ficha visual.
5. Edición posterior: "ahora con cicatriz y armadura nueva" → edición de imagen usando el retrato como referencia, no generación desde cero.

Detalles a tener en cuenta:
- La ficha visual en texto se guarda y se reutiliza siempre igual. Es la base de la coherencia (ver 06).
- **Recorte cuadrado** para el avatar y versión de cuerpo entero si se quiere usar en escenas.
- Moderación: el filtro del proveedor puede bloquear descripciones; mostrar un mensaje claro y ofrecer el avatar procedural.
- Retratos de **PNJ importantes** con el mismo flujo, generados al aparecer por primera vez (o a petición).

## Caso B · Escenas del entorno

### B1. Bajo demanda ("ilustrar esta escena")
- Botón en la interfaz de juego. Por ejemplo: "estás en una taberna hablando con un enano" → imagen de la escena.
- Haiku construye el prompt a partir del **estado estructurado** (lugar actual + PNJ presentes + momento + clima/hora), no del texto narrado completo, para que la imagen sea fiel al estado.
- Si aparecen el PJ o PNJ con retrato canónico, se pasan como **imágenes de referencia** (FLUX hasta 8, Gemini hasta 14).
- Coste: una imagen por pulsación (0,02-0,07 $). Se muestra en el contador de coste.

### B2. Automática en momentos clave
Disparadores que decide el **código** (no el modelo), para que el gasto sea predecible:
- **Llegada a un lugar nuevo** (el estado cambia `lugar_actual` a uno sin imagen).
- **Primera aparición de un PNJ importante**.
- **Inicio de combate** o de escena climática (cumplir un voto, giro con dobles).
- **Cierre de sesión / capítulo**: imagen de "portada" del resumen.

Reglas de presupuesto:
- Límite configurable por sesión y por mes (p. ej., 10 imágenes automáticas por sesión).
- **Caché por lugar**: un lugar visitado reutiliza su imagen; solo se regenera si cambia algo importante ("la taberna en llamas" → edición de la imagen anterior).
- Generación **asíncrona**: la narración aparece al instante y la imagen se añade cuando llega (FLUX/Gemini tardan segundos; GPT Image puede tardar ~2 min).

### Coherencia visual entre escenas
1. **Estilo fijo por campaña** elegido en la sesión cero (acuarela, tinta, pixel art, óleo…), añadido a todos los prompts.
2. **Retratos canónicos** como referencia de cada personaje presente.
3. **Imagen canónica por lugar** reutilizada o editada.
4. Evitar escenas con más de 2-3 personajes con referencia (la calidad baja).

## Coste estimado por sesión de 2 h

| Uso | Imágenes | Coste aprox. (0,03 $/imagen) |
|---|---|---|
| Solo avatar al crear personaje (4 variantes) | 4 (una vez) | 0,12 $ una vez |
| Escenas bajo demanda | 2-5 | 0,06-0,15 $ |
| Automáticas en momentos clave | 4-8 | 0,12-0,24 $ |
| **Total sesión con escenas automáticas** | | **≈ 0,20-0,40 $** |

Con Haiku narrando (~0,04 $ por sesión), las imágenes serían el gasto principal. Por eso se recomienda que vengan **desactivadas por defecto** y con límite.

## Recomendación para la Fase 3
- Avatar procedural (DiceBear) desde el MVP o la versión con interfaz cuidada, porque no cuesta nada.
- Primer proveedor de imagen: **FLUX** (mejor coherencia con referencias en la comparativa de 06 y precio bajo) o **Gemini Flash Image** (muy buena edición). Detrás de una interfaz `GeneradorImagen` para poder cambiar.
- Orden de implementación: retrato del PJ → escena bajo demanda → automáticas.

## Fuentes
- DiceBear: <https://www.dicebear.com/introduction/>
- Comparativa de coherencia de personajes: <https://techstackups.com/comparisons/gemini-vs-openai-vs-flux-vs-runway-character-consistency-may-2026/>
- Precios por imagen: <https://aitokenprice.com/image-generation-pricing>
