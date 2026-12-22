/**
 * Occupancy — rejilla de ocupación de la escena principal (sprint D1).
 *
 * Cada celda (0.5 m) guarda una máscara de bits con lo que la ocupa. Un elemento se coloca solo si
 * las celdas de su huella no tienen ninguno de los bits que lo bloquean. Así, por ejemplo, una
 * barandilla se corta en los pasos de cebra pero pasa junto a una farola, y un banco no se pone
 * encima de nada. Fuera de la rejilla (lejos de la escena) todo se considera libre.
 *
 * Datos puros: sin Three.js.
 */
export const LAYER = {
    FEET: 1, // pies del Jaeger y del Kaiju
    CROSSWALK: 2, // pasos de cebra y su margen en la acera
    PROP: 4, // mobiliario
    RAILING: 8, // barandillas
    RESERVED: 16 // marquesina de la parada y otras piezas de la avenida
}

export default class Occupancy {
    constructor([x0, z0, x1, z1], cell = 0.5) {
        this.x0 = x0
        this.z0 = z0
        this.cell = cell
        this.cols = Math.ceil((x1 - x0) / cell)
        this.rows = Math.ceil((z1 - z0) / cell)
        this.grid = new Uint8Array(this.cols * this.rows)
    }

    /** Huella [x0, z0, x1, z1] de un elemento de w × d centrado en (x, z) y girado rotY. */
    static footprint(x, z, [w, d], rotY = 0) {
        const c = Math.abs(Math.cos(rotY))
        const s = Math.abs(Math.sin(rotY))
        const hw = (w * c + d * s) / 2
        const hd = (w * s + d * c) / 2
        return [x - hw, z - hd, x + hw, z + hd]
    }

    #cells([rx0, rz0, rx1, rz1]) {
        const i0 = Math.max(0, Math.floor((rx0 - this.x0) / this.cell))
        const i1 = Math.min(this.cols - 1, Math.floor((rx1 - this.x0) / this.cell))
        const j0 = Math.max(0, Math.floor((rz0 - this.z0) / this.cell))
        const j1 = Math.min(this.rows - 1, Math.floor((rz1 - this.z0) / this.cell))
        return { i0, i1, j0, j1 }
    }

    isFree(rect, mask) {
        const { i0, i1, j0, j1 } = this.#cells(rect)
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (this.grid[j * this.cols + i] & mask) return false
        return true
    }

    mark(rect, layer) {
        const { i0, i1, j0, j1 } = this.#cells(rect)
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) this.grid[j * this.cols + i] |= layer
    }

    markCircle(x, z, radius, layer) {
        const { i0, i1, j0, j1 } = this.#cells([x - radius, z - radius, x + radius, z + radius])
        for (let j = j0; j <= j1; j++)
            for (let i = i0; i <= i1; i++) {
                const cx = this.x0 + (i + 0.5) * this.cell - x
                const cz = this.z0 + (j + 0.5) * this.cell - z
                if (cx * cx + cz * cz <= radius * radius) this.grid[j * this.cols + i] |= layer
            }
    }

    /** Coloca si está libre de `mask` y marca `layer`. Devuelve si se pudo. */
    tryPlace(rect, mask, layer) {
        if (!this.isFree(rect, mask)) return false
        if (layer) this.mark(rect, layer)
        return true
    }
}
