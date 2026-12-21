# Metodología del greybox (Fase 2)

Objetivo: un greybox que **reproduzca el encuadre y la escala de la imagen de referencia**
(`public/reference/reference.jpg`, 1599 × 899 px) antes de añadir cualquier material.

La metodología tiene 8 pasos. Combina el *camera-first composition* y la regla de las 3 masas
(recomendados) con dos técnicas de producción de cine y videojuegos: **camera matching**
(reconstruir la cámara a partir de la foto) y **validación por superposición**
(ver la referencia semitransparente encima del render).

```
1. Leer la referencia ──► 2. Sistema de medidas ──► 3. Camera match
        ▲                                                  │
        │                                                  ▼
8. Iterar ◄── 7. Validar (overlay + checklist) ◄── 4. Zonas de profundidad
                                                       5. Gramática de masas
                                                       6. Proxies y espacio reservado
```

---

## Paso 1 · Leer la referencia

Antes de modelar, se hace un inventario de lo que se ve y de **dónde** se ve, en píxeles de la imagen.
Coordenadas: origen arriba a la izquierda; x hacia la derecha, y hacia abajo.

| Dato | Lectura en la imagen | Para qué sirve |
|------|----------------------|----------------|
| Línea de horizonte | y ≈ 550 | Altura e inclinación (pitch) de la cámara |
| Punto de fuga de la avenida | (1465, 545) | Hacia dónde gira la cámara (yaw) |
| Robot: cabeza / pies | y ≈ 210 / y ≈ 765, x ≈ 1190 | Escala y distancia (altura conocida: ~79 m) |
| Borde izquierdo de la avenida | x ≈ 1250 en y = 899 · x ≈ 1330 en y = 765 | Posición lateral de la avenida |
| Edificio de esquina (podio) | x 740–1010, y 580–770 | Podio de unos 7 pisos |
| Torre sobre el podio | x 740–910, techo en y ≈ 140 | Torre de unos 90 m sobre el mismo lote |
| Cabeza de la criatura | ojo en (600, 355), ancho ≈ 270 px | Muy cerca de la cámara, a la izquierda |
| Torre oscura a la izquierda | x 380–660, sale del cuadro por arriba | Edificio hero muy cercano |
| Edificios a la derecha | x > 1300 | Fachada izquierda de la avenida, lejos |

**Zonas de profundidad** que se identifican:
- **Hero** (primer plano y centro): criatura, robot, edificio de esquina con torre, torre oscura de la izquierda.
- **Media**: las fachadas que flanquean la avenida hasta el fondo.
- **Horizonte**: siluetas altas y difusas detrás de todo.

## Paso 2 · Sistema de medidas (1 unidad = 1 metro)

Todas las dimensiones salen de **medidas reales** de una ciudad densa del sudeste asiático
(Hong Kong, Kowloon) y están en `src/config/measurements.js`. Ningún tamaño es arbitrario.

| Elemento | Medida | Fuente o criterio |
|----------|--------|-------------------|
| Piso residencial | 3.0 m | Torres residenciales típicas de Hong Kong |
| Piso de oficinas | 3.8 m | Edificios comerciales y de oficinas |
| Piso comercial (podio) | 4.5 m | Planta baja y podios con tiendas |
| Podio | 3–6 pisos (13–27 m) | Base comercial que ocupa todo el lote |
| Torre | 20–45 pisos (60–170 m) | Ocupa el 55–80 % del podio |
| Coronación | 1–2 pisos (4–8 m) | Cuarto de máquinas o tanques; ocupa el 30–55 % de la torre |
| Avenida principal | 30 m entre fachadas (calzada 20 + aceras 5 + 5) | Del tipo de Nathan Road |
| Calle secundaria | 14 m (calzada 9 + aceras 2.5 + 2.5) | Calles transversales de Kowloon |
| Manzana | 60–80 m × 70 m | Trama urbana densa |
| Bordillo | 0.15 m | Estándar urbano |
| Persona / coche / autobús de dos pisos | 1.75 m / 4.5 m / 12 × 2.5 × 4.4 m | Referencias de escala |
| Robot | ~79 m | Altura de referencia del personaje |
| Criatura | ~62 m encorvada (~90 m erguida) | Su cabeza se ve un poco por encima de la cámara |

## Paso 3 · Camera match (reconstruir la cámara)

Se reconstruye la cámara de la imagen **con geometría**, sin adivinar.

**a) Campo de visión.** Se elige un FOV vertical de 45° (un lente de unos 29 mm en formato 35 mm).
La distancia focal en píxeles es `f = (alto / 2) / tan(fov / 2) = 449.5 / tan(22.5°) ≈ 1085 px`.

**b) Altura de la cámara (regla del horizonte).** El horizonte siempre está a la altura del ojo.
Si un objeto de altura `H` apoyado en el suelo tiene la cabeza en `y_cabeza` y los pies en `y_pies`:

```
altura_cámara = H · (y_pies − y_horizonte) / (y_pies − y_cabeza)
              = 79 · (765 − 550) / (765 − 210) ≈ 31 m
```

**c) Distancia al robot.** `d = H · f / altura_en_px = 79 · 1085 / 555 ≈ 155 m`.

**d) Inclinación (pitch).** El horizonte está 100 px por debajo del centro (550 − 449.5),
así que la cámara mira hacia arriba: `atan(100 / 1085) ≈ 5.3°`.

**e) Giro (yaw).** El punto de fuga de la avenida está 665 px a la derecha del centro:
`atan(665 / 1085) ≈ 31.5°`. Es decir, la cámara está girada unos 32° **a la izquierda** del eje de la avenida.

**f) Posición lateral.** Si se proyectan los dos puntos del borde izquierdo de la avenida al suelo,
ambos caen en la misma línea x = cámara − 17.6 m. Esto confirma que el borde es paralelo al eje Z,
es decir, que los números son coherentes. Si la fachada izquierda de la avenida está en x = −15,
la cámara queda en **x ≈ +3.6 m, sobre la avenida, a 31 m de altura**.

**g) Posición del robot.** Proyectando sus pies (x = 1190, d = 155 m), queda unos 35 m a la izquierda
de la cámara: **(−32, 0, 0)**, en la calle transversal que cruza la avenida.

Resultado (en `config.camera.presets.hero`):

| Parámetro | Valor |
|-----------|-------|
| Posición | (3.6, 31, 162) |
| Mira hacia | (−75.6, 44.9, 35.4) |
| FOV vertical | 45° |

## Paso 4 · Composición en 3 zonas de profundidad

| Zona | Contenido | Cómo se construye |
|------|-----------|-------------------|
| **Hero** | Edificio de esquina (podio y torre), torre oscura izquierda, edificios detrás del robot, plaza bajo el robot | **A mano**: datos en `src/config/cityPlan.js`, colocados con el overlay |
| **Media** | Manzanas a ambos lados de la avenida hasta ~1.1 km | **Procedimental**: bucles con variación controlada por semilla; la altura baja al alejarse de la avenida |
| **Horizonte** | Torres de 150–320 m entre 1 y 1.8 km | **Procedimental** dentro del cono de visión de la cámara hero |

**Camera-first**: se descartan los edificios que la cámara hero no ve. Para eso se usa `THREE.Frustum`
con un margen extra. Desde otros ángulos la ciudad se ve incompleta, como un set de rodaje.
Esto se puede desactivar desde la GUI para comparar.

## Paso 5 · Gramática de masas (regla de las 3 masas)

Cada edificio se compone con **un máximo de 3 cajas**, según un arquetipo:

| Arquetipo | Primaria | Secundaria | Terciaria | Cuándo |
|-----------|----------|------------|-----------|--------|
| `podiumTower` | Podio (3–6 pisos comerciales, lote completo) | Torre (55–80 % del podio, alineada a la calle) | Coronación (30–55 % de la torre) | Altura > 60 m |
| `slab` | Bloque (8–20 pisos) | — | Coronación | 25–60 m |
| `lowrise` | Bloque comercial (2–5 pisos) | — | Caseta en la azotea | < 25 m |
| `skyline` | Torre esbelta | Retranqueo superior (70 %) | Aguja | Zona horizonte |

Cada masa se pinta de un tono distinto en el modo **"Masas"** de la GUI: así se valida a simple vista
que la regla se cumple.

## Paso 6 · Proxies y espacio reservado

El robot (79 m) y la criatura (62 m encorvada) son volúmenes provisionales con la altura real.
Cada uno reserva un círculo (`clearance`) donde no se generan edificios.
En la Fase 12 se reemplazan por los `.glb` de Blender, con la misma posición y escala.

## Paso 7 · Validar

1. **Overlay**: la referencia semitransparente sobre el render (`?ref=0.5` o la GUI).
   En el modo *difference* las zonas que coinciden se ven oscuras.
2. **Guías de composición**: tercios y línea de horizonte.
3. **Vistas de control**: aérea (¿la planta es coherente?) y peatón (¿la escala humana es creíble?).
4. **Presupuesto**: los draw calls y triángulos que muestra la GUI.

Checklist:
- [ ] El horizonte coincide (y ≈ 550)
- [ ] La avenida fuga hacia (1465, 545)
- [ ] El proxy del robot cubre la silueta del robot
- [ ] El podio y la torre de esquina coinciden con la imagen
- [ ] La cabeza de la criatura ocupa el primer plano izquierdo
- [ ] No queda cielo vacío detrás de la ciudad (el horizonte está tapado)

## Paso 8 · Iterar

Se ajusta en la GUI (posiciones de los proxies, alturas, semilla), se copian los valores buenos
a `cityPlan.js` y se repite el paso 7. El botón *Imprimir posición* de la cámara ayuda a guardar encuadres.
