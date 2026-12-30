// ── Interior de las ventanas ────────────────────────────────────────
uniform float uWindowDetail; // 1 con habitaciones (calidad alta) · 0 sin ellas

// Interior mapping: una habitación falsa detrás del vidrio. El rayo de la cámara entra por el punto de la
// ventana y se calcula contra qué cara de una caja choca primero. Al moverse, el fondo se desplaza como
// si hubiera profundidad, sin un solo triángulo. Devuelve cuánta luz llega de ahí (1 de media).
//   ray: dirección hacia dentro en ejes de fachada (derecha, arriba, adentro)
float roomLight(vec2 f, vec2 meters, vec3 ray, float seed, bool office) {
    float depth = office ? 9.0 : 3.0 + 2.0 * seed;
    vec3 p = vec3(f * meters, 0.0);
    ray = sign(ray + 1e-5) * max(abs(ray), 1e-4); // sin divisiones por cero
    vec3 wall = (step(0.0, ray) * vec3(meters, depth) - p) / ray;
    if (office) wall.x = 1e4; // planta diáfana: sin tabiques
    float t = min(wall.z, min(wall.x, wall.y));
    vec3 hit = p + ray * t;

    float tone = 0.95; // pared del fondo
    if (t == wall.y) tone = ray.y > 0.0 ? 1.15 : 0.5; // techo y suelo
    else if (t == wall.x) tone = 0.75;
    if (office) {
        // Luminarias en el techo, que se alejan en fila
        if (t == wall.y && ray.y > 0.0) tone += 1.2 * step(fract(hit.z / 2.2), 0.25);
        return tone * mix(1.15, 0.6, hit.z / depth);
    }
    // Un mueble contra el fondo, y la lámpara en el centro del techo
    float furniture = step(abs(hit.x - meters.x * (0.25 + 0.5 * seed)), 0.6) * step(hit.y, 0.9 + 1.1 * fract(seed * 7.0));
    if (t == wall.z) tone *= 1.0 - 0.6 * furniture;
    vec3 lamp = hit - vec3(meters.x * 0.5, meters.y - 0.4, depth * 0.45);
    return tone * (0.45 + 1.5 / (1.0 + 0.45 * dot(lamp, lamp)));
}

// Cortinas (viviendas, desde los lados) y estores (oficinas, desde arriba) a medio cerrar. 0–1
float windowCurtain(vec2 f, vec2 size, vec2 aa, float seed, bool office) {
    if (seed > 0.55) return 0.0; // casi la mitad no tiene
    float open = fract(seed * 13.7);
    if (office) return smoothstep(-aa.y, aa.y, f.y - mix(0.45, 0.85, open));
    float edge = size.x * 0.5 * mix(0.15, 0.85, open);
    return smoothstep(-aa.x, aa.x, abs(f.x - 0.5) - edge);
}
