/**
 * StreetGrid — trama urbana: genera las manzanas a partir de cityPlan.grid.
 *
 * Una manzana es una losa de acera elevada; los edificios se apoyan dentro,
 * retirados del borde el ancho de la acera (5 m frente a la avenida, 2.5 m en el resto).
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
                    blocks.push({ id: blocks.length, side, ix, iz, rect: [x0, z0, x1, z1], facesAvenue: ix === 0 })
                })
            })
        }

        const outerX = columns.at(-1)[1]
        return {
            blocks,
            avenue: { x0: -g.avenueRoad / 2, x1: g.avenueRoad / 2, z0: g.farRows.farZ, z1: g.nearRows.at(-1)[1] },
            bounds: { minX: -outerX, maxX: outerX, minZ: g.farRows.farZ, maxZ: g.nearRows.at(-1)[1] }
        }
    }

    /** [distancia interior, distancia exterior] de cada columna respecto al eje de la avenida. */
    #columns() {
        const g = this.grid
        let inner = g.avenueRoad / 2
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
