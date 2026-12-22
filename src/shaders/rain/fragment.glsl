// ── Lluvia · fragment shader ───────────────────────────────────────
#include <common>
#include <fog_pars_fragment>

uniform vec3 uColor;
uniform float uOpacity;

varying vec2 vUv;
varying float vAlpha;

void main() {
    // Perfil de la estría: más intensa en el centro y en la cola, sin bordes duros
    float across = 1.0 - abs(vUv.x * 2.0 - 1.0);
    float along = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.6, 1.0, vUv.y));
    float alpha = across * along * vAlpha * uOpacity;

    gl_FragColor = vec4(uColor * alpha, 1.0);

    // Mezcla aditiva: como el neón, la niebla apaga la gota lejana en vez de teñirla
    #if defined(USE_FOG) && defined(FOG_EXP2)
        float fogFactor = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
        gl_FragColor.rgb *= 1.0 - fogFactor;
    #endif
}
