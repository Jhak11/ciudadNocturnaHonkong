// ── Haz de luz · vertex shader ─────────────────────────────────────
#include <common>
#include <fog_pars_vertex>

uniform float uLength;
uniform vec3 uSource;         // posición de la fuente (mundo)

varying float vAlong;        // distancia a la fuente / uLength: 0 en la fuente … 1 al final del haz NOMINAL
varying vec3 vWorldNormal;
varying vec3 vWorldPosition;

void main() {
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vec4 world = modelMatrix * vec4(position, 1.0);
    // En METROS desde la fuente (no en coordenadas del cono): si el haz se recorta al chocar con
    // algo (Drone escala el cono), el degradado no cambia, simplemente termina antes
    vAlong = distance(world.xyz, uSource) / uLength;
    vWorldPosition = world.xyz;
    vec4 mvPosition = viewMatrix * world;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
}
