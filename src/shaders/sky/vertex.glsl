// ── Cielo · vertex shader ──────────────────────────────────────────
attribute vec3 color;   // gradiente calibrado en la Fase 4 (colores por vértice, lineales)
varying vec3 vColor;
varying vec3 vDirection;

void main() {
    vColor = color;
    vDirection = normalize(position); // la cúpula está centrada en la cámara: posición = dirección
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
