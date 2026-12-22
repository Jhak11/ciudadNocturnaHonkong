// ── Haz de luz · vertex shader ─────────────────────────────────────
#include <common>
#include <fog_pars_vertex>

uniform float uLength;

varying float vAlong;        // 0 en la fuente … 1 al final del haz
varying vec3 vWorldNormal;
varying vec3 vWorldPosition;

void main() {
    vAlong = position.y / uLength;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorldPosition = world.xyz;
    vec4 mvPosition = viewMatrix * world;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
}
