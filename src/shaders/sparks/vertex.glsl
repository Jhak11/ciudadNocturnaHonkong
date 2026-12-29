// ── Chispas · vertex shader ────────────────────────────────────────
// Cada instancia es una partícula: posición de salida, velocidad y nacimiento. El tiro parabólico se
// calcula aquí; la CPU solo escribe las que nacen en cada golpe.
#include <common>

uniform float uTime;

attribute vec3 aOrigin;
attribute vec3 aVelocity;
attribute vec4 aLife;   // nacimiento, duración, tamaño, —
attribute vec3 aColor;

varying vec2 vUv;
varying vec3 vColor;

void main() {
    float age = uTime - aLife.x;
    float k = age / max(aLife.y, 1e-3);
    vUv = uv;
    if (k < 0.0 || k >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } // aún no nace o ya murió
    vColor = aColor * (1.0 - k) * (1.0 - k);

    // El aire las frena; la gravedad las vence
    float drag = 1.1, e = (1.0 - exp(-drag * age)) / drag;
    vec3 center = aOrigin + aVelocity * e + vec3(0.0, -9.8 * age * age * 0.5, 0.0);
    vec3 velocity = aVelocity * exp(-drag * age) + vec3(0.0, -9.8 * age, 0.0);
    center.y = max(center.y, 0.15);

    // Trazo alargado en la dirección en que se mueve, vista desde la cámara
    vec4 mv = viewMatrix * vec4(center, 1.0);
    vec2 along = (viewMatrix * vec4(velocity, 0.0)).xy;
    float speed = length(along);
    along = speed > 1e-3 ? along / speed : vec2(0.0, 1.0);
    float size = aLife.z;
    mv.xy += along * (uv.y - 0.5) * (size + speed * 0.045) + vec2(along.y, -along.x) * (uv.x - 0.5) * size;
    gl_Position = projectionMatrix * mv;
}
