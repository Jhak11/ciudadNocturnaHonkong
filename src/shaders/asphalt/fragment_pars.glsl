// ── Asfalto mojado · declaraciones del fragment shader ──────────────
#include ../includes/random.glsl
#include ../includes/noise.glsl

uniform float uWetness;      // 0 seco … 1 recién llovido (compartido por todas las superficies)
uniform float uPuddleScale;  // frecuencia de los charcos (1/m): 0.08 → manchas de ~12 m
uniform float uWetAmount;    // cuánto se moja ESTA superficie (acera < calzada)
uniform float uPuddleAmount; // proporción de superficie con charco
uniform float uBumpStrength; // relieve del grano del asfalto
uniform float uTime;
uniform float uRipples;      // intensidad de las ondas de las gotas en los charcos (0 = sin lluvia)
varying vec3 vWetPosition;

float gWet;
float gPuddle;

// Grano del asfalto: irregularidades de ~12 cm (frecuencia 8/m). Altura → pendiente por
// diferencias finitas: (h(p + e) − h(p − e)) / 2e. La altura del ruido es 0–1 "por celda":
// se escala por 1/frecuencia para que la pendiente sea de un relieve de pocos milímetros.
const float GRAIN = 8.0;
vec2 asphaltSlope(vec2 p) {
    float e = 0.5 / GRAIN;
    float hx = valueNoise((p + vec2(e, 0.0)) * GRAIN) - valueNoise((p - vec2(e, 0.0)) * GRAIN);
    float hz = valueNoise((p + vec2(0.0, e)) * GRAIN) - valueNoise((p - vec2(0.0, e)) * GRAIN);
    return vec2(hx, hz) / (2.0 * e * GRAIN);
}

// Ondas de las gotas en los charcos (Fase 9). El suelo se divide en celdas de RIPPLE_CELL m; en cada
// celda cae una gota por ciclo, en un punto y un instante aleatorios (hash de la celda). La onda es
// un anillo que se expande: sin(k·(r − v·t)), atenuado con la edad. Se devuelve su pendiente (para la
// normal): se miran las 4 celdas vecinas para que los anillos crucen los bordes de celda.
const float RIPPLE_CELL = 0.6;
vec2 rippleSlope(vec2 p) {
    vec2 slope = vec2(0.0);
    vec2 cell = floor(p / RIPPLE_CELL);
    for (int i = -1; i <= 0; i++)
    for (int j = -1; j <= 0; j++) {
        vec2 c = cell + vec2(float(i), float(j)) + step(0.5, fract(p / RIPPLE_CELL));
        float h = random(c);
        vec2 center = (c + vec2(random(c + 17.0), random(c + 31.0))) * RIPPLE_CELL;
        float age = fract(uTime * 0.9 + h);            // 0 → 1 en ~1.1 s
        vec2 d = p - center;
        float r = length(d);
        float ring = r - age * 0.45;                   // el anillo avanza 0.45 m por ciclo
        float wave = cos(ring * 40.0) * exp(-ring * ring * 300.0) * (1.0 - age) * (1.0 - age);
        slope += wave * d / max(r, 1e-3);
    }
    return slope;
}
