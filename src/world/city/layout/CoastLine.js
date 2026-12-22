import { arcLengths, subPolyline } from '../../../utils/polyline.js'

/**
 * CoastLine — la costa a partir de cityPlan.coast: dónde acaba la tierra y con qué borde.
 *
 *   land    → polígono de tierra firme (Street recorta con él el asfalto)
 *   runs    → tramos de orilla de oeste a este { edge: 'promenade' | 'quay' | 'rocks', points }
 *   parapet → tramos del pretil del paseo, con huecos en el arranque de los muelles
 *   el resto (piers, breakwaters, islands, hills, ports, shelter, wheel, lighthouse) → tal cual
 *
 * Datos puros, sin Three.js: se comprueba en Node con tools/coast-report.mjs.
 */
export default class CoastLine {
    constructor(plan) {
        this.plan = plan
    }

    generate() {
        const { shore, inlandZ, ...elements } = this.plan
        // El último punto de un tramo es el primero del siguiente
        const line = shore.flatMap((run, i) => (i ? run.points.slice(1) : run.points))
        return {
            ...elements,
            land: [...line, [line.at(-1)[0], inlandZ], [line[0][0], inlandZ]],
            runs: shore,
            parapet: shore.filter((run) => run.edge === 'promenade').flatMap((run) => this.#openAtPiers(run.points, elements.piers))
        }
    }

    /** Corta la polilínea donde arranca cada muelle (los muelles nacen en un tramo recto en X). */
    #openAtPiers(points, piers) {
        const lengths = arcLengths(points)
        const gaps = []
        for (const { rect: [x0, z0, x1] } of piers) {
            const i = points.findIndex((p, k) => k && p[1] === z0 && points[k - 1][1] === z0 && points[k - 1][0] <= x0 && p[0] >= x1)
            if (i > 0) gaps.push([lengths[i - 1] + x0 - points[i - 1][0], lengths[i - 1] + x1 - points[i - 1][0]])
        }
        gaps.sort((a, b) => a[0] - b[0])

        const pieces = []
        let start = 0
        for (const [s0, s1] of [...gaps, [lengths.at(-1)]]) {
            if (s0 > start) pieces.push(subPolyline(points, start, s0))
            start = s1
        }
        return pieces
    }
}
