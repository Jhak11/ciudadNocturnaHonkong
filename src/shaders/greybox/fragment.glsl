// ── Greybox · fragment shader ──────────────────────────────────────
// La luz del look `greybox` (hemisférica + direccional, sin sombras) calculada aquí: así el material
// no depende de las luces que tenga encendidas la noche.
#include <common>
#include <color_pars_fragment>

uniform vec3 uColor;
uniform vec3 uSky;           // color × intensidad
uniform vec3 uGround;
uniform vec3 uKey;
uniform vec3 uKeyDirection;
varying vec3 vWorldNormal;
#ifdef MASS_COLOR
    varying vec3 vMassColor;
#endif
#ifdef CUTOUT
    uniform sampler2D uMap;
    varying vec2 vUv;
#endif

void main() {
    vec4 diffuseColor = vec4(uColor, 1.0);
    #ifdef MASS_COLOR
        diffuseColor.rgb = vMassColor;
    #else
        #include <color_fragment>
    #endif
    #ifdef CUTOUT
        if (texture2D(uMap, vUv).a < 0.5) discard;
    #endif
    #ifndef UNLIT
        vec3 n = normalize(vWorldNormal) * (gl_FrontFacing ? 1.0 : -1.0);
        vec3 light = mix(uGround, uSky, 0.5 * n.y + 0.5) + uKey * max(dot(n, uKeyDirection), 0.0);
        diffuseColor.rgb *= light * RECIPROCAL_PI; // Lambert
    #endif
    gl_FragColor = vec4(min(diffuseColor.rgb, 1.0), 1.0);
    #include <colorspace_fragment>
}
