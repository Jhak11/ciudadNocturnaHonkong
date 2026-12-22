// Ondas de lluvia sobre el agua (charcos y mar). Requiere random() y el uniform uTime.
//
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
