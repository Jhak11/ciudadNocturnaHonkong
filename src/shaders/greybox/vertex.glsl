// ── Greybox · vertex shader ────────────────────────────────────────
// Los chunks de Three.js resuelven el instanciado y el color por vértice o por instancia.
#include <common>
#include <color_pars_vertex>

#ifdef MASS_COLOR
    attribute vec3 aMassColor;   // edificios: tono según el tipo de masa (podio, torre, corona)
    varying vec3 vMassColor;
#endif
#ifdef CUTOUT
    varying vec2 vUv;
#endif
varying vec3 vWorldNormal;

void main() {
    #include <color_vertex>
    #include <beginnormal_vertex>
    #include <defaultnormal_vertex>
    #include <begin_vertex>
    #include <project_vertex>
    vWorldNormal = inverseTransformDirection(transformedNormal, viewMatrix);
    #ifdef MASS_COLOR
        vMassColor = aMassColor;
    #endif
    #ifdef CUTOUT
        vUv = uv;
    #endif
}
