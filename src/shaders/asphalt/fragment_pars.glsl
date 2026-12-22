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

#include ../includes/ripples.glsl
