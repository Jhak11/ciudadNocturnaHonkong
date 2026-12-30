// ── Cielo · fragment shader: gradiente, astros y nubes ─────────────
#include <common>
#include ../includes/random.glsl
#include ../includes/noise.glsl
#include ../includes/sky.glsl

uniform float uTime;
uniform float uCloudCover;     // 0 despejado … 1 cubierto
uniform float uCloudScale;     // frecuencia del ruido en el plano de nubes
uniform vec2 uCloudWind;       // desplazamiento del plano de nubes (unidades/s)
uniform float uHaze;           // cuánto tapa el cielo la niebla (0 nada … 1 todo)
uniform vec3 uHazeColor;       // color de la niebla de la escena
uniform float uFlash;          // relámpago: 0 … ~1.5
uniform vec3 uFlashDirection;  // hacia dónde ha caído
uniform vec3 uCloudLit;        // color de la base de las nubes iluminada por la ciudad
uniform vec3 uCloudShadow;     // color de las zonas gruesas (no les llega la luz de abajo)
uniform float uCloudOpacity;
uniform float uDay;            // 0 noche (nubes iluminadas desde abajo) … 1 día (desde arriba)
uniform vec3 uSunColor;        // disco del sol (HDR)
uniform vec3 uMoon;            // hacia la luna
uniform float uMoonLight;      // 0 … 1
uniform float uStars;          // 0 … 1

// Estrellas: la esfera se corta en celdas y unas pocas (hash) llevan un punto
float stars(vec3 dir) {
    vec3 p = dir * 180.0;
    vec3 id = floor(p);
    float h = random(id.xy + id.z * 37.7);
    return smoothstep(0.32, 0.0, length(fract(p) - 0.5)) * step(0.9965, h) * (0.3 + 0.7 * fract(h * 7919.0));
}

varying vec3 vDirection;

void main() {
    vec3 dir = normalize(vDirection);
    vec3 sky = skyGradient(dir);

    // Astros: van detrás de las nubes. Con intensidad 0 no cambian nada
    float above = smoothstep(-0.01, 0.01, dir.y);
    float sunDot = dot(dir, uSun);
    sky += uSunColor * smoothstep(0.99988, 0.99993, sunDot) * above;
    if (uStars > 0.0) sky += vec3(0.75, 0.85, 1.0) * stars(dir) * uStars * smoothstep(0.03, 0.35, dir.y);
    if (uMoonLight > 0.0) {
        float disc = smoothstep(0.99991, 0.99994, dot(dir, uMoon));
        float maria = 0.65 + 0.5 * valueNoise(dir.xz * 260.0);
        sky += vec3(0.8, 0.86, 1.0) * uMoonLight * (disc * maria * 1.6 + 0.05 * pow(max(dot(dir, uMoon), 0.0), 400.0));
    }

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
        // De día la luz viene de arriba y no depende de la ciudad.
        float glow = mix(mix(1.0, 0.35, smoothstep(0.0, 0.6, up)), 1.0, uDay);
        vec3 cloud = mix(uCloudLit * glow, uCloudShadow, smoothstep(0.55, 1.0, density));
        cloud += uGlow * 0.6 * pow(max(sunDot, 0.0), 6.0); // borde encendido del lado del sol

        // Junto al horizonte las nubes se funden con la neblina (y el ruido se comprime: aliasing)
        float horizonFade = smoothstep(0.02, 0.2, up);
        sky = mix(sky, cloud, density * uCloudOpacity * horizonFade);
        // Relámpago: ilumina las nubes por dentro, sobre todo cerca del rayo
        float near = pow(max(dot(dir, uFlashDirection), 0.0), 3.0);
        sky += vec3(0.32, 0.37, 0.55) * uFlash * (0.12 + 0.9 * near) * (0.35 + density);
    }

    // La niebla de la escena no llega a la cúpula: sin esto, los edificios se perderían contra un cielo nítido
    sky = mix(sky, uHazeColor * (1.0 + uFlash), uHaze * (1.0 - 0.45 * smoothstep(0.1, 1.0, up)));

    gl_FragColor = vec4(sky, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
}
