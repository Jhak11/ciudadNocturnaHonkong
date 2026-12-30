/**
 * StreetNetwork — las calles secundarias como datos: tramos y cruces.
 *
 * En la ciudad una calle no existe como objeto: es el hueco entre dos manzanas. Aquí se recorren esos
 * huecos y se les pone nombre, para que otros (SideStreetPlanner) puedan vestirlos. La avenida queda
 * fuera: es más ancha que `maxWidth` y tiene su propio planificador.
 *
 *   tramo  { axis, at, width, from, to, index }   un hueco con manzana a los dos lados
 *            axis: 'x' | 'z', hacia dónde corre · at: su eje · from…to: de esquina a esquina
 *   cruce  { x, z, w, d, index }                    donde se cortan dos calles (w en x, d en z)
 *
 * Datos puros, sin Three.js.
 */
export default class StreetNetwork {
    /** @param {{ rect: number[] }[]} blocks  manzanas [x0, z0, x1, z1] */
    constructor(blocks, maxWidth = 20) {
        this.maxWidth = maxWidth
        this.columns = StreetNetwork.#intervals(blocks, 0, 2)
        this.rows = StreetNetwork.#intervals(blocks, 1, 3)
        this.built = new Set(blocks.map(({ rect: [x0, z0] }) => StreetNetwork.#key(x0, z0)))
    }

    static #key = (x, z) => `${x.toFixed(1)}|${z.toFixed(1)}`

    /** Intervalos distintos que ocupan las manzanas en un eje, en orden. */
    static #intervals(blocks, a, b) {
        const unique = new Map(blocks.map(({ rect }) => [rect[a].toFixed(1), [rect[a], rect[b]]]))
        return [...unique.values()].sort((p, q) => p[0] - q[0])
    }

    #has = (column, row) => this.built.has(StreetNetwork.#key(column[0], row[0]))

    /** Huecos entre intervalos consecutivos que tienen ancho de calle. */
    #gaps(intervals) {
        return intervals.slice(1).map((next, i) => ({ before: intervals[i], after: next, at: (intervals[i][1] + next[0]) / 2, width: next[0] - intervals[i][1] })).filter(({ width }) => width > 0 && width <= this.maxWidth)
    }

    generate() {
        const alongZ = this.#gaps(this.columns)
        const alongX = this.#gaps(this.rows)
        const segments = []
        const crossings = []
        for (const { before, after, at, width } of alongZ)
            this.rows.forEach((row, index) => {
                if (this.#has(before, row) && this.#has(after, row)) segments.push({ axis: 'z', at, width, from: row[0], to: row[1], index })
            })
        for (const { before, after, at, width } of alongX)
            this.columns.forEach((column, index) => {
                if (this.#has(column, before) && this.#has(column, after)) segments.push({ axis: 'x', at, width, from: column[0], to: column[1], index })
            })
        alongZ.forEach((street, i) =>
            alongX.forEach((other, j) => {
                const corners = [street.before, street.after].flatMap((column) => [other.before, other.after].map((row) => this.#has(column, row)))
                if (corners.every(Boolean)) crossings.push({ x: street.at, z: other.at, w: street.width, d: other.width, index: i + j })
            })
        )
        return { segments, crossings }
    }
}
