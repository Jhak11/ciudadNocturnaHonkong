// ── Cielo · fragment shader: gradiente + nubes de tormenta ─────────
#include <common>
#include ../includes/random.glsl
#include ../includes/noise.glsl

uniform float uTime;
uniform float uCloudCover;     // 0 despejado … 1 cubierto
uniform float uCloudScale;     // frecuencia del ruido en el plano de nubes
uniform vec2 uCloudWind;       // desplazamiento del plano de nubes (unidades/s)
uniform vec3 uCloudLit;        // color de la base de las nubes iluminada por la ciudad
uniform vec3 uCloudShadow;     // color de las zonas gruesas (no les llega la luz de abajo)
uniform float uCloudOpacity;

varying vec3 vColor;
varying vec3 vDirection;

void main() {
    vec3 dir = normalize(vDirection);
    vec3 sky = vColor;

    // Plano de nubes: cada dirección se proyecta sobre un techo horizontal (dir / dir.y).
    // Así las nubes tienen perspectiva real: grandes sobre la cabeza, comprimidas en el horizonte,
    // y son coherentes desde cualquier punto de vista.
    float up = max(dir.y, 0.0);
    if (up > 0.02) {
        vec2 uv = dir.xz / (up + 0.08) * uCloudScale + uCloudWind * uTime;
        // Forma grande (fbm) deformada por un ruido suave (domain warping) → bordes irregulares.
        // La deformación solo necesita frecuencias bajas: 1 octava por eje en vez de un fbm
        // completo (7 evaluaciones de ruido por píxel en lugar de 15).
        vec2 warp = vec2(valueNoise(uv * 0.5 + 3.1), valueNoise(uv * 0.5 - 7.4)) - 0.5;
        float n = fbm(uv + warp * 1.2);
        float density = smoothstep(1.0 - uCloudCover, 1.0 - uCloudCover + 0.4, n);

        // Luz: la base de la nube recibe la luz naranja de la ciudad, más intensa cerca del
        // horizonte (más ciudad debajo, más espesor de aire iluminado). Las zonas densas, más oscuras.
        float glow = mix(1.0, 0.35, smoothstep(0.0, 0.6, up));
        vec3 cloud = mix(uCloudLit * glow, uCloudShadow, smoothstep(0.55, 1.0, density));

        // Junto al horizonte las nubes se funden con la neblina (y el ruido se comprime: aliasing)
        float horizonFade = smoothstep(0.02, 0.2, up);
        sky = mix(sky, cloud, density * uCloudOpacity * horizonFade);
    }

    gl_FragColor = vec4(sky, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
}
