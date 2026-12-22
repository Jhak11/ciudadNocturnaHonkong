// ── Lluvia · fragment shader ───────────────────────────────────────
#include <common>
#include <fog_pars_fragment>

uniform float uOpacity;

varying vec2 vUv;
varying vec3 vColor;

void main() {
    // Forma de la estría: la gota está en la cabeza (abajo, y = 0) y la cola se afina y se apaga.
    // Perfil transversal suave (gaussiano), sin el borde recto de un rectángulo.
    float along = vUv.y;
    float taper = mix(1.0, 0.35, along);                      // la cola es más fina
    float x = (vUv.x * 2.0 - 1.0) / taper;
    float across = exp(-x * x * 3.0) * step(abs(x), 1.0);
    float head = smoothstep(0.0, 0.08, along);                 // cabeza redondeada
    float tail = 1.0 - smoothstep(0.35, 1.0, along);           // cola desvanecida
    float alpha = across * head * tail * uOpacity;

    gl_FragColor = vec4(vColor * alpha, 1.0);

    // Mezcla aditiva: como el neón, la niebla apaga la gota lejana en vez de teñirla
    #if defined(USE_FOG) && defined(FOG_EXP2)
        float fogFactor = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
        gl_FragColor.rgb *= 1.0 - fogFactor;
    #endif
}
