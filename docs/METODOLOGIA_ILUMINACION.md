# Metodología de iluminación (Fase 4)

Objetivo: que la ciudad "parezca de noche" **como en la referencia a color** (`public/reference/color.jpg`).
No basta con que lo parezca a ojo: los valores se comparan con la referencia región por región.

La metodología combina cuatro prácticas de la iluminación en producción:
- **Guion de luz** (*light script*): antes de colocar luces, se decide qué fuente explica cada zona de la imagen.
- **Flujo lineal** (*linear workflow*): la luz se calcula en espacio lineal y la imagen se comprime al final con un tone mapping.
- **Iluminación por capas**: una capa cada vez, validando cada una antes de añadir la siguiente.
- **Valores antes que color** (*value study*): primero se ajusta la luminancia y después el tono. Si los valores fallan, ningún color lo arregla.

```
1. Leer la referencia ─► 2. Guion de luz ─► 3. Flujo lineal y exposición
                                                    │
         ┌──────────────────────────────────────────┘
         ▼
4. Capas: cielo + niebla → ambiente → clave + sombras → farolas
         │
         ▼
5. Albedos ─► 6. Validar (regiones + overlay + vistas de control) ─► 7. Iterar
```

---

## Paso 1 · Leer la referencia (medir, no adivinar)

Se mide la **luminancia relativa en espacio lineal** de varias regiones de `color.jpg`:
`L = 0.2126 R + 0.7152 G + 0.0722 B`, con R, G y B ya linealizados.
Se usa la **mediana** de cada región para que las ventanas encendidas no la sesguen. Las herramientas
(`tools/compare-regions.py`) están en el paso 6.

| Región | Color medio | L (mediana) | Qué dice |
|--------|-------------|-------------|----------|
| Cielo alto | `#181b28` | 0.011 | Cénit casi negro, azul |
| Cielo medio | `#2c2e3f` | 0.030 | Azul violáceo |
| Cielo junto al horizonte | `#534d54` | 0.073 | **Más claro y cálido**: contaminación lumínica |
| Torres del primer plano | `#444549` – `#49494c` | 0.04 – 0.075 | Grises neutros, iluminación pareja |
| Podio y edificio bajo | `#6f6756` – `#6e6559` | 0.09 – 0.12 | **Lo más claro**: cálido, iluminado desde la calle |
| Zona media | `#36383f` | 0.034 | Oscura, más que el horizonte |
| Calzada lejana | `#7d6d58` | 0.132 | Resplandor cálido al fondo de la avenida |

**Conclusiones:**
1. Es una noche de ciudad, no de campo: el cielo nunca llega a negro junto al horizonte.
2. La **perspectiva aérea está invertida**: lo lejano se aclara, porque la neblina dispersa la luz de la ciudad. La niebla tiene que ser clara, del color del horizonte, no negra.
3. La luz principal viene **de abajo y es cálida** (farolas, comercios). Arriba solo llega un ambiente frío y débil.

## Paso 2 · Guion de luz

| Zona de la imagen | Fuente que la explica | Implementación | Fase |
|-------------------|-----------------------|----------------|------|
| Cielo (gradiente) | Contaminación lumínica | `Sky`: cúpula con colores por vértice | 4 (nubes en la 10) |
| Neblina, lo lejano se aclara | Dispersión atmosférica | `FogExp2` del color del horizonte | 4 |
| Caras de los edificios en sombra | Cielo y rebote de la calle | `HemisphereLight`: cielo frío, suelo cálido | 4 |
| Separación de caras y volumen | Resplandor del cielo | `DirectionalLight` fría y débil, con sombras | 4 |
| Podios y calzada cálidos | Farolas | `StreetProps` (emisivas) + 8 `PointLight` reales | 4 |
| Fachadas con puntos de luz | Ventanas | Shader de ventanas | 5 |
| Brillo de la calzada lejana | Reflejos en el asfalto mojado | `WetAsphaltMaterial` | 6 |
| Rojos, verdes y cianes | Letreros de neón | `NeonSign` | 7 |
| Halos de las luces | Dispersión en la lente | Bloom | 8 |

El guion dice también **qué no se resuelve en esta fase**, para no forzarlo con las luces equivocadas.

## Paso 3 · Flujo lineal y exposición

```
hex sRGB ──THREE.Color──► lineal ──shaders: suma de luces (HDR, puede superar 1)──► × exposición
         ──ACES Filmic──► [0, 1] ──outputColorSpace sRGB──► monitor
```

- **Por qué en lineal**: la luz se suma. Dos farolas dan el doble de luz en lineal, no en sRGB.
- **Tone mapping ACES**: es una curva de cine que comprime los brillos sin quemarlos. Tiene una parte baja (*toe*)
  que **oscurece mucho las sombras**. En la primera iteración todo salía de 5 a 10 veces más oscuro que la
  referencia, y por eso la exposición es 2.4.
- La **exposición** se fija una vez, como el diafragma de una cámara. Después se ajusta cada capa por separado.

## Paso 4 · Capas (una cada vez)

| Capa | Parámetros finales (`config.looks.noche`) | Validación |
|------|-------------------------------------------|------------|
| 1 · Cielo y niebla | Cénit `#05060a`, franja media `#232533` en la elevación 0.30, horizonte `#5c555c`; niebla `#4c4752`, densidad 0.0012 | Regiones del cielo |
| 2 · Ambiente | Hemisférica: cielo `#6f7685`, suelo `#615544`, 0.7 | Caras en sombra (torres) |
| 3 · Clave | Direccional `#b8c2e8`, 0.6; sombras en 320 m alrededor del área hero, mapa de 2048 px (16 cm por texel), filtrado PCF (`PCFShadowMap`; en r188 `PCFSoftShadowMap` ya no existe) | Volumen y contacto con el suelo |
| 4 · Farolas | Una cada 32 m en las dos aceras y en la mediana con valla; 8 luces reales `#ffd2a6`, 260 cd, alcance 55 m | Podio, edificio bajo, calzada cercana |

**Elevación del gradiente del cielo.** Las paradas se calculan a partir de los píxeles de la referencia.
Un píxel a la altura `y` está a `pitch + atan((368 − y) / 888)` grados sobre el horizonte.
- El cielo alto (y ≈ 40) está a unos 27° (elevación 0.45).
- El cielo medio (y ≈ 190) está a unos 18° (elevación 0.31).

**Niebla exponencial**: el factor de niebla es `1 − e^(−(densidad · d)²)`. Con 0.0012 da un 27 % a 470 m
(la torre del fondo) y un 96 % a 1500 m (el horizonte).

**Farolas: pocas reales, muchas falsas.** Cada `PointLight` se evalúa en el fragment shader de **todos** los
materiales, en **cada píxel**: 50 luces reales multiplicarían el coste del frame. Por eso solo 8 son reales y
las demás son cabezas emisivas (`MeshBasicMaterial` con color mayor que 1, listas para el bloom de la Fase 8).
- **Las luces siguen a la cámara**: se colocan en las 8 farolas más cercanas a un punto del suelo 95 m delante de ella.
- **Moverlas no cuesta nada; cambiar su número sí**: el número de luces forma parte del código del shader y obliga a recompilar.

## Paso 5 · Albedos (el color propio, sin luz)

- **Edificios hero**: un `facade` por edificio en `cityPlan.js`, ajustado con las mediciones.
- **Zona media y horizonte**: una paleta (`config.facades`) de hormigón claro residencial y vidrio oscuro de oficinas.
  Cada edificio elige su tono con un **hash de su nombre**, así que el color es estable aunque cambie la semilla.
  La probabilidad de oficinas crece con la distancia (0.45 en la zona media, 0.75 en el horizonte): el fondo de la referencia es más oscuro.
- **Instanciado**: el albedo es el color por instancia de la Fase 3, sin materiales nuevos ni draw calls extra.

## Paso 6 · Validar

1. **Numérico**: hay que hacer una captura de la vista hero con el mismo aspecto que la referencia (1309 × 736, `?preset=hero&proxies=0`) y ejecutar
   `python tools/compare-regions.py captura.png`. El script compara la mediana de luminancia de 14 regiones (requiere Pillow).
2. **Overlay**: `?ref=0.5&refimg=color`.
3. **Vistas de control**: `avenida`, `peaton` y `aerea`. Con ellas se descubrió que las luces reales fijas dejaban
   oscura cualquier vista que no fuera la hero, y por eso ahora siguen a la cámara.
4. **Comparación con el greybox**: `?look=greybox` conserva el aspecto de la Fase 2, para el camera match.

Evolución de las iteraciones (regiones dentro del ±33 % de la referencia):

| Iteración | Cambio | Dentro |
|-----------|--------|--------|
| 1 | Primera versión del guion de luz | 0/13 (todo de 5 a 10 veces más oscuro: el *toe* de ACES) |
| 2 | Exposición 2.4, ambiente desaturado | 3/13 |
| 3 | Cielo y niebla por separado, menos ambiente | 5/13 |
| 5 | Paradas del cielo calculadas por elevación | 7/13 |
| 8 | Región mal etiquetada corregida (era la torre cercana, no la blanca) | 9/14 |
| final | Luces que siguen a la cámara | **10/14** |

Resultado final:

| Región | Ref. L | Render L | Ratio | Motivo si está fuera |
|--------|-------:|---------:|------:|----------------------|
| Cielo alto / medio | 0.011 / 0.030 | 0.015 / 0.034 | 1.31 / 1.15 | |
| Cielo junto al horizonte | 0.073 | 0.050 | 0.69 | En la referencia hay torres iluminadas por sus ventanas (Fase 5) |
| Torres del primer plano (4) | 0.043 – 0.075 | 0.037 – 0.081 | 0.81 – 1.15 | |
| Podio / edificio bajo | 0.091 / 0.118 | 0.073 / 0.105 | 0.81 / 0.90 | |
| Zona media | 0.034 | 0.042 | 1.24 | |
| Torre del fondo | 0.026 | 0.014 | 0.53 | Vidrio iluminado por sus ventanas (Fase 5) |
| Horizonte lejano | 0.062 | 0.130 | 2.09 | **No comparable**: en esos píxeles el render tiene un edificio de la zona media que en la referencia no está. Se corregirá si se ajusta esa zona edificio a edificio |
| Calzada cercana | 0.061 | 0.076 | 1.24 | |
| Calzada lejana | 0.132 | 0.034 | 0.26 | Reflejos de cientos de luces en el asfalto mojado (Fases 6 y 8) |

> **Lección**: una región que no responde a su parámetro es una señal de que la medición está mal,
> no de que haya que forzar el parámetro. La "torre blanca" no reaccionaba a su albedo porque
> esos píxeles eran de la torre cercana.

## Paso 7 · Presupuesto

Medido con el benchmark de la Fase 3 en SwiftShader, una GPU emulada por software:

| Look | Draw calls | Triángulos | ms/frame |
|------|-----------:|-----------:|---------:|
| greybox | 34 | 18 814 | ~3 |
| noche | 40 | 47 834 | ~33 |

Las draw calls apenas cambian: se añaden el cielo y las farolas instanciadas. Los triángulos incluyen el **pase de sombras**,
que vuelve a dibujar la escena desde la luz. El tiempo crece porque el coste pasó a los **píxeles**: 8 luces
puntuales y varias muestras de sombra en cada fragmento. Es el caso contrario a la Fase 3: ahora la escena está limitada por la GPU.
En una GPU real el tiempo es mucho menor. Para medirlo en tu equipo, usa el botón **Render → Medir 200 frames**.
