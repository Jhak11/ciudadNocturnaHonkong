# Fase 8 · Post-procesado: bloom

## 1. La cadena
`src/postprocessing/PostProcessing.js`, creado por `Renderer`:

```
RenderPass       escena → textura HalfFloat (HDR lineal, MSAA ×4)
UnrealBloomPass  lo que supera el umbral → desenfoque a 5 escalas → se suma a la imagen
OutputPass       exposición + tone mapping ACES + sRGB
```

`Renderer.render()` decide: con `look.bloom` usa el composer; con `bloom: null` (greybox) dibuja
directo al canvas, así que el greybox sigue idéntico píxel a píxel a la Fase 4.

## 2. Por qué el tone mapping va al final
Three.js no aplica tone mapping al renderizar a un render target, y `OutputPass` lo aplica una sola
vez al final. Así el bloom trabaja con la luz real: un neón (valor 3–4) y una fachada clara (valor
~0.5) son distintos. Si el bloom viniera después del tone mapping, todo estaría en [0, 1] y el
umbral no podría separarlos.

**Pregunta de la fase.** El bloom necesita valores mayores que 1.0 porque el umbral separa *fuentes
de luz* de *superficies iluminadas*. En una imagen ya recortada a [0, 1], un papel blanco y una
bombilla valen lo mismo (1.0) y brillarían igual. En HDR la bombilla vale 4, el papel 0.8, y un
umbral de 2 deja resplandecer solo la bombilla. Por eso los letreros (`NeonMaterial`) y las cabezas
de farola usan colores × intensidad > 1.

## 3. Ajuste
Primero se comprobó que la cadena con intensidad 0 reproduce la imagen anterior. Después se
eligieron los valores mirando varias vistas (hero, peatón, avenida), sin perseguir las cifras
por región:

| Umbral | Resultado |
|---|---|
| 1 | todo brilla: los reflejos especulares del suelo mojado aclaran la calzada ×3 |
| 4 | solo las farolas; los letreros casi sin halo |
| **2** | neón y farolas con halo; fachadas y ventanas sin bloom (elegido) |

Valores finales: `strength 0.45, radius 0.45, threshold 2` (`config.looks.noche.bloom`), ajustables
en la GUI (`#debug` → Post-procesado). Las cajas de luz se bajaron a intensidad ~1.2: por encima,
ACES las desatura a blanco y pierden su color.

## 4. Coste
- El bloom añade pasadas de pantalla completa a resoluciones decrecientes: su coste depende de la
  resolución, no de la escena ni de la vista.
- 48 draw calls por frame en total (escena + passes), 62 000 triángulos.
- SwiftShader (CPU): ~39 ms/frame. Ojo: en este entorno la medida varía mucho entre ejecuciones.
