# Metodología del mar realista

Continúa [METODOLOGIA_GREYBOX_MAR.md](METODOLOGIA_GREYBOX_MAR.md): la forma de la costa ya estaba
decidida y aquí solo cambia el agua. Se construye **de lo grande a lo pequeño**: cada capa se apoya en
la anterior y se puede apagar en la GUI para ver qué aporta.

| Paso | Pregunta | Solución | Archivo |
|---|---|---|---|
| 1. Observar | ¿Qué hace que parezca agua de noche? | Casi todo es reflejo; el color propio apenas se ve | — |
| 2. Forma | ¿Cómo se mueve? | 6 olas de Gerstner, de 74 a 6,7 m, en grupos irregulares | `shaders/ocean/waves.glsl` |
| 3. Costa | ¿Dónde se calma? | Mapa de distancia a la orilla y de exposición al mar abierto | `sea/CoastMap.js` |
| 4. Detalle | ¿Y lo menor de 6 m? | Rizado precalculado (56 senos) en una textura sin costura | `sea/WaveSpectrum.js` |
| 5. Reflejo | ¿Qué se ve en el agua? | Reflexión plana de la escena, deformada por las olas | `sea/Ocean.js` |
| 6. Fresnel | ¿Cuánto refleja? | Poco mirando hacia abajo, mucho en rasante, menos si está rizada | `shaders/ocean/fragment.glsl` |
| 7. Acabado | ¿Qué lo une a la escena? | Espuma, gotas de lluvia y la misma niebla | `shaders/ocean/fragment.glsl` |

## Decisiones

- **Geometría y normal usan las mismas olas.** El vertex shader desplaza y el fragment shader calcula la
  pendiente con la misma función, así que la luz coincide con la forma.
- **Lo que no cabe en un píxel se convierte en rugosidad.** Una ola lejana más pequeña que un píxel
  produciría centelleo. Se quita de la normal y se suma a la varianza, que ensancha el reflejo.
- **Columnas de luz.** Una ola inclinada desvía el reflejo mucho en vertical y poco en horizontal; por eso
  cada luz se estira hacia la cámara. Se toman 9 muestras en vertical, con un ancho según la rugosidad.
- **Refuerzo de luces (`lights`).** No es físico: las ventanas de la escena brillan poco comparadas con
  las reales y su reflejo se perdería.
- **El agua conoce la costa.** `CoastMap` sale de los mismos datos que los muros: si se mueve la costa,
  la espuma y la zona de calma la siguen.

## Coste

El reflejo vuelve a dibujar la parte visible de la escena, y es lo más caro. Se limita así:

- sin mar en el encuadre no se calcula ni el agua ni el reflejo;
- se captura a la mitad de resolución (`reflectionScale`);
- `reflectionHide` deja fuera lluvia, barandillas y mobiliario pequeño;
- la malla es polar y sigue a la cámara: densa cerca y barata en el horizonte (~23 000 triángulos).

Para equipos modestos, bajar `reflectionScale` o usar `?sea=0`.

## Limitaciones

- Es un único plano de reflexión, a la altura media del agua: las olas lo deforman, pero no se reflejan
  entre sí.
- Los barcos y el buque están quietos.
- El agua no es transparente; con esta luz no se vería el fondo.

## Comprobar

`node tools/coast-report.mjs` y las vistas `mar`, `malecon`, `puerto`, `refugio`, `paseo`, `mercado` y
`contraplano`.
