# Fase 10 · Atmósfera: cielo de tormenta y reflectores

## 1. Nubes (`world/environment/Sky.js`, `shaders/sky/`)
El cielo pasa de `MeshBasicMaterial` a un `ShaderMaterial` que **conserva** el gradiente de la
Fase 4 (sigue en los colores por vértice) y le suma una capa de nubes:

1. **Plano de nubes:** cada dirección de la cúpula se proyecta sobre un techo horizontal,
   `uv = dir.xz / dir.y`. Así las nubes tienen perspectiva real: grandes sobre la cabeza y
   comprimidas en el horizonte, coherentes desde cualquier punto de vista.
2. **Forma:** `fbm` deformado por otro `fbm` (*domain warping*): bordes irregulares en vez de
   manchas redondas. `smoothstep` con la cobertura decide dónde hay nube.
3. **Luz:** de noche, la base de las nubes la ilumina la ciudad (contaminación lumínica naranja),
   más cerca del horizonte, donde hay más ciudad debajo. Las zonas densas son más oscuras.
4. **Horizonte:** las nubes se funden con la neblina; ahí el ruido se comprimiría y produciría aliasing.
5. **Viento:** el plano se desplaza lentamente con `uTime`.

`look.clouds = null` deja solo el gradiente (greybox sin cambios).

## 2. Reflectores (`environment/Searchlights.js`, `materials/BeamMaterial.js`)
Cada haz es un `ConeGeometry` abierto, con el vértice llevado al origen (la fuente) y el eje en +Y.
Para apuntarlo basta con girar el mesh: rumbo (yaw) y luego inclinación (tilt), orden `YXZ`. El
barrido es una oscilación lenta de ambos ángulos (periodos de 40–55 s). Los tres reflectores están
en la avenida, por detrás del robot.

**Volumen falso.** Lo que se ve de un haz real es proporcional a cuánto cono atraviesa el rayo de
visión. Con una sola superficie se aproxima así:
- `pow(|N·V|, 3)`: donde la superficie mira a la cámara (el centro aparente del haz) el rayo cruza
  mucho cono; en la silueta, casi nada. Es un fresnel invertido: se apaga en los bordes.
- A lo largo del haz: nace en la fuente y se disipa con `(1 − t)^1.6`.
- Dispersión hacia delante: mirando hacia la fuente el haz es mucho más visible.
- La niebla lo apaga (es aditivo).

**Volumetría real vs. falsa.** El *ray marching* avanza a pasos por el rayo de cada píxel sumando la
luz dispersada (y consultando el mapa de sombras para que los edificios corten el haz): decenas de
muestras por píxel. El cono falso cuesta un fragmento por píxel y no recibe sombras, lo que basta
para haces que suben al cielo.

## 3. Pregunta de la fase
**¿Por qué un cono transparente se ve mal desde dentro y cómo se soluciona?** Con `FrontSide`, desde
dentro solo se ven caras traseras, que se descartan, y el haz desaparece. Con `DoubleSide` y mezcla
normal, el resultado depende de qué cara se dibuje primero (las transparencias no se ordenan dentro
de un mismo mesh) y aparecen saltos. La solución usada:
- `DoubleSide`: se ve por dentro y por fuera.
- **Mezcla aditiva:** sumar es conmutativo, así que el orden no importa.
- `depthWrite: false`: no tapa a la lluvia ni a los letreros.
- `depthTest: true`: los edificios sí tapan el haz.
- `abs(N·V)`: da el mismo brillo por las dos caras.

## 4. Coste
Medido en SwiftShader (GPU emulada en CPU, vista hero; las cifras sirven para comparar entre sí):

| Escena | ms/frame | Draw calls | Triángulos |
|---|---|---|---|
| Sin nubes ni reflectores | 38.3 | 49 | 110 046 |
| Con nubes (deformación con 2 fbm) y reflectores | 48.5 | 52 | 110 142 |
| Con nubes (deformación con 2 octavas) y reflectores, **final** | 45.8 | 52 | 110 142 |

Casi todo el coste es el ruido del cielo, que se evalúa en cada píxel de cielo. Por eso la
deformación se redujo a una octava por eje (de 15 a 7 evaluaciones de ruido) sin cambio visible.
Los reflectores son 3 conos de 64 triángulos (+3 draw calls). En una GPU real, ambos cuestan
fracciones de milisegundo; en SwiftShader, el coste por píxel se amplifica.
