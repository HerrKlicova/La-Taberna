# 02 · Panorama de sistemas de reglas

> Pregunta guía: ¿qué sistema puede ejecutar **código determinista** de forma fiable y dejar a la IA solo la narración, en una partida **en solitario** y en **español**?

## Criterios de encaje con un DJ de IA en solitario

1. **Resolución codificable**: ¿la tirada y su resultado se pueden calcular sin interpretación?
2. **Pocos números que seguir**: cuanto menos estado (PG, ranuras de conjuro, munición…), menos errores y menos tokens.
3. **Resultados con grados** (éxito / éxito con coste / fallo): dan al narrador material para historia, no solo "aciertas / fallas".
4. **Pensado para solo**: oráculos, generadores, ausencia de dependencia del grupo.
5. **Licencia**: ¿podemos usar las reglas en una app propia (incluso comercial en el futuro)?

## Fichas por sistema

### D&D 5e (SRD 5.2.1, reglas 2024)
- **Filosofía**: fantasía heroica, combate táctico, progresión por niveles 1-20.
- **Complejidad**: alta. Clases, conjuros, ranuras, acciones/bonus/reacciones, condiciones, descansos.
- **Resolución**: d20 + modificador contra una Clase de Dificultad (CD). Ventaja/desventaja (2d20). Resultado binario (acierto/fallo); el daño se tira aparte.
- **Encaje con IA solo**: medio. Muy conocido (el modelo "sabe" jugarlo, y por eso tiende a inventar reglas). El combate necesita mucho estado. Es lo que usan Artifice, Friends & Fables y Tavern (open source), lo que demuestra que se puede, pero con un motor de reglas grande.
- **Licencia**: SRD 5.2.1 bajo **Creative Commons CC BY 4.0** (uso comercial permitido con atribución).

### Pathfinder 2e
- **Filosofía**: fantasía táctica con mucha personalización.
- **Complejidad**: muy alta (sistema de tres acciones, grados de éxito por ±10, cientos de dotes).
- **Resolución**: d20 + mod contra CD, con **cuatro grados** (crítico, éxito, fallo, fallo crítico). Esto encaja bien con código.
- **Encaje con IA solo**: bajo para un MVP. Demasiado contenido que modelar.
- **Licencia**: Paizo publicó la línea Remaster bajo la licencia abierta ORC *(no verificado en esta investigación; comprobar si se usa)*.

### La llamada de Cthulhu 7e
- **Filosofía**: horror investigador; los personajes son frágiles; la cordura se pierde.
- **Complejidad**: media. Habilidades en porcentaje, cordura, pocas reglas de combate.
- **Resolución**: d100 bajo la habilidad, con éxito normal, difícil (½) y extremo (⅕). Fácil de codificar. "Forzar" una tirada permite repetir a cambio de una consecuencia peor.
- **Encaje con IA solo**: alto en lo mecánico y en lo narrativo (la investigación encaja con un LLM). Pero el género es muy concreto.
- **Licencia**: **no abierta**. Chaosium exige licencia comercial para juegos de ordenador. El sistema base (BRP) sí tiene un SRD con licencia abierta propia. → No usable directamente.

### Blades in the Dark / Forged in the Dark
- **Filosofía**: golpes de una banda criminal; ficción primero; consecuencias constantes.
- **Complejidad**: media. Acciones con puntuación 0-4, estrés, trauma, relojes, posición y efecto.
- **Resolución**: tira tantos d6 como tu puntuación y quédate con el más alto. **6 = éxito total, 4-5 = éxito con coste, 1-3 = fallo con complicación**, dos 6 = crítico. La **posición** (controlada / arriesgada / desesperada) fija la gravedad de la consecuencia y el **efecto** (limitado / estándar / grande) cuánto se consigue.
- **Encaje con IA solo**: alto. Muy poco estado, resultados con grados. Lo difícil (decidir posición, efecto y consecuencia) es justo lo que hace bien un LLM si el código le da el resultado ya cerrado.
- **Licencia**: SRD bajo **CC BY 3.0** (no se puede usar el nombre *Blades in the Dark* en el título del producto ni el escenario de Duskwall).

### Powered by the Apocalypse (PbtA)
- **Filosofía**: "juega para descubrir qué pasa". El DJ tiene una lista de principios y "movimientos".
- **Complejidad**: baja. Cuatro o cinco atributos de -1 a +3.
- **Resolución**: 2d6 + atributo. **10+ éxito, 7-9 éxito con coste o elección difícil, 6- el DJ hace un movimiento** (consecuencia).
- **Encaje con IA solo**: alto. Los movimientos del DJ son casi un prompt ya escrito. Pero cada juego PbtA tiene sus propios movimientos y no hay un SRD genérico único.
- **Licencia**: depende de cada juego. "Powered by the Apocalypse" es una política de uso libre del nombre, no una licencia de texto. Hay que escribir nuestros propios movimientos.

### Fate (Core / Condensed / Accelerated)
- **Filosofía**: narrativa, cualquier género. Todo se describe con **aspectos** (frases que son verdad en la ficción).
- **Complejidad**: baja-media en reglas, pero exige mucho juicio (invocar y forzar aspectos, puntos de destino).
- **Resolución**: 4dF (cuatro dados Fate: −, 0, +) + habilidad contra dificultad; cuatro resultados (fallo, empate, éxito, éxito con estilo).
- **Encaje con IA solo**: medio. Los dados son fáciles; los aspectos y la economía de puntos de destino dependen de interpretación, que es donde un LLM falla o hace trampas.
- **Licencia**: SRD bajo **CC BY 3.0** (u OGL, a elegir).

### Ironsworn / Starforged
- **Filosofía**: diseñado **para jugar solo**, co-op o con guía. Juras votos y los cumples.
- **Complejidad**: media-baja. Cinco atributos (1-3), salud, espíritu, suministros, impulso, votos con progreso.
- **Resolución**: d6 de acción + atributo (+ ajustes) contra **dos d10 de desafío**. Superas ambos = éxito fuerte, uno = éxito débil, ninguno = fallo. Dobles = giro de guion. Los **oráculos** (tablas aleatorias) sustituyen al DJ cuando hay dudas.
- **Encaje con IA solo**: **muy alto**. Ya está pensado para que no haya DJ humano; los oráculos dan a la IA ideas aleatorias que combaten la repetición; los relojes de progreso de los votos dan estructura a campañas largas.
- **Licencia**: el SRD, las tablas de oráculos y el texto de los movimientos de Ironsworn, Delve y Starforged están bajo **CC BY 4.0** (uso comercial con atribución). El libro completo, bajo CC BY-NC-SA 4.0. Sin arte ni marca.

### OSR (Old-School Essentials, Basic Fantasy, Cairn, Into the Odd…)
- **Filosofía**: exploración peligrosa, ingenio del jugador antes que tiradas, alta letalidad, reglas mínimas.
- **Complejidad**: baja (sobre todo Cairn / Into the Odd: tres atributos, salvación con d20 por debajo).
- **Resolución**: muy variable. En Cairn, tirada de salvación d20 ≤ atributo; el daño siempre impacta.
- **Encaje con IA solo**: alto en reglas; pero la filosofía ("no tires, describe lo que haces") exige que el DJ juzgue la ficción, y un LLM tiende a ser blando juzgando.
- **Licencia**: Cairn bajo CC BY-SA 4.0; OSE y Basic Fantasy bajo OGL *(no verificado en esta investigación)*.

### Otros relevantes
- **Mythic Game Master Emulator**: no es un sistema sino un "DJ de bolsillo" (preguntas sí/no con probabilidad, eventos aleatorios, tablas de significado). La idea de un **oráculo de sí/no con probabilidades** se puede copiar como mecánica propia (las mecánicas no tienen copyright, el texto sí).
- **Sistemas genéricos de 2d6 o d20 propios** (*"DnD-lite"* de Old Greg's Tavern): un sistema propio pequeño evita licencias y se adapta exactamente a lo que el motor sabe hacer.

## Tabla resumen

| Sistema | Complejidad | Resolución | Grados de resultado | Pensado para solo | Licencia de reglas | Encaje IA solo |
|---|---|---|---|---|---|---|
| D&D 5e (SRD 5.2.1) | Alta | d20 + mod vs CD | 2 | No | CC BY 4.0 | Medio |
| Pathfinder 2e | Muy alta | d20 + mod vs CD | 4 | No | ORC (sin verificar) | Bajo |
| Cthulhu 7e | Media | d100 ≤ habilidad | 4 | No | Cerrada | Alto (no usable) |
| Blades in the Dark | Media | Pool d6, el más alto | 3 + crítico | No | CC BY 3.0 | Alto |
| PbtA | Baja | 2d6 + atributo | 3 | No | Por juego | Alto |
| Fate | Media | 4dF + habilidad | 4 | No | CC BY 3.0 | Medio |
| Ironsworn | Media-baja | d6+atr vs 2d10 | 3 + giro | **Sí** | CC BY 4.0 | **Muy alto** |
| OSR (Cairn) | Baja | d20 ≤ atributo | 2 | No | CC BY-SA 4.0 | Alto |

## Conclusión parcial

Los mejores candidatos son los que tienen **resolución con tres grados y poco estado**: Ironsworn, PbtA y Blades. De ellos, **Ironsworn** es el único pensado para jugar sin DJ y su SRD + oráculos son reutilizables comercialmente. La recomendación final está en `00-conclusiones.md`.

## Fuentes

- SRD 5.2.1 (D&D Beyond): <https://dndbeyond.com/srd> · Anuncio CC: <https://www.dndbeyond.com/posts/1949-you-can-now-publish-your-own-creations-using-the>
- Licencias de Ironsworn (Tomkin Press): <https://tomkinpress.com/pages/licensing>
- Licencia del SRD de Blades in the Dark: <https://bladesinthedark.com/node/33>
- SRD de Blades in the Dark (texto): <https://raw.githubusercontent.com/amazingrando/blades-in-the-dark-srd-content/master/Blades-in-the-Dark-SRD.md>
- Licencias de Fate: <https://fate-srd.com/official-licensing-fate>
- Chaosium, uso por fans y licencias: <https://www.chaosium.com/fan-use-and-licensing/>
- Powered by the Apocalypse: <https://en.wikipedia.org/wiki/Powered_by_the_Apocalypse>
- Artifice, lista de juegos en solitario (Ironsworn, Mythic, Scarlet Heroes…): <https://artificerpg.com/blog/solo-rpg-games/>
