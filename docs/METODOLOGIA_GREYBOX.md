# Metodología del greybox (Fase 2)

Objetivo: un greybox que **reproduzca el encuadre y la escala de la imagen de referencia** antes de añadir
materiales.

Referencias (mismo encuadre, en `public/reference/`):

| Archivo | Contenido | Uso |
|---------|-----------|-----|
| `greybox.jpg` (1309 × 736) | Ciudad sin personajes, en gris | **Principal**: medir volúmenes y calles |
| `color.jpg` (1309 × 736) | Misma vista, de noche y a color | Paleta y luces (Fases 4 a 8) |
| `reference.jpg` (1599 × 899) | Imagen original con el robot y la criatura | Posición y tamaño de los personajes |

La metodología tiene 8 pasos. Combina el *camera-first composition* y la regla de las 3 masas con tres técnicas
de producción: **camera matching** (reconstruir la cámara a partir de la imagen), **proyección inversa**
(medir la planta en metros desde los píxeles) y **validación por superposición**.

```
1. Leer la referencia ──► 2. Sistema de medidas ──► 3. Camera match + escala
        ▲                                                  │
        │                                                  ▼
8. Iterar ◄── 7. Validar (overlay + checklist) ◄── 4. Zonas de profundidad
                                                       5. Gramática de masas
                                                       6. Proxies y espacio reservado
```

---

## Paso 1 · Leer la referencia

Inventario de lo que se ve y de **dónde** se ve, en píxeles de `greybox.jpg`
(origen arriba a la izquierda; x hacia la derecha, y hacia abajo).

| Dato | Lectura | Para qué sirve |
|------|---------|----------------|
| Horizonte | y ≈ 470 | Inclinación (pitch) de la cámara |
| Punto de fuga de la avenida | (1195, 468) | Giro (yaw) de la cámara |
| Podio de esquina | esquinas en (600, 640), (760, 645) y (840, 605); techo en y ≈ 476 | Posición y altura del podio |
| Torre sobre el podio | x 600–745, techo en y ≈ 135, corona en y ≈ 105 | Altura de la torre |
| Primer plano izquierdo | torres en x 0–170, 170–335 y 330–540; edificio bajo en x 165–420 con techo en y ≈ 515 | Edificios hero cercanos |
| Avenida | vallas, isla con parada, paso de cebra, bordillos | Sección transversal |

**Lectura de la avenida** (la corrección principal): detrás del robot **no hay edificios**. Es una avenida
de **8 carriles** que llega hasta el fondo, organizada en **4 plataformas de 2 carriles** separadas por
medianas. La primera plataforma lleva las vías del tranvía.

## Paso 2 · Sistema de medidas (1 unidad = 1 metro)

Las dimensiones salen de medidas reales de una ciudad densa del sudeste asiático y están en
`src/config/measurements.js`.

| Elemento | Medida |
|----------|--------|
| Piso residencial / oficinas / comercial | 3.0 / 3.8 / 4.5 m |
| Podio | 3–6 pisos comerciales; ocupa todo el lote |
| Torre | 55–80 % del podio; coronación del 30–55 % de la torre |
| Carril | 3.5 m |
| Vía de tranvía | trocha de 1.435 m; 3.8 m entre ejes de vía |
| Calle secundaria | 9 m de calzada + aceras de 2.5 m |
| Bordillo / mediana / valla | 0.15 / 0.25 / 1.1 m |
| Persona / coche / autobús de dos pisos | 1.75 m / 4.5 m / 12 × 2.5 × 4.4 m |

## Paso 3 · Camera match y escala

**a) Orientación (no depende de la escala).**
- FOV vertical de 45°. La focal en píxeles es `f = (736 / 2) / tan(22.5°) ≈ 888 px`.
- Pitch: el horizonte está 102 px por debajo del centro, así que la cámara mira hacia arriba `atan(102 / 888) ≈ 6.55°`.
- Yaw: el punto de fuga está 540 px a la derecha del centro, así que la cámara está girada `atan(540 / 888) ≈ 31.3°` a la izquierda del eje de la avenida.

**b) Proyección inversa** (`tools/camera-match.mjs`). Se lanza un rayo desde un píxel y se intersecta
con el suelo (`THREE.Raycaster` + `Ray.intersectPlane`). Así se obtiene la posición en metros de
bordillos, vallas y esquinas. **Comprobación**: los bordes de la avenida proyectados quedan paralelos al eje Z
a lo largo de cientos de metros, lo que confirma la orientación.

**c) Escala por triangulación de módulos conocidos.** Una sola imagen no dice si la escena es grande y está
lejos o pequeña y está cerca. Todas las distancias son proporcionales a la altura de la cámara. Por eso se
prueban varias alturas y se comparan los módulos de tamaño conocido:

| Altura de cámara | Piso del podio (5 pisos) | Piso de la torre (28 franjas) | Fachada → bordillo derecho |
|------------------|--------------------------|-------------------------------|----------------------------|
| 31 m | 6.0 m | 2.4 m | 73 m (demasiado ancha para 8 carriles) |
| 25 m | 4.8 m | 2.0 m | 59 m |
| **22 m** | **4.25 m ✓** | 1.7 m | **52 m ✓ (8 carriles + 3 medianas + aceras)** |
| 19 m | 3.7 m | 1.5 m | 45 m |

**Decisión: 22 m.** Cumple la avenida de 8 carriles y la tipología del podio.
La torre está estilizada en la ilustración: tiene más franjas que pisos reales posibles a esa altura.

**Los personajes no siguen la escala de la imagen.** A 22 m el robot dibujado mediría ~56 m. Se decidió
conservar su altura canónica de **79 m**, así que en la escena se ve 1.4 veces más grande que en la ilustración
y es más imponente frente a la ciudad. La criatura conserva la proporción (62 m) y se alejó de la cámara
en el mismo factor (62 / 44) para que ocupe en pantalla lo mismo que en la referencia.

**d) Sección transversal medida** (x relativa al centro de la calzada):

```
fachada -31.8 │ acera 11.5 │ -20.3 ┃ tranvía 9.5 ┃ valla 1.5 ┃ 2 carriles ┃ mediana 1.5 ┃ 2 carriles ┃ isla 4 + parada ┃ 2 carriles ┃ bahía 3.1 ┃ 20.3 │ acera 5 │ fachada 25.3
```

Las vallas, la isla y el bordillo derecho medidos caen a menos de 1 m de esta sección.

**Resultado** (`config.camera.presets.hero`): cámara en (17.2, 22, 85) mirando a (−60.2, 39.1, −42.3), FOV 45°.

> **Error encontrado durante el camera match**: `OrbitControls.maxPolarAngle` estaba en 89°, para no pasar
> bajo el suelo. Pero una cámara que mira **hacia arriba** tiene un ángulo polar mayor de 90°, y los controles
> la "corregían" en silencio. El overlay lo delató: el horizonte del render no coincidía con el de la imagen.

## Paso 4 · Composición en 3 zonas de profundidad

| Zona | Contenido | Cómo se construye |
|------|-----------|-------------------|
| **Hero** | Podio y torre de esquina, las 3 torres del primer plano, el edificio bajo, la torre tras la de balcones, la torre con aguja del fondo | **A mano** en `src/config/cityPlan.js`, con rectángulos despejados de los píxeles |
| **Media** | Manzanas a ambos lados de la avenida hasta ~1.1 km | **Procedural**, con alturas calibradas con el overlay |
| **Horizonte** | Torres de 150–320 m entre 1.1 y 1.9 km | **Procedural** dentro del cono de visión de la cámara hero |

**Regla de las esquinas.** En una caja a la izquierda de la cámara, el borde izquierdo en pantalla es la
esquina (x0, z1), la arista visible es (x1, z1) y el borde derecho es (x1, z0). Con los píxeles de esos bordes
se despeja cada lado del rectángulo con una búsqueda binaria.

**Camera-first**: con `THREE.Frustum` se descarta lo que la cámara hero no ve.

## Paso 5 · Gramática de masas (regla de las 3 masas)

| Arquetipo | Primaria | Secundaria | Terciaria | Cuándo |
|-----------|----------|------------|-----------|--------|
| `podiumTower` | Podio | Torre (alineada a la avenida) | Coronación | > 60 m |
| `slab` | Bloque | — | Coronación | 25–60 m |
| `lowrise` | Bloque comercial | — | Caseta | < 25 m |
| `skyline` | Torre esbelta | Retranqueo | Aguja | Horizonte |

El modo **"Masas"** de la GUI pinta cada tipo de masa de un tono distinto.

## Paso 6 · Proxies y espacio reservado

El robot (79 m) avanza por la avenida y la criatura (62 m) ocupa el primer plano izquierdo. Cada uno
reserva un círculo (`clearance`) donde no se generan edificios. En la Fase 12 se reemplazan por los `.glb`.

## Paso 7 · Validar

1. **Overlay**: `?ref=0.5&refimg=greybox` (o `color` / `original`). Con `?proxies=0` se ocultan los personajes.
2. **Guías**: tercios, horizonte (cian) y punto de fuga (rojo).
3. **Numérico**: `node tools/camera-match.mjs` (píxel → metros) y `node tools/project.mjs` (metros → píxel).
4. **Vistas de control**: `aerea`, `planta`, `peaton` y `avenida` (a ras de calle, con los 8 carriles).
5. **Presupuesto**: draw calls y triángulos en la GUI.

Checklist:
- [x] El horizonte y el punto de fuga coinciden
- [x] El podio y la torre de esquina coinciden con su silueta
- [x] Las 3 torres del primer plano y el edificio bajo ocupan sus franjas de píxeles
- [x] La parada del tranvía, el paso de cebra y las vías caen sobre los de la imagen
- [x] Detrás del robot solo hay avenida
- [x] La criatura ocupa en pantalla lo mismo que en la imagen original
- [~] El robot está en su sitio, pero 1.4 veces más grande (decisión: altura canónica de 79 m)
- [ ] Las alturas de la zona media están ajustadas edificio a edificio (pendiente: hoy son procedurales)

## Paso 8 · Iterar

Se ajusta en la GUI o con las herramientas, se copian los valores a `cityPlan.js` y se repite el paso 7.
