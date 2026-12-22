// Oleaje compartido por el vertex (desplazamiento) y el fragment shader (pendiente).
//
// Ola de Gerstner: cada punto del agua describe un círculo, así que se acerca a la cresta. El
// resultado son crestas afiladas y valles anchos, no una sinusoide.
// Requiere random() y valueNoise().
// Aguas profundas: ω² = g·k → las olas largas viajan más rápido que las cortas.
#define WAVES 6

uniform float uTime;
uniform vec4 uWaves[WAVES];     // dirección x, dirección z, longitud de onda (m), amplitud (m)
uniform sampler2D uCoastMap;    // r: distancia al obstáculo más cercano / 64 m · g: exposición al mar abierto
uniform vec4 uCoastBounds;      // x0, z0, 1/ancho, 1/fondo (m)
uniform float uSwell;           // escala global del oleaje

vec2 coastAt(vec2 p) {
    return texture2D(uCoastMap, clamp((p - uCoastBounds.xy) * uCoastBounds.zw, 0.0, 1.0)).rg;
}

// Las olas largas solo entran por la bocana: dentro del puerto quedan las cortas, y amansadas.
// Junto a un muro o a un casco la amplitud cae: el agua no lo atraviesa.
float waveAmplitude(vec4 w, vec2 coast) {
    float open = mix(0.12, 1.0, coast.g);
    float sheltered = mix(open, 1.0, 1.0 - smoothstep(10.0, 32.0, w.z)) * mix(0.55, 1.0, coast.g);
    return w.w * sheltered * uSwell * smoothstep(0.0, 0.2, coast.r + 0.05);
}

// Unas pocas olas perfectas forman una cuadrícula al cruzarse. En el mar viajan en grupos: x desvía la
// fase (crestas curvas) e y, z cambian la altura por zonas, alternando entre olas pares e impares.
vec3 waveGroups(vec2 p) {
    return vec3(
        (valueNoise(p * 0.009 + uTime * 0.01) - 0.5) * 9.0,
        0.35 + 1.3 * valueNoise(p * 0.017 - uTime * 0.03),
        0.35 + 1.3 * valueNoise(p * 0.023 + 31.7 + uTime * 0.025)
    );
}

float wavePhase(vec4 w, float k, vec2 p, vec3 groups, int i) {
    return k * dot(w.xy, p) - sqrt(9.81 * k) * uTime + groups.x * (1.0 + float(i) * 0.35);
}

vec3 gerstnerOffset(vec2 p, vec2 coast, float spacing) {
    vec3 offset = vec3(0.0);
    vec3 groups = waveGroups(p);
    for (int i = 0; i < WAVES; i++) {
        vec4 w = uWaves[i];
        float k = PI2 / w.z;
        float a = waveAmplitude(w, coast) * (i % 2 == 0 ? groups.y : groups.z) * (1.0 - smoothstep(0.2, 0.4, spacing / w.z));
        float phase = wavePhase(w, k, p, groups, i);
        offset += vec3(-w.x * a * sin(phase) * 0.8, a * cos(phase), -w.y * a * sin(phase) * 0.8);
    }
    return offset;
}

// Pendiente (∂h/∂x, ∂h/∂z) y altura. `footprint`: metros por píxel; lo que no cabe en un píxel
// no se puede ver como ola: su pendiente pasa a `variance` (agua más rugosa).
vec2 gerstnerSlope(vec2 p, vec2 coast, float footprint, inout float height, inout float variance) {
    vec2 slope = vec2(0.0);
    vec3 groups = waveGroups(p);
    for (int i = 0; i < WAVES; i++) {
        vec4 w = uWaves[i];
        float k = PI2 / w.z;
        float a = waveAmplitude(w, coast) * (i % 2 == 0 ? groups.y : groups.z);
        float phase = wavePhase(w, k, p, groups, i);
        float visible = 1.0 - smoothstep(0.08, 0.35, footprint / w.z);
        slope -= w.xy * a * k * sin(phase) * visible;
        height += a * cos(phase) * visible;
        variance += 0.5 * a * a * k * k * (1.0 - visible * visible);
    }
    return slope;
}
