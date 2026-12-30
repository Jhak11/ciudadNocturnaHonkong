# Metodología del shader de ventanas (Fase 5)

Objetivo: miles de ventanas procedurales, **sin geometría nueva**, que reproduzcan las tipologías de
fachada de la referencia y se vean bien de cerca y de lejos.

Desarrollar un shader es difícil porque no se puede depurar con `console.log`. Por eso esta metodología
pone el énfasis en tres cosas:
- **Construir por pasos verificables**, cada uno con su vista de depuración.
- **Medir los parámetros en la referencia**, como en las fases anteriores.
- **Validar con números**: la misma herramienta por regiones de la Fase 4.

```
1. Leer las fachadas ─► 2. Datos por instancia ─► 3. Ampliar, no reescribir (onBeforeCompile)
                                                         │
   ┌─────────────────────────────────────────────────────┘
   ▼
4. Shader por pasos: coordenadas → celdas → máscara → encendido → color → filtrado lejano
   │        (cada paso con su vista de depuración: ?windowDebug=1…4)
   ▼
5. Validar (regiones con la media, vistas de control, coste) ─► 6. Iterar
```

---

## Paso 1 · Leer las fachadas de la referencia

Primero se recorta cada fachada de `color.jpg`. El periodo vertical (la altura de un piso) se mide con
la **autocorrelación** del perfil de luminancia: la señal se compara consigo misma desplazada, y el
desplazamiento que más se parece es el periodo. Los píxeles se convierten a metros con la distancia de
cada fachada a la cámara hero y la focal (888 px).

| Fachada | Piso medido | En metros | Tipología |
|---------|-------------|-----------|-----------|
| Torre de esquina | 22 px a ~125 m | **3.1 m** | Oficinas: ventanas en franja, plantas encendidas |
| Torre de balcones | 37 px a ~80 m | **3.3 m** | Balcones corridos: losa clara + hueco oscuro |
| Torres de la izquierda | — | ~3 m | Residencial: ventanas sueltas, pocas encendidas |
| Torre del fondo | — | — | Muro cortina: vidrio azulado y celdas finas |
| Podio y edificio bajo | — | — | Comercial: escaparates encendidos en planta baja |

Las alturas de piso salen **reales**, como las de `measurements.js`. Las ventanas encendidas son pocas:
entre el 0 y el 5 % de los píxeles de cada fachada superan el umbral de brillo.

## Paso 2 · Datos por instancia

Cada masa recibe su tipología (`config.facades.windows`) como **dos atributos de instancia**
(`InstancedBufferAttribute`, 4 floats cada uno), en un único draw call:

```
aWindow      = (alto de piso m, ancho de módulo m, proporción encendida, semilla)
aWindowStyle = (ancho de ventana 0–1, alto 0–1, tipología + 10 × marco, escaparate 0/1)
```

| Tipología | Piso | Módulo | Ventana | Encendidas |
|-----------|------|--------|---------|-----------:|
| 0 · residencial | 3.0 m | 2.4 m | 42 × 45 % | 13 % |
| 1 · balcones | 3.3 m | 3.2 m | 32 × 26 % (sobre losa del 32 %) | 5 % |
| 2 · oficinas | 3.4 m | 3.0 m | 90 × 50 % | 25 % |
| 3 · muro cortina | 3.8 m | 1.6 m | 94 × 88 % | 15 % |
| 5 · dos hojas correderas | 3.0 m | 2.9 m | 62 × 50 % | 14 % |
| 6 · mirador | 3.0 m | 3.4 m | 56 × 48 % | 13 % |
| 7 · balcón cerrado | 3.1 m | 3.8 m | 94 × 46 % | 12 % |
| 8 · oficinas en franja vertical | 3.8 m | 2.2 m | 58 % × todo el alto | 18 % |
| 9 · vivienda pública | 2.8 m | 2.0 m | 44 × 40 % | 17 % |
| comercial | 4.5 m | 4.0 m | 55 × 40 % + escaparate | 12 % (escaparate 85 %) |

Cómo se asigna la tipología a cada masa:
- **Podio**: comercial.
- **Corona**: sin ventanas.
- **Torre**: la tipología `windows` del edificio hero (`cityPlan.js`). En el resto,
  `WindowStyles` recorre la lista de su clase (bloque bajo, torre de viviendas u oficinas) y elige la primera
  que no use un vecino. También le da su marco y un ancho de módulo hasta un 12 % distinto.

### Forma e interior

- `fragment_shapes.glsl`: una rama por tipología. Todas devuelven vidrio, marco, relieve de la pared (alféizar,
  sombra debajo, losas) y sombra del dintel, con su valor medio para la distancia.
- `fragment_interior.glsl`: *interior mapping*. El rayo de la cámara entra por la ventana y se calcula contra qué
  cara de una caja choca primero (fondo, tabique, techo o suelo). Al moverse parece que hay una habitación, sin un
  solo triángulo. Solo de cerca, en ventanas encendidas y en calidad alta. Las cortinas se ven en todas.

## Paso 3 · Ampliar el shader de Three.js, no reescribirlo

`WindowMaterial` extiende `MeshStandardMaterial` e inserta código con `onBeforeCompile`, justo después de
algunos `#include <…>` del shader de Three.js. Así se heredan gratis la iluminación PBR, las sombras,
la niebla, el instanciado y el tone mapping de la Fase 4.

| Punto de inserción | Trozo | Qué hace |
|--------------------|-------|----------|
| vertex `<begin_vertex>` | `vertex_main.glsl` | Coordenadas de fachada **en metros** |
| fragment `<map_fragment>` | `fragment_albedo.glsl` | Pared, losa de balcón o vidrio oscuro |
| fragment `<roughnessmap_fragment>` | `fragment_roughness.glsl` | Vidrio liso (brillos nítidos) |
| fragment `<emissivemap_fragment>` | `fragment_emissive.glsl` | Luz de las ventanas encendidas |
| fragment `<dithering_fragment>` | `fragment_debug.glsl` | Vistas de depuración |

Si una actualización de Three.js renombra un marcador, `#inject` lanza un error claro en vez de fallar en silencio.
`customProgramCacheKey` evita que Three.js reutilice el programa sin ventanas.

## Paso 4 · El shader, por pasos (con sus vistas de depuración)

Cada vista se abre con `?windowDebug=N` o desde la GUI (**Ciudad → Ventanas → Vista de depuración**).

**a) Coordenadas en metros, no UV de 0 a 1.**
La caja es la unitaria compartida, y su tamaño real está en la matriz de instancia: la longitud de cada
columna de `instanceMatrix` es la escala en ese eje. `posición × escala` da metros, así que una ventana mide
lo mismo en una masa de 10 m que en una de 200 m. Con UV de 0 a 1 las ventanas se **estirarían** con cada caja
(era la pregunta de esta fase).

**b) Celdas** (vista 1). El número de módulos y de pisos se **redondea a un entero** por cara, para que ninguna
ventana quede cortada en una esquina. `floor(celda)` identifica cada ventana y `fract(celda)` da la posición dentro de ella.

**c) Máscara** (vista 2). Es un rectángulo por celda con `smoothstep` sobre el ancho de un píxel (`fwidth`):
bordes sin dientes de sierra.

**d) Encendido** (vista 3). Es un hash de la celda (`random(id)`): la misma ventana da siempre el mismo resultado.
Cada ventana vuelve a tirar el dado cada ~45 s, cada una en un momento distinto, así que la ciudad "vive" sin parpadear.
En las oficinas, el dado se mezcla con uno por planta, y por eso se encienden plantas enteras.

**e) Color.** Cálido para las viviendas y frío para las oficinas. Cada ventana tiene su intensidad, y el valor es
HDR (puede pasar de 1), listo para el bloom de la Fase 8.

**f) Filtrado lejano** (vista 4, en rojo). Cuando una celda ocupa menos de ~1.5 píxeles, el dibujo produce **moiré**.
En ese caso se sustituye por su **valor medio**: cobertura × proporción encendida × color medio. Es lo que haría un
mipmap con una textura, solo que calculado analíticamente.

### Dos errores que solo se vieron con las vistas de depuración

Los dos producían **ruido de puntos dentro de las ventanas** encendidas.

1. **La normal interpolada.** En una cara plana vale 0.99999 en un píxel y 1.0 en otro, y el hash es muy
   sensible a su entrada. Solución: redondearla con `floor(n + 0.5)`.
2. **Los datos por instancia, interpolados.** La vista de celdas estaba limpia, pero la de encendidas no:
   lo que variaba era la semilla. Aunque es constante en los tres vértices, la interpolación con corrección
   de perspectiva la entrega con error de redondeo (381.3 → 381.29997).
   Solución: **interpolación `flat`** (GLSL 3), que no interpola y entrega el valor exacto, y semillas enteras.

> **Lección**: un valor que entra en un hash tiene que ser **exactamente** el mismo en todos los
> píxeles donde debe serlo. Cualquier error de redondeo se convierte en ruido.

## Paso 5 · Validar

**Regiones** (`tools/compare-regions.py captura.png --stat mean`). En la Fase 4 se usaba la **mediana**
precisamente para *ignorar* las ventanas. Ahora las ventanas forman parte del modelo, así que se compara la **media**.

| Región | Ref. (media) | Render | Ratio | Nota |
|--------|------:|-------:|------:|------|
| Cielo (3 regiones) | 0.012 – 0.089 | 0.015 – 0.086 | 0.97 – 1.26 | |
| Torres del primer plano (4) | 0.059 – 0.085 | 0.059 – 0.082 | 0.79 – 1.06 | |
| Edificio bajo | 0.166 | 0.180 | 1.09 | Los escaparates explican el brillo |
| Podio de esquina | 0.210 | 0.148 | 0.70 | Faltan sus carteles luminosos (Fase 7) |
| Zona media / torre del fondo | 0.050 / 0.050 | 0.064 / 0.063 | 1.27 / 1.27 | |
| Horizonte lejano | 0.095 | 0.144 | 1.51 | No comparable (otra geometría, ver Fase 4) |
| Calzada cercana / lejana | 0.101 / 0.194 | 0.103 / 0.059 | 1.02 / 0.31 | La lejana depende de las Fases 6 y 8 |

Resultado: **11 de 14 regiones dentro del ±33 %** (en la Fase 4 eran 10, con un criterio que no incluía las ventanas).

Para calibrar se usaron las proporciones de ventanas encendidas: con 0.32 en oficinas la torre de esquina salía
1.46 veces más clara que la referencia, y con 0.25 sale a 1.06.

**Vistas de control**: `avenida` (no se usó para calibrar y se ve bien), `peaton` y `aerea` (sin moiré gracias al filtrado lejano).

**Coste** (SwiftShader): las mismas **40 draw calls** y los mismos **47 834 triángulos**. El frame pasa de
~33 a ~40 ms, todo trabajo de píxeles. Miles de ventanas cuestan lo que unas pocas operaciones por fragmento.

## Limitaciones y siguiente paso

- Las ventanas solo existen en el modo instanciado. Con `?instancing=0` los meshes usan materiales sin atributos de ventana.
- Las caras de las ventanas son planas: no hay relieve ni marcos 3D. El relieve sería un *normal map* o *parallax* (opcional).
- El vidrio es liso (rugosidad 0.12), pero todavía no hay nada que reflejar. En la Fase 6 llegará el *environment map*.
