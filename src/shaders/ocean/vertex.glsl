// ── Mar · vertex shader: olas de Gerstner ───────────────────────────
#include <common>
#include <fog_pars_vertex>
#include ../includes/random.glsl
#include ../includes/noise.glsl
#include ./waves.glsl

uniform mat4 textureMatrix;   // mundo → textura del reflejo (la calcula Reflector)
attribute float aSpacing;     // separación entre vértices vecinos en este anillo (m)

varying vec3 vWorld;          // posición desplazada
varying vec2 vRest;           // posición en reposo: donde se evalúan las pendientes
varying vec4 vReflect;        // coordenadas proyectivas del reflejo (del plano en reposo)

void main() {
    vec4 rest = modelMatrix * vec4(position, 1.0);
    vRest = rest.xz;
    vReflect = textureMatrix * vec4(position, 1.0);

    // Una ola más corta que ~3 vértices no se puede representar: se apaga y queda solo en la normal
    vec3 world = rest.xyz + gerstnerOffset(rest.xz, coastAt(rest.xz), aSpacing);
    vWorld = world;

    vec4 mvPosition = viewMatrix * vec4(world, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
}
