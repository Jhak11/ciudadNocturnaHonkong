/**
 * Caras de un edificio en planta: la normal hacia fuera, el giro y cómo recorrerlas.
 * Lo comparten los planificadores que cuelgan piezas en una fachada. Datos puros, sin Three.js.
 */

// Cara → normal hacia fuera y giro: la cara +Z de un elemento de la biblioteca mira a la normal
export const FACES = {
    '+x': { normal: [1, 0], rotY: Math.PI / 2, facing: 'x' },
    '-x': { normal: [-1, 0], rotY: -Math.PI / 2, facing: '-x' },
    '+z': { normal: [0, 1], rotY: 0, facing: 'z' },
    '-z': { normal: [0, -1], rotY: Math.PI, facing: '-z' }
}

/** Recorrido de una cara de una masa: inicio, dirección a lo largo y longitud. */
export function faceLine([x0, z0, x1, z1], face) {
    if (face === '+x') return { origin: [x1, z0], along: [0, 1], length: z1 - z0 }
    if (face === '-x') return { origin: [x0, z1], along: [0, -1], length: z1 - z0 }
    if (face === '+z') return { origin: [x1, z1], along: [-1, 0], length: x1 - x0 }
    return { origin: [x0, z0], along: [1, 0], length: x1 - x0 }
}

/** Punto de la cara: t metros a lo largo, `out` metros hacia fuera. */
export function pointOn(line, face, t, out) {
    const n = FACES[face].normal
    return [line.origin[0] + line.along[0] * t + n[0] * out, line.origin[1] + line.along[1] * t + n[1] * out]
}
