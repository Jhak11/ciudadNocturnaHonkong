/**
 * Utilidades para rectángulos en planta [x0, z0, x1, z1] (x0 < x1, z0 < z1).
 * Funciones puras: se usan en el layout, que no depende de Three.js.
 */
export const rectWidth = (r) => r[2] - r[0]
export const rectDepth = (r) => r[3] - r[1]
export const rectCenter = (r) => [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2]

/** Encoge el rectángulo: un número para todos los lados o [oeste, sur, este, norte]. */
export function insetRect(r, inset) {
    const [w, s, e, n] = Array.isArray(inset) ? inset : [inset, inset, inset, inset]
    return [r[0] + w, r[1] + s, r[2] - e, r[3] - n]
}

/** Rectángulo de tamaño (w, d) centrado en (cx, cz). */
export const rectFromCenter = (cx, cz, w, d) => [cx - w / 2, cz - d / 2, cx + w / 2, cz + d / 2]

export const rectsOverlap = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]

/** ¿El rectángulo toca el círculo? (punto del rectángulo más cercano al centro) */
export function rectTouchesCircle(r, cx, cz, radius) {
    const nx = Math.max(r[0], Math.min(cx, r[2]))
    const nz = Math.max(r[1], Math.min(cz, r[3]))
    return (nx - cx) ** 2 + (nz - cz) ** 2 < radius ** 2
}
