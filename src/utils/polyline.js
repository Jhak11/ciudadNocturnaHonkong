/**
 * Utilidades para polilíneas en planta: listas de puntos [x, z].
 * Funciones puras (sin Three.js), como rect.js.
 *
 * Convención de la costa: se recorre de oeste a este con la tierra a la IZQUIERDA del avance (−Z)
 * y el mar a la DERECHA (+Z). Un desplazamiento positivo va hacia el mar; uno negativo, a tierra.
 */

/** Longitud acumulada en cada punto: [0, d1, d1 + d2, …]. */
export function arcLengths(points) {
    const lengths = [0]
    for (let i = 1; i < points.length; i++) {
        lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]))
    }
    return lengths
}

/**
 * Normal hacia la derecha del avance en cada punto. En los vértices interiores es la bisectriz
 * alargada (inglete): así una franja paralela conserva su ancho en las esquinas.
 */
export function miterNormals(points) {
    const normals = []
    for (let i = 1; i < points.length; i++) {
        const [dx, dz] = [points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]]
        const length = Math.hypot(dx, dz)
        normals.push([-dz / length, dx / length])
    }
    return points.map((_, i) => {
        const a = normals[Math.max(0, i - 1)]
        const b = normals[Math.min(normals.length - 1, i)]
        const k = 1 + a[0] * b[0] + a[1] * b[1]
        return [(a[0] + b[0]) / k, (a[1] + b[1]) / k]
    })
}

/** Tramo de la polilínea entre las longitudes s0 y s1. */
export function subPolyline(points, s0, s1) {
    const lengths = arcLengths(points)
    const at = (s) => {
        const i = Math.max(1, lengths.findIndex((l) => l >= s))
        const t = (s - lengths[i - 1]) / (lengths[i] - lengths[i - 1])
        return points[i - 1].map((v, k) => v + (points[i][k] - v) * t)
    }
    return [at(s0), ...points.filter((_, i) => lengths[i] > s0 && lengths[i] < s1), at(s1)]
}

/** Añade puntos intermedios para que ningún tramo supere `step` metros. */
export function subdivide(points, step) {
    const result = [points[0]]
    for (let i = 1; i < points.length; i++) {
        const [a, b] = [points[i - 1], points[i]]
        const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)
        for (let k = 1; k <= n; k++) result.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n])
    }
    return result
}

/** ¿El punto está dentro del polígono? (regla par-impar) */
export function pointInPolygon([x, z], polygon) {
    let inside = false
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
        const [xi, zi] = polygon[i]
        const [xj, zj] = polygon[j]
        if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside
    }
    return inside
}

/**
 * Puntos repartidos cada `spacing` metros, con la normal de su tramo (hacia el mar en la costa).
 * El reparto se centra: sobra lo mismo en los dos extremos.
 * @returns {{ x: number, z: number, nx: number, nz: number }[]}
 */
export function sampleAlong(points, spacing) {
    const lengths = arcLengths(points)
    const total = lengths.at(-1)
    const count = Math.floor(total / spacing)
    const samples = []
    for (let n = 0; n < count; n++) {
        const s = (total - (count - 1) * spacing) / 2 + n * spacing
        const i = Math.max(1, lengths.findIndex((l) => l >= s))
        const [a, b] = [points[i - 1], points[i]]
        const length = lengths[i] - lengths[i - 1]
        const t = (s - lengths[i - 1]) / length
        samples.push({ x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, nx: -(b[1] - a[1]) / length, nz: (b[0] - a[0]) / length })
    }
    return samples
}
