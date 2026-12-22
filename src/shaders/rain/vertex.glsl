// ── Lluvia · vertex shader ─────────────────────────────────────────
// Cada instancia es una gota: un quad de 1×1 que aquí se convierte en una estría fina.
// Toda la animación ocurre en la GPU: la CPU solo actualiza uTime y la posición de la cámara.

#include <common>
#include <fog_pars_vertex>

uniform float uTime;
uniform vec3 uVolume;        // tamaño del volumen de lluvia (m): ancho, alto, fondo
uniform vec3 uCenter;        // centro del volumen = cámara
uniform float uSpeed;        // velocidad de caída (m/s)
uniform vec2 uWind;          // velocidad horizontal del viento (m/s)
uniform float uLength;       // largo de la estría (m)
uniform float uWidth;        // ancho real de la gota (m)
uniform float uPixelAngle;   // tamaño angular de un píxel (rad): 2·tan(fov/2) / alto en píxeles

attribute vec3 aOffset;      // posición inicial dentro del volumen [0, 1)³
attribute float aSeed;       // azar por gota (velocidad y brillo)

varying vec2 vUv;
varying float vAlpha;

void main() {
    // 1. Movimiento: posición inicial + velocidad × tiempo. Cada gota cae a su ritmo (±20 %)
    float speed = uSpeed * (0.8 + 0.4 * aSeed);
    vec3 velocity = vec3(uWind.x, -speed, uWind.y);
    vec3 p = aOffset * uVolume + velocity * uTime;

    // 2. Volumen que sigue a la cámara SIN arrastrar las gotas: mod() envuelve la posición de mundo
    //    en una caja centrada en la cámara. Cada gota queda quieta en el mundo (cae, no "nada" con
    //    la cámara) y la que sale por un lado reaparece por el opuesto.
    vec3 start = uCenter - 0.5 * uVolume;
    vec3 world = start + mod(p - start, uVolume);

    // 3. Estría orientada: el eje largo sigue la velocidad (gota inclinada por el viento) y el
    //    ancho mira a la cámara (billboard alrededor de ese eje)
    vec3 axis = normalize(velocity);
    vec3 toCamera = cameraPosition - world;
    float dist = length(toCamera);
    vec3 side = normalize(cross(axis, toCamera));

    // 4. Ancho mínimo de un píxel. Una gota de 1 cm a 30 m mide menos de un píxel y parpadearía
    //    (aliasing). Se ensancha hasta 1 píxel y se baja su opacidad en la misma proporción:
    //    la luz total que aporta se conserva.
    float pixel = uPixelAngle * dist;
    float width = max(uWidth, pixel);
    vAlpha = uWidth / width;

    // Desvanecer cerca (no tapar la cámara) y en los bordes del volumen (sin cortes visibles)
    float radial = length((world - uCenter).xz) / (0.5 * min(uVolume.x, uVolume.z));
    vAlpha *= smoothstep(0.4, 2.0, dist) * (1.0 - smoothstep(0.7, 1.0, radial));
    vAlpha *= 0.6 + 0.4 * fract(aSeed * 13.7);

    vec3 transformed = world + side * position.x * width + axis * position.y * uLength;
    vUv = uv;

    vec4 mvPosition = viewMatrix * vec4(transformed, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
}
