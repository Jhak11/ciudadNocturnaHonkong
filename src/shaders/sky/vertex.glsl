// ── Cielo · vertex shader ──────────────────────────────────────────
varying vec3 vDirection;

void main() {
    vDirection = normalize(position); // la cúpula está centrada en la cámara: posición = dirección
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
