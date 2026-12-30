import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/**
 * Ayudas para construir la geometría de las piezas con primitivas. Las comparten PropLibrary (calle)
 * y BuildingProps (fachadas y azoteas).
 */

export const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z)

export const cylinder = (rTop, rBottom, h, segments, x = 0, y = 0, z = 0) => new THREE.CylinderGeometry(rTop, rBottom, h, segments).translate(x, y, z)

/** Fusiona y libera las piezas sueltas. */
export function merge(list) {
    const merged = mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)))
    list.forEach((g) => g.dispose())
    return merged
}

/**
 * @param tint  'color'  → color de la instancia (pintura, toldo, escaparate × glow)
 *              'lights' → intensidad de los faros de la instancia (apagados / encendidos)
 */
export const part = (name, geometry, material, castShadow = false, tint = null) => ({ name, geometry, material, castShadow, tint })

/** Pone colores por vértice a una geometría (para las partes con vertexColors). */
export function paint(geometry, [r, g, b]) {
    const g2 = geometry.index ? geometry.toNonIndexed() : geometry
    if (g2 !== geometry) geometry.dispose()
    const n = g2.attributes.position.count
    g2.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [r, g, b]).flat(), 3))
    return g2
}

/** Como paint, con un color hex: para las partes con el material `matte` o `foliage`. */
export const tone = (geometry, hex) => paint(geometry, new THREE.Color(hex).toArray())
