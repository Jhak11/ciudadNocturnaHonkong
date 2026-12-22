// Ruido de valor ("value noise") y fBm. Requiere random() (includes/random.glsl).
//
// valueNoise: un valor aleatorio en cada esquina de una cuadrícula entera, interpolado suavemente
// entre ellas (curva 3f² − 2f³: derivada 0 en las esquinas → sin aristas visibles).
// Es continuo: puntos cercanos dan valores parecidos, a diferencia de random().
float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = random(i);
    float b = random(i + vec2(1.0, 0.0));
    float c = random(i + vec2(0.0, 1.0));
    float d = random(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

// fBm (fractal Brownian motion): suma de "octavas" de ruido, cada una al doble de frecuencia
// y la mitad de amplitud. Formas grandes con detalle pequeño encima: charcos, nubes, manchas.
// Resultado ≈ [0, 1], centrado en 0.5.
float fbm(vec2 p) {
    float sum = 0.0;
    float amplitude = 0.5;
    for (int i = 0; i < 5; i++) {
        sum += amplitude * valueNoise(p);
        p = p * 2.03 + 17.1; // el desplazamiento evita que las octavas se alineen en el origen
        amplitude *= 0.5;
    }
    return sum / 0.96875; // normaliza (suma de amplitudes 0.5 + 0.25 + … = 0.96875)
}
