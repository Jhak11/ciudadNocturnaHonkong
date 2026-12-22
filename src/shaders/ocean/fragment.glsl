// ── Mar · fragment shader ───────────────────────────────────────────
#include <common>
#include <fog_pars_fragment>
#include ../includes/random.glsl
#include ../includes/noise.glsl
#include ./waves.glsl
#include ../includes/ripples.glsl

uniform sampler2D tDiffuse;    // escena reflejada (HDR, con mipmaps)
uniform vec2 uReflectSize;     // tamaño de esa textura (px)
uniform sampler2D uRipples;    // rizado del viento: pendiente x, pendiente z, altura, pendiente²
uniform float uChop;           // intensidad del rizado
uniform float uDistortion;     // cuánto desvían las olas el reflejo (1 = físico)
uniform float uReflectance;    // escala del reflejo
uniform float uLights;         // refuerzo de lo luminoso: en la escena las luces contrastan menos que en la realidad
uniform vec3 uDeep;            // luz que sale del agua profunda
uniform vec3 uScatter;         // luz dispersada en las crestas y junto a la orilla
uniform vec3 uFoamColor;
uniform float uFoam;
uniform float uRain;
uniform vec2 uFocal;           // projectionMatrix[0][0] y [1][1]: ángulo → pantalla

varying vec3 vWorld;
varying vec2 vRest;
varying vec4 vReflect;

vec2 gSlope;
float gVariance;

// Tres copias del mismo rizado a escalas y velocidades distintas: no se aprecia la repetición.
// La varianza sale de los mipmaps: E[s²] − E[s]² es justo el detalle que se ha promediado (LEAN).
void addRipples(vec2 p, float size, vec2 velocity, float amount) {
    vec4 r = texture2D(uRipples, (p + velocity * uTime) / size);
    gSlope += r.xy * amount;
    gVariance += max(r.a - dot(r.xy, r.xy), 0.0) * amount * amount;
}

void main() {
    vec2 coast = coastAt(vRest);
    float shoreDistance = coast.r * 64.0;
    vec3 toCamera = cameraPosition - vWorld;
    float distanceToCamera = length(toCamera);
    vec3 V = toCamera / distanceToCamera;
    float footprint = length(fwidth(vRest)) * 0.7;

    // 1. Superficie: oleaje + rizado + gotas de lluvia
    float height = 0.0;
    gVariance = 0.0008;
    gSlope = gerstnerSlope(vRest, coast, footprint, height, gVariance);
    float gust = 0.55 + 0.9 * valueNoise(vRest * 0.011 + uTime * 0.02); // rachas: manchas lisas y rizadas
    float chop = uChop * gust * mix(0.7, 1.15, coast.g);
    addRipples(vRest, 47.0, vec2(1.9, -1.1), chop * 0.55);
    addRipples(vRest.yx, 17.3, vec2(-0.9, 1.2), chop * 0.6);
    addRipples(vRest, 5.9, vec2(0.45, 0.6), chop * 0.5);
    float rainFade = uRain * (1.0 - smoothstep(0.02, 0.07, footprint));
    if (rainFade > 0.0) gSlope += rippleSlope(vRest) * 0.22 * rainFade;
    vec3 N = normalize(vec3(-gSlope.x, 1.0, -gSlope.y));

    // 2. Fresnel promediado sobre la rugosidad (Bruneton 2010): de lejos, un mar rizado refleja
    //    MENOS que un espejo, porque casi todas las caras visibles miran hacia la cámara
    float sigma = sqrt(gVariance);
    float cosV = clamp(dot(N, V), 0.02, 1.0);
    float fresnel = 0.02 + 0.98 * pow(1.0 - cosV, 5.0 * exp(-2.69 * sigma)) / (1.0 + 22.7 * pow(sigma, 1.5));

    // 3. Reflejo. Una pendiente s desvía el rayo 2·s: arriba y abajo por completo, a los lados solo
    //    en proporción a la elevación. De ahí las columnas de luz verticales sobre el agua.
    vec2 away = normalize(-V.xz + 1e-5);
    float along = dot(gSlope, away);
    float across = dot(gSlope, vec2(-away.y, away.x));
    vec2 focal = 0.5 * vec2(uFocal.x, uFocal.y);
    vec2 bend = vec2(2.0 * across * max(V.y, 0.03), 2.0 * along) * focal * uDistortion;
    bend = clamp(bend, -0.3, 0.3);
    vec2 uv = vReflect.xy / vReflect.w + bend;
    // Lo que no se resuelve como ola ensancha la columna: varias muestras en vertical
    float spread = min(2.0 * sigma * focal.y * uDistortion, 0.22);
    float jitter = random(gl_FragCoord.xy) - 0.5;
    float lod = log2(max(spread * uReflectSize.y / 7.0, 1.0));
    vec3 reflected = vec3(0.0);
    float total = 0.0;
    for (int i = -4; i <= 4; i++) {
        float t = (float(i) + jitter * 0.6) / 4.0;
        float weight = exp(-2.0 * t * t);
        vec2 tap = uv + vec2(t * spread * max(V.y, 0.03) * 0.4, t * spread);
        // Recorte de picos: un farol de un píxel no debe producir chispas sueltas
        vec3 light = min(textureLod(tDiffuse, clamp(tap, 0.002, 0.998), lod).rgb, vec3(14.0));
        float peak = max(light.r, max(light.g, light.b));
        reflected += light * (1.0 + uLights * smoothstep(0.12, 0.5, peak)) * weight;
        total += weight;
    }
    reflected *= uReflectance / total;

    // 4. Luz que sale del agua: más en las crestas y en la orilla (menos fondo, luz de la ciudad)
    float crest = smoothstep(-0.1, 1.1, height);
    vec3 water = uDeep + uScatter * (crest * 0.5 + 0.5 * exp(-shoreDistance / 14.0));
    vec3 color = mix(water, reflected, clamp(fresnel, 0.0, 1.0));

    // 5. Espuma: orla que va y viene en los bordes y borreguillos en las crestas de mar abierto
    float pattern = fbm(vRest * 0.9 + gSlope * 1.5 + vec2(uTime * 0.12, -uTime * 0.08));
    float reach = mix(1.1, 5.5, coast.g) * (0.75 + 0.35 * sin(uTime * 0.7 + valueNoise(vRest * 0.07) * 6.28));
    float edge = 1.0 - smoothstep(0.0, reach, shoreDistance);
    float caps = coast.g * smoothstep(0.8, 1.6, height + 1.4 * (valueNoise(vRest * 0.03 + uTime * 0.05) - 0.5));
    float detail = 1.0 - smoothstep(0.4, 2.0, footprint); // de lejos la espuma es un tono medio
    float foam = max(edge, caps * 0.8);
    foam *= mix(0.4, smoothstep(0.62 - 0.3 * foam, 0.78, pattern + 0.12), detail) * uFoam;
    color = mix(color, uFoamColor, clamp(foam, 0.0, 0.85));

    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
}
