# 06 · Imágenes por escena (solo análisis)

> No se implementa en el MVP. Precios de listas públicas de noviembre-diciembre de 2026; cambian a menudo y hay que reverificarlos antes de la Fase 3.

## Opciones

| Modelo / proveedor | Precio aprox. por imagen (~1 MP) | Imágenes de referencia | Notas |
|---|---|---|---|
| **FLUX.2 / FLUX 3.x** (Black Forest Labs) | 0,015-0,05 $ (0,03-0,07 $/MP según nivel) | Hasta 8 por API, sin coste extra en FLUX 3.1 | Primero en la comparativa de coherencia de personajes de techstackups (mayo 2026). Rápido. |
| **Gemini Flash Image** ("Nano Banana", Google) | 0,034-0,067 $; Pro 0,134 $ | Hasta 14 | Segundo en coherencia; muy bueno editando ("la misma escena, ahora de noche"). |
| **GPT Image 2.x** (OpenAI) | 0,006 $ (baja) a 0,21 $ (alta) | Hasta 16 (endpoint de edición) | Calidad alta pero lento (~2 min por imagen en la prueba) y copia demasiado la pose de la referencia. |
| **Imagen 4** (Google Vertex) | 0,02-0,06 $ | — | Solo texto a imagen. |
| **Runway Gen-4 Image** | 0,05-0,08 $ | 3 | Último en coherencia en la prueba. |
| **Ideogram, Qwen-Image, Grok, MiniMax** | 0,0035-0,10 $ | Varía | Alternativas baratas; Ideogram destaca con texto dentro de la imagen. |
| **Autoalojado (Stable Diffusion/FLUX open weights + LoRA)** | Coste de GPU en la nube | LoRA entrenada por personaje | Máxima coherencia, pero necesita GPU alquilada: va contra la idea de "sencillo y barato". |

Claude no genera imágenes; sí puede **escribir el prompt de la imagen** a partir de la escena (coste insignificante con Haiku).

## Coste estimado

- Una imagen por **escena** (no por turno): una sesión de 2 h tiene 4-8 escenas → **0,10-0,40 $ por sesión** con modelos de 0,02-0,05 $. Es decir, **más caro que todo el texto con Haiku** y comparable al texto con Sonnet.
- Una imagen por turno multiplicaría por 10: no tiene sentido.
- Retrato del personaje: una vez al crearlo (+ regeneraciones).
- Recomendación de presupuesto: imágenes **a petición** (botón "ilustrar escena") o automáticas solo al cambiar de lugar, con límite mensual configurable.

## Coherencia visual de los personajes

Técnicas, de menor a mayor esfuerzo:

1. **Ficha visual fija** en texto (edad, complexión, pelo, ropa, rasgos distintivos, paleta) que se pega idéntica en cada prompt. Barata pero insuficiente por sí sola.
2. **Estilo fijo de campaña** (p. ej., "ilustración a tinta y acuarela, paleta apagada") para que todo parezca del mismo libro. Esto disimula mucho las variaciones.
3. **Imagen de referencia**: generar un retrato canónico del PJ (y de PNJ importantes) y pasarlo como referencia en cada escena. Lo soportan FLUX, Gemini y GPT Image. Es el método recomendado.
4. **Edición en vez de generación**: para cambios pequeños ("misma taberna, ahora en llamas") editar la imagen anterior.
5. **LoRA por personaje** (modelos abiertos autoalojados): la mejor coherencia, pero requiere entrenamiento y GPU.

Limitaciones conocidas: ningún modelo mantiene bien poses concretas ni secuencias de animación; con varias referencias a la vez la calidad baja; las escenas con varios personajes son las más difíciles.

## Arquitectura propuesta (para la Fase 3)

- Interfaz `GeneradorImagen` con un adaptador por proveedor (cambiar de proveedor sin tocar el juego).
- Tras narrar, Haiku crea un **prompt visual** (lugar + personajes presentes + momento) a partir del estado estructurado, no del texto en bruto.
- Generación **asíncrona**: la narración no espera a la imagen.
- Guardar las imágenes en almacenamiento de objetos en la nube (p. ej., Cloudflare R2 o S3) y su URL en la escena.
- Coste por imagen registrado junto al coste de tokens.
- Filtro de contenido del proveedor: tenerlo en cuenta (AI Dungeon recibe quejas por bloqueos de escenas inocentes).

## Fuentes

- Comparativa de coherencia de personajes (techstackups, mayo 2026): <https://techstackups.com/comparisons/gemini-vs-openai-vs-flux-vs-runway-character-consistency-may-2026/>
- Precios por imagen (aitokenprice, nov 2026): <https://aitokenprice.com/image-generation-pricing>
- Quejas de filtros de imagen en AI Dungeon: <https://www.roborhythms.com/ai-dungeon-review/>
