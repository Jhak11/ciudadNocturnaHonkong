# Fase 9 · Lluvia

## 1. Diseño: un sistema que funciona desde cualquier vista
La lluvia no está "pintada" para la cámara hero: es un volumen de 90 × 50 × 90 m centrado en la
cámara *actual*. Se ve igual en la vista peatón, en la avenida y en vuelo libre.

## 2. Geometría: un quad instanciado
`world/environment/Rain.js` crea un `InstancedBufferGeometry` con un solo quad (2 triángulos)
y 24 000 instancias. Cada instancia tiene dos atributos propios:
- `aOffset` (vec3): posición inicial dentro del volumen, en [0, 1)³
- `aSeed` (float): azar para la velocidad (±20 %) y el brillo

Es una sola draw call. `frustumCulled = false`: la posición real la calcula el shader y Three.js
no la conoce.

## 3. Animación en el vertex shader (`shaders/rain/vertex.glsl`)
1. **Caída:** `p = aOffset · volumen + velocidad · tiempo`, con `velocidad = (vientoX, −9 m/s, vientoZ)`.
2. **Envolver alrededor de la cámara:** `mundo = inicio + mod(p − inicio, volumen)`, con
   `inicio = cámara − volumen/2`. La gota queda quieta en el mundo (no se arrastra con la cámara) y
   la que sale por un lado reaparece por el opuesto.
3. **Estría:** el eje largo sigue la velocidad (inclinada por el viento); el ancho mira a la cámara.
   Largo de 0.6 m: una gota a 9 m/s durante ~1/15 s de exposición.
4. **Antialiasing:** una gota de 1.2 cm a 30 m mide menos de un píxel y parpadearía. Se ensancha
   hasta 1 píxel y su opacidad baja en la misma proporción, así su luz total se conserva (es la
   misma idea que el filtrado lejano de las ventanas).
5. **Bordes suaves:** se desvanece a menos de 2 m de la cámara y en el borde del volumen.

Material: `ShaderMaterial` propio con mezcla aditiva, `depthWrite: false` (las gotas no se tapan
entre sí) y `depthTest: true` (los edificios sí las tapan). La niebla apaga las gotas lejanas en vez
de teñirlas, igual que el neón.

## 4. Ondas en los charcos
`WetAsphaltMaterial` recibe `uTime` y `uRipples` (los enciende la lluvia). El suelo se divide en
celdas de 0.6 m. En cada celda cae una gota por ciclo, en un punto e instante aleatorios (hash de la
celda), y la onda es un anillo que se expande, `cos(k·(r − v·t))`, atenuado con la edad. Su pendiente
inclina la normal solo dentro de los charcos y solo cerca de la cámara (`fwidth`). Se ve con
`?preset=suelo`.

## 5. JS vs. GPU
**Pregunta de la fase.** Mover 20 000 partículas en JS significa, cada frame, recalcular 60 000
coordenadas en un solo hilo de la CPU y volver a subir el búfer a la GPU (~240 KB por frame, con su
sincronización). En el shader, los datos ya están en la GPU y no cambian; cada frame solo se envían
dos uniforms (tiempo y posición de la cámara). Los miles de núcleos de la GPU calculan los vértices
en paralelo, como parte del dibujo que ya iban a hacer.

## 6. Reutilizar
El mismo esquema (atributos estáticos + tiempo + `mod` alrededor de la cámara) sirve para nieve,
ceniza, chispas del combate entre el Jaeger y el Kaiju, o polvo en suspensión: solo cambian la
velocidad, la forma del quad y el fragment shader.

## 7. Validación
- Coste: +1 draw call (49 en total) y +48 000 triángulos (24 000 gotas × 2). El tiempo por frame en
  SwiftShader no cambió (~39.5 ms frente a ~39.4 ms sin lluvia).
- Look greybox idéntico píxel a píxel (`rain: null`).
- Revisado en las vistas hero, peatón y suelo.

## 8. Revisión: aspecto natural
La primera versión se veía artificial: todas las gotas tenían el mismo brillo blanco, el mismo
largo y forma de rectángulo, y brillaban igual en la oscuridad que junto a una farola. Cambios:

| Antes | Ahora | Por qué |
|---|---|---|
| Brillo fijo (`uColor`) | luz **dispersada**: ambiente + luces reales cercanas | una gota no emite luz: solo se ve si la ilumina algo |
| Igual desde cualquier ángulo | lóbulo **hacia delante** (`pow(forward, 6)`) | el agua dispersa hacia delante: a contraluz de una farola, la gota destella |
| Todas iguales | un solo `size` aleatorio controla velocidad (∝ √tamaño), largo y ancho | las gotas grandes caen más rápido; la mayoría son pequeñas |
| Rectángulo | perfil gaussiano, cabeza redondeada, cola que se afina y se apaga | estela de desenfoque de movimiento |
| 90 × 50 × 90 m | 70 × 40 × 70 m con las mismas 24 000 gotas | más densidad donde se ve; lejos, la niebla y el ancho subpíxel las borraban |

Las luces (las 8 farolas que siguen a la cámara y los 4 letreros grandes) llegan al shader como
uniforms (`uLightPosition[12]`, `uLightColor[12]`); cada gota descarta pronto las que están fuera de
su alcance. Mismas draw calls y triángulos que antes.

Coste medido después de la revisión: con la lluvia nueva y sin atmósfera, 38.3 ms (la versión
anterior: 39.5 ms). Quitar la lluvia (`?rain=0`) ahorra ~5 ms en SwiftShader, cuyo coste está casi
todo en rellenar los píxeles de las estrías, no en el bucle de luces.
