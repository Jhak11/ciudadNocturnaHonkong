// ── Neón · declaraciones del fragment shader ───────────────────────
#include ../includes/random.glsl

uniform float uTime;
uniform float uEnergy;       // brillo de todos los letreros según la hora
uniform float uSeed;         // cada letrero falla a su ritmo
uniform float uFlickerMode;  // 0 estable · 1 zumbido · 2 averiado
uniform float uSegments;     // segmentos (caracteres) que pueden fallar por separado
uniform float uSegmentAxis;  // 0: segmentos a lo ancho (texto horizontal) · 1: a lo alto (vertical)

// Multiplicador de brillo del letrero en este fragmento.
float neonFlicker(vec2 uv) {
    if (uFlickerMode < 0.5) return 1.0;
    // Zumbido: oscilación leve del brillo (el balasto del tubo no es perfecto)
    float hum = 0.94 + 0.06 * sin(uTime * 7.0 + uSeed * 13.0);
    if (uFlickerMode < 1.5) return hum;

    // Averiado: el tiempo se divide en pasos de 1/12 s; en cada paso, cada segmento tira un
    // dado. Solo la mitad de los segmentos están "tocados", y fallan ~8 % de los pasos.
    float axis = mix(uv.x, 1.0 - uv.y, uSegmentAxis);
    float segment = floor(axis * uSegments);
    float step12 = floor(uTime * 12.0);
    float faulty = step(0.5, random(vec2(segment, uSeed)));
    float off = step(0.92, random(vec2(segment + uSeed * 7.0, step12)));
    return hum * (1.0 - 0.85 * faulty * off);
}
