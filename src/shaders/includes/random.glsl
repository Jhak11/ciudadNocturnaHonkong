// random(p): número pseudoaleatorio en [0, 1) a partir de un punto 2D.
// Es un "hash": misma entrada → misma salida, pero entradas vecinas dan salidas sin relación.
// Variante "hash12" de Dave Hoskins: sin sin(), así que da lo mismo en todas las GPU
// (el clásico fract(sin(dot(p, …)) * 43758.5) pierde precisión en algunos móviles).
float random(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}
