# Rendimiento: instanciado (Fase 3)

## El problema: draw calls

Un **draw call** es cada orden "dibuja esta geometría con este material" que la CPU envía a la GPU.
Antes de cada uno, Three.js fija el programa (shader), los uniforms (matrices, color) y los búferes.
Ese trabajo lo hace la **CPU**, y es casi el mismo para una caja de 12 triángulos que para un modelo de 100 000.

En la Fase 2 cada masa (podio, torre, corona…) era un `THREE.Mesh` propio: **~1200 draw calls por frame**
para dibujar solo ~16 000 triángulos. Es el caso típico de escena **limitada por CPU** (*CPU-bound*):
la GPU espera mientras la CPU prepara llamadas.

## La solución: `THREE.InstancedMesh`

```
Antes (Building.js)                      Ahora (BuildingInstances.js)
1200 × Mesh(caja, material, matriz)  →   1 × InstancedMesh(caja, material, 1200 matrices + 1200 colores)
1200 draw calls                          1 draw call
```

- La geometría (caja 1×1×1 con el pivote en la base) se sube **una vez**.
- Cada instancia aporta su **matriz 4×4** (`setMatrixAt`: posición del centro de la base + escala ancho/alto/fondo)
  y su **color** (`setColorAt`). Los colores multiplican el color del material, que es blanco.
- El vertex shader lee la matriz de su instancia (`instanceMatrix`) y la aplica antes que la del modelo:
  `posición final = proyección · vista · modelo · instanceMatrix · vértice`.
- El color por instancia sustituye a los 9 materiales por rol/zona; cambiar de modo de color solo reescribe
  el búfer de colores (`instanceColor.needsUpdate = true`).

Las losas de acera, que eran otro mesh por manzana, también pasaron a un `InstancedMesh`.
La avenida ya estaba resuelta con `mergeGeometries` (Fase 2): otra técnica para el mismo problema.

| Técnica | Qué hace | Cuándo |
|---------|----------|--------|
| `mergeGeometries` | Une varias geometrías en una sola, con los vértices ya transformados | Piezas distintas que nunca se moverán por separado (vallas, rieles, marcas) |
| `InstancedMesh` | Una geometría repetida N veces, con una matriz por copia | Muchas copias de la misma forma (edificios, farolas, coches) |

## Medición

Botón **Render → Medir 200 frames** en la GUI (`#debug`), o `?bench` en la URL (deja el resultado en
`<html data-bench>`). El benchmark renderiza 200 frames seguidos fuera del bucle (sin el límite de 60 Hz) y mide:

- **CPU ms/frame**: lo que tardan las llamadas a `render()`. Crece con los draw calls.
- **Total ms/frame**: además espera a la GPU con `gl.finish()`. WebGL es asíncrono: `render()` solo encola comandos.
  Si el total es mucho mayor que la CPU, el cuello de botella es la GPU; si se parecen, es la CPU.

Para comparar: `?instancing=0` vuelve a un mesh por masa; `?culling=0` genera la ciudad completa, no solo lo que ve la cámara hero.

Resultados (Chrome headless con **SwiftShader**, una GPU emulada por software: los tiempos absolutos
exageran el coste por draw call; mide en tu equipo con el botón de la GUI):

| Vista | Modo | Draw calls | Triángulos | ms/frame |
|-------|------|-----------:|-----------:|---------:|
| hero | un mesh por masa | 1180 | 16 414 | ~240 |
| hero | **instanciado** | **34** | 18 814 | **~3** |
| hero, ciudad completa | un mesh por masa | 1184 | 16 462 | ~120 |
| hero, ciudad completa | **instanciado** | **34** | 26 590 | **~3** |
| aérea, ciudad completa | un mesh por masa | 1966 | 25 846 | ~180 |
| aérea, ciudad completa | **instanciado** | **47** | 26 746 | **< 1** |

Los 34 draw calls que quedan son el suelo, las aceras, los edificios, las piezas fusionadas de la avenida,
las reglas de escala y los proxies, que se sustituirán por los `.glb`.
La imagen es la misma en los dos modos: comparadas píxel a píxel, solo difieren 4 píxeles de 1.44 millones, por el antialiasing.

## La contrapartida: el culling deja de ser por objeto

Fíjate en los triángulos: con instanciado **suben** (de 16 462 a 26 590 con la ciudad completa).
Three.js hace *frustum culling* por objeto con su esfera envolvente. Con meshes separados descarta cada
edificio fuera de la vista. Un `InstancedMesh` es **un solo objeto** con una esfera que envuelve toda la ciudad:
se dibuja entero o no se dibuja. La GPU procesa unos 10 000 triángulos de más, a cambio de ~1150 draw calls menos.
Con cajas de 12 triángulos el intercambio sale muy a favor. Por eso conservamos el culling **al generar**
(Fase 2, `THREE.Frustum` con la cámara hero), que sí elimina instancias.

Otras limitaciones de `InstancedMesh`:
- Todas las instancias comparten geometría y material. Un edificio con su propio modelo o shader va aparte.
- Las variaciones por instancia (color, tamaño de ventanas en la Fase 5…) se pasan como atributos de instancia
  (`InstancedBufferAttribute`), no como materiales distintos.
- El `Raycaster` devuelve `instanceId` en vez del mesh: `BuildingInstances.infoAt(instanceId)` recupera el edificio.
- Para culling por instancia está `THREE.BatchedMesh`: más flexible, pero no hace falta a esta escala.
