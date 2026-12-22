// ── Lluvia · vertex shader ─────────────────────────────────────────
// Cada instancia es una gota: un quad de 1×1 que aquí se convierte en una estría fina.
// Toda la animación ocurre en la GPU: la CPU solo actualiza uTravel, la cámara y las luces.

#include <common>
#include <fog_pars_vertex>

#define RAIN_LIGHTS 12

uniform vec3 uVolume;        // tamaño del volumen de lluvia (m): ancho, alto, fondo
uniform vec3 uCenter;        // centro del volumen = cámara
uniform vec3 uTravel;        // recorrido acumulado de una gota media (m). No es velocidad × tiempo:
                             // al cambiar el viento, eso haría saltar todas las gotas
uniform float uSpeed;        // velocidad de caída de una gota media (m/s)
uniform vec2 uWind;          // velocidad horizontal del viento (m/s)
uniform float uLength;       // largo medio de la estría (m)
uniform float uWidth;        // ancho real de la gota (m)
uniform float uPixelAngle;   // tamaño angular de un píxel (rad): 2·tan(fov/2) / alto en píxeles
uniform vec3 uAmbient;       // luz difusa de la ciudad que recibe una gota en la oscuridad
uniform float uScatter;      // cuánta luz de las lámparas dispersa una gota
uniform vec4 uLightPosition[RAIN_LIGHTS]; // xyz + alcance (m); alcance 0 = luz vacía
uniform vec3 uLightColor[RAIN_LIGHTS];    // color × intensidad

attribute vec3 aOffset;      // posición inicial dentro del volumen [0, 1)³
attribute float aSeed;       // azar por gota (tamaño)

varying vec2 vUv;
varying vec3 vColor;

void main() {
    // 1. Tamaño: las gotas grandes caen más rápido (velocidad terminal ~ √diámetro) y dejan una
    //    estría más larga y más ancha. Una sola variable aleatoria controla las tres cosas.
    float size = 0.55 + 0.9 * aSeed * aSeed;          // la mayoría pequeñas, pocas grandes
    float speed = uSpeed * sqrt(size);
    vec3 velocity = vec3(uWind.x, -speed, uWind.y);
    vec3 p = aOffset * uVolume + uTravel * vec3(1.0, sqrt(size), 1.0);

    // 2. Volumen que sigue a la cámara SIN arrastrar las gotas: mod() envuelve la posición de mundo
    //    en una caja centrada en la cámara. Cada gota queda quieta en el mundo (cae, no "nada" con
    //    la cámara) y la que sale por un lado reaparece por el opuesto.
    vec3 start = uCenter - 0.5 * uVolume;
    vec3 world = start + mod(p - start, uVolume);

    // 3. Estría orientada: el eje largo sigue la velocidad (inclinada por el viento) y el ancho
    //    mira a la cámara (billboard alrededor de ese eje). Largo = desenfoque de movimiento.
    vec3 axis = normalize(velocity);
    vec3 toCamera = cameraPosition - world;
    float dist = length(toCamera);
    vec3 side = normalize(cross(axis, toCamera));
    float len = uLength * sqrt(size) * (0.8 + 0.4 * fract(aSeed * 91.7));

    // 4. Ancho mínimo de un píxel, con la opacidad compensada (la luz total se conserva)
    float realWidth = uWidth * size;
    float width = max(realWidth, uPixelAngle * dist);
    float coverage = realWidth / width;

    // 5. Luz: una gota no brilla por sí misma, dispersa la luz que le llega. Casi toda se dispersa
    //    HACIA DELANTE: una gota entre la cámara y una farola brilla mucho más (contraluz) que una
    //    iluminada de frente. Fase = mezcla de difusa y un lóbulo hacia delante.
    vec3 scattered = vec3(0.0);
    vec3 view = -toCamera / dist; // de la cámara hacia la gota
    for (int i = 0; i < RAIN_LIGHTS; i++) {
        vec4 lp = uLightPosition[i];
        if (lp.w <= 0.0) continue;
        vec3 toLight = lp.xyz - world;
        float d2 = dot(toLight, toLight);
        if (d2 > lp.w * lp.w) continue; // fuera de su alcance (la mayoría): se descarta pronto
        float window = pow(clamp(1.0 - d2 / (lp.w * lp.w), 0.0, 1.0), 2.0); // mismo corte que PointLight
        float forward = max(dot(view, toLight * inversesqrt(d2)), 0.0);
        float phase = 0.25 + 3.0 * pow(forward, 6.0);
        scattered += uLightColor[i] * (window * phase / max(d2, 1.0));
    }
    vec3 light = uAmbient + scattered * uScatter;

    // Desvanecer cerca (no tapar la cámara) y en los bordes del volumen (sin cortes visibles)
    float radial = length((world - uCenter).xz) / (0.5 * min(uVolume.x, uVolume.z));
    float fade = smoothstep(0.5, 3.0, dist) * (1.0 - smoothstep(0.7, 1.0, radial));
    vColor = light * coverage * fade;

    vec3 transformed = world + side * position.x * width + axis * position.y * len;
    vUv = uv;

    vec4 mvPosition = viewMatrix * vec4(transformed, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
}
