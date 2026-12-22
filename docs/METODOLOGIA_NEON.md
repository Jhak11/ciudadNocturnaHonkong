# Fase 7 · Neón y letreros

## 1. Inventario en la referencia
Se recortaron las zonas con letreros de la imagen a color y se listaron: banda roja de banco en la
azotea del edificio de esquina (+ caja dorada), emblema amarillo y rótulo azul sobre el podio, dos
carteles y dos rótulos de tienda en la fachada del podio, caja de luz vertical blanca en el lado de la
avenida, vertical verde en una torre media, neón rosa y franja magenta en torres lejanas.
Los textos son genéricos (sin marcas reales).

## 2. Colocación: del píxel al metro
Cada letrero es un dato en `cityPlan.signs`. Su posición se obtuvo con el mismo método de
`camera-match`: rayo de la cámara hero por el píxel del letrero ∩ plano de la fachada que lo
sostiene. Para los lejanos, el rayo se trazó contra las cajas que genera `CityPlanner` (es
determinista: mismo seed → mismas torres), así cada letrero queda apoyado en un edificio real.

## 3. Dibujo: CanvasTexture
`NeonSign` dibuja con la API 2D del navegador y lo usa como textura (`CanvasTexture`, sRGB):
- `lightbox`: fondo de color + texto (opaco)
- `neon` / `emblem`: tubo = halo (`shadowBlur`) + trazo de color + núcleo blanco, sobre negro
- `poster`: cartel publicitario abstracto
Letreros iguales comparten textura.

## 4. NeonMaterial
`MeshBasicMaterial` (no se ilumina) con color HDR (> 1, listo para el bloom de la Fase 8) y
`onBeforeCompile` para el parpadeo:
- `buzz`: oscilación leve `0.94 + 0.06·sin(7t)`
- `broken`: el tiempo en pasos de 1/12 s; cada carácter tira un dado por paso y falla a veces
El neón sobre negro usa mezcla **aditiva** (el negro no suma). La niebla estándar mezclaría hacia
su color y el letrero lejano sería un rectángulo claro; aquí se sustituye por `color *= 1 − niebla`.

## 5. Emisión vs. iluminación
**Pregunta de la fase.** Un material emisivo no ilumina a los objetos cercanos: solo decide el color
de sus propios píxeles. Para que una fachada se tiña, su shader tiene que evaluar una fuente de luz,
y el renderer solo pasa a los shaders las `Light`. Por eso los 4 letreros grandes llevan una
`PointLight` de su color delante (banco, emblema, rótulo azul, caja blanca), con intensidades bajas:
cada luz real se evalúa en todos los materiales iluminados. El resto solo brilla, y aparece en los
reflejos del suelo porque el environment map se captura después de crear los letreros.

## 6. Validación
- Podio (0.74 → 1.29) y torre de esquina (1.27) dentro de ±33 %; 9/14 regiones en total.
- "Zona media" sube a 2.3: el vertical verde quedó dentro de esa región. En la referencia está más a la
  derecha, donde nuestra ciudad no tiene ninguna torre (el rayo llega al cielo), así que se colgó del
  edificio real más cercano. No es un error de brillo, sino una diferencia de geometría.
- Coste: ~52 ms por frame en SwiftShader (CPU, sin GPU), frente a ~40 ms en la Fase 5.
- Look greybox sin cambios (`signs: false`).
