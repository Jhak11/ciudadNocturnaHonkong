/**
 * StreetGrid — trama urbana: genera las manzanas a partir de cityPlan.grid.
 *
 * La calzada de la avenida es la suma de sus bandas (carriles, medianas, bahía),
 * centrada en x = 0. Una manzana es una losa de acera elevada; los edificios se
 * apoyan dentro, retirados del borde el ancho de la acera (la acera que da a la
 * avenida es distinta a cada lado; 2.5 m en las calles secundarias).
 * Las calles son el hueco entre manzanas (el asfalto es un único plano).
 */
export default class StreetGrid {
    constructor(grid) {
        this.grid = grid
    }

    generate() {
        const g = this.grid
        const rows = [...g.nearRows, ...this.#farRows()]
        const columns = this.#columns()

        const blocks = []
        for (const side of [-1, 1]) {
            columns.forEach(([inner, outer], ix) => {
                // Lado izquierdo (side = -1): x negativo
                const x0 = side < 0 ? -outer : inner
                const x1 = side < 0 ? -inner : outer
                rows.forEach(([z0, z1], iz) => {
                    const facesAvenue = ix === 0
                    const avenueSidewalk = side < 0 ? g.avenue.sidewalkLeft : g.avenue.sidewalkRight
                    blocks.push({ id: blocks.length, side, ix, iz, rect: [x0, z0, x1, z1], facesAvenue, avenueSidewalk })
                })
            })
        }

        const outerX = columns.at(-1)[1]
        const half = this.roadWidth / 2
        return {
            blocks,
            rows, // franjas z de las manzanas: las medianas se cortan en los cruces
            avenue: { ...g.avenue, x0: -half, x1: half, z0: g.farRows.farZ, z1: g.nearRows.at(-1)[1], bands: this.#bands(-half) },
            bounds: { minX: -outerX, maxX: outerX, minZ: g.farRows.farZ, maxZ: g.nearRows.at(-1)[1] }
        }
    }

    /** Ancho de la calzada de la avenida = suma de sus bandas. */
    get roadWidth() {
        return this.grid.avenue.bands.reduce((sum, b) => sum + b.width, 0)
    }

    /** Añade a cada banda su posición x0/x1, de izquierda a derecha. */
    #bands(x) {
        return this.grid.avenue.bands.map((band) => {
            const placed = { ...band, x0: x, x1: x + band.width }
            x += band.width
            return placed
        })
    }

    /** [distancia interior, distancia exterior] de cada columna respecto al eje de la avenida. */
    #columns() {
        const g = this.grid
        let inner = this.roadWidth / 2
        return g.columns.map((width) => {
            const col = [inner, inner + width]
            inner += width + g.streetRoad
            return col
        })
    }

    /** Filas regulares desde la calle hero hacia el fondo. */
    #farRows() {
        const g = this.grid
        const rows = []
        let z1 = g.heroStreet.z0
        while (z1 - g.farRows.depth > g.farRows.farZ) {
            rows.push([z1 - g.farRows.depth, z1])
            z1 -= g.farRows.depth + g.streetRoad
        }
        return rows
    }
}
