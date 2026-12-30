import Random from '../../../utils/Random.js'
import { rectWidth, rectDepth } from '../../../utils/rect.js'

/**
 * RoofForms — remata la azotea de un edificio de BuildingForms, para que no lleven todos la misma caja centrada.
 *
 *   hut      cuarto de máquinas, descentrado            tiered  dos cuerpos, uno sobre otro
 *   twin     dos casetas de distinta altura             plant   planta técnica ancha y baja (oficinas)
 *   terrace  pretil alrededor y una caseta pequeña      flat    solo pretil
 *
 * Va sobre la caja más alta y no pasa de la altura del remate original. Las azoteas de las alas más bajas
 * llevan a veces una caseta. Datos puros, sin Three.js.
 */
export default class RoofForms {
    /** @param {object} data  cityPlan.forms.roofs  @param {Random} rng */
    constructor(data, rng) {
        this.data = data
        this.rng = rng
    }

    /**
     * @param {object[]} body    cajas del edificio
     * @param {object} crown     remate original: su altura es el tope
     * @param {boolean} office
     */
    build(body, crown, office) {
        const { rng, data } = this
        const topOf = ({ y, height }) => y + height
        const highest = body.reduce((best, mass) => (topOf(mass) > topOf(best) ? mass : best))
        const roof = { rect: highest.rect, y: topOf(highest), limit: crown?.height ?? 3 }
        const kind = Random.weighted(data[office ? 'office' : 'homes'], rng.next())
        const pieces = this[`_${kind}`](roof)
        for (const mass of body) {
            const covered = body.some((other) => other !== mass && other.raised && topOf(other) > topOf(mass) && RoofForms.#overlap(mass.rect, other.rect))
            if (mass !== highest && !covered && rng.chance(data.wingHut)) pieces.push(this.#hut({ rect: mass.rect, y: topOf(mass), limit: 3 }, [0.25, 0.4]))
        }
        // `painted`: del color de la fachada y no gris. El pretil siempre; las casetas, según el edificio
        const painted = rng.chance(data.painted)
        return pieces.map(({ wall, ...piece }) => ({ role: 'crown', outline: false, painted: wall || painted, ...piece }))
    }

    static #overlap = (a, b) => a[0] < b[2] - 0.01 && a[2] > b[0] + 0.01 && a[1] < b[3] - 0.01 && a[3] > b[1] + 0.01

    /** Caja de tamaño y sitio al azar, a 0.8 m del borde como poco. `zone`: fracción [a, b] del lado largo. */
    #hut({ rect: [x0, z0, x1, z1], y, limit }, size, zone = [0, 1], share = 1) {
        const { rng } = this
        const [w, d] = [x1 - x0 - 1.6, z1 - z0 - 1.6]
        const alongX = w > d
        const [a, b] = zone
        const [sw, sd] = [w * (alongX ? b - a : 1), d * (alongX ? 1 : b - a)] // sitio disponible
        const [bw, bd] = [sw * rng.range(...size), sd * rng.range(...size)]
        const x = x0 + 0.8 + (alongX ? w * a : 0) + rng.next() * (sw - bw)
        const z = z0 + 0.8 + (alongX ? 0 : d * a) + rng.next() * (sd - bd)
        return { rect: [x, z, x + bw, z + bd], y, height: limit * share }
    }

    /** Pretil: cuatro muros finos. Los de z van entre los de x, para no solaparse en las esquinas. */
    #parapet({ rect: [x0, z0, x1, z1], y, limit }) {
        const [t, height] = [0.35, Math.min(1.2, limit)]
        return [[x0, z0, x1, z0 + t], [x0, z1 - t, x1, z1], [x0, z0 + t, x0 + t, z1 - t], [x1 - t, z0 + t, x1, z1 - t]].map((rect) => ({ rect, y, height, wall: true }))
    }

    _hut = (roof) => [this.#hut(roof, [0.35, 0.6])]
    _flat = (roof) => this.#parapet(roof)
    _terrace = (roof) => [...this.#parapet(roof), this.#hut(roof, [0.22, 0.38], [0, 1], 0.8)]
    _twin = (roof) => [this.#hut(roof, [0.5, 0.8], [0, 0.45], 0.7), this.#hut(roof, [0.5, 0.8], [0.55, 1])]

    _tiered(roof) {
        const lower = this.#hut(roof, [0.6, 0.8], [0, 1], 0.55)
        return [lower, this.#hut({ rect: lower.rect, y: lower.y + lower.height, limit: roof.limit }, [0.4, 0.6], [0, 1], 0.45)]
    }

    _plant(roof) {
        const { rect: [x0, z0, x1, z1], y, limit } = roof
        const inset = 0.08 * Math.min(rectWidth(roof.rect), rectDepth(roof.rect))
        return [{ rect: [x0 + inset, z0 + inset, x1 - inset, z1 - inset], y, height: limit * 0.6 }]
    }
}
