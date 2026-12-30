import Random from '../../../utils/Random.js'
import StreetNetwork from '../../city/layout/StreetNetwork.js'

/**
 * SideStreetPlanner — viste las calles secundarias de toda la ciudad: calzada pintada, pasos de cebra,
 * asfalto con parches y farolas con su mancha de luz.
 *
 * Mismo contrato que StreetscapePlanner y WaterfrontPlanner (datos → datos, sin Three.js): sus
 * `placements`, `lamps` y `markings` se suman a los de la avenida.
 *
 * Poco y repartido, a propósito: la escena principal es la avenida y estas calles la acompañan. Un solo
 * paso por cruce (alternando la calle que atraviesa), farolas en una acera cada vez y nada de mobiliario.
 * No necesita rejilla de ocupación: cada cosa tiene su sitio a lo ancho de la calle.
 *
 * Coordenadas de calle: `s` a lo largo y `t` a lo ancho desde el eje. #point y #flat las pasan a mundo.
 */
export default class SideStreetPlanner {
    /**
     * @param {object} layout  resultado de CityPlanner (blocks, avenue)
     * @param {object} data    config/streetscape.js → sideStreets
     * @param {object} m       config/measurements.js
     * @param {number} seed
     */
    constructor(layout, data, m, seed) {
        this.network = new StreetNetwork(layout.blocks).generate()
        this.avenue = layout.avenue
        this.data = data
        this.m = m
        this.random = new Random(seed)
        this.placements = []
        this.lamps = []
        this.markings = []
    }

    generate() {
        for (const segment of this.network.segments) {
            const street = this.#clearOfAvenue(segment)
            this.#laneLines(street)
            this.#wear(street)
            this.#streetLamps(street)
        }
        for (const crossing of this.network.crossings) this.#crosswalk(crossing)
        const { placements, lamps, markings } = this
        return { placements, lamps, markings }
    }

    // ── Utilidades ────────────────────────────────────────────────────

    #point = ({ axis, at }, s, t) => (axis === 'z' ? [at + t, s] : [s, at + t])

    /** Rectángulo pintado: `long` a lo largo de la calle, `wide` a lo ancho. */
    #flat(material, street, s, t, long, wide) {
        const [x, z] = this.#point(street, s, t)
        const [w, d] = street.axis === 'z' ? [wide, long] : [long, wide]
        this.markings.push({ material, x, z, w, d, rotY: 0 })
    }

    /** Las bocacalles de la avenida ya las viste StreetscapePlanner: se empieza un poco más adentro. */
    #clearOfAvenue(street) {
        if (street.axis === 'z') return street
        const { avenueClear } = this.data
        const [west, east] = [this.avenue.x0 - avenueClear, this.avenue.x1 + avenueClear]
        const center = (street.from + street.to) / 2
        return center < 0 ? { ...street, to: Math.min(street.to, west) } : { ...street, from: Math.max(street.from, east) }
    }

    // ── Calzada ───────────────────────────────────────────────────────

    /** Eje discontinuo; en las calles anchas, también entre los carriles de cada sentido. */
    #laneLines(street) {
        const { dash, every, width, margin } = this.data.line
        const lanes = Math.floor(street.width / 2 / this.m.lane) // por sentido
        for (let lane = 1 - lanes; lane < lanes; lane++)
            for (let s = street.from + margin; s + dash <= street.to - margin; s += every) this.#flat('roadLine', street, s + dash / 2, (lane * street.width) / 2 / lanes, dash, width)
    }

    /** Tapas de alcantarilla y zanjas reparadas, dentro de un carril: nunca bajo una línea. */
    #wear(street) {
        const { patch, manhole } = this.data
        const r = this.random
        const lane = street.width / 4
        const spot = (long) => r.range(street.from + long / 2 + 1, street.to - long / 2 - 1)
        if (r.chance(patch.chance)) {
            const long = r.range(...patch.long)
            this.#flat('patch', street, spot(long), r.pick([-lane, lane]), long, r.range(...patch.wide))
        }
        if (r.chance(manhole.chance)) this.#flat('manhole', street, spot(manhole.size), r.pick([-lane, lane]) * 0.55, manhole.size, manhole.size)
    }

    // ── Cruces ────────────────────────────────────────────────────────

    /** Un paso por cruce, en el lado +z o +x, y la línea de detención de quien llega a él (se conduce por la izquierda). */
    #crosswalk({ x, z, w, d, index }) {
        const c = this.data.crosswalk
        const alongZ = index % 2 === 0
        const street = alongZ ? { axis: 'z', at: x } : { axis: 'x', at: z }
        const [width, corner] = alongZ ? [w, z + d / 2] : [d, x + w / 2]
        const s = corner + c.gap + c.width / 2
        for (let t = -width / 2 + 0.5; t < width / 2; t += 1) this.#flat('crosswalk', street, s, t, c.width, 0.5)
        const left = alongZ ? -1 : 1
        this.#flat('roadLine', street, s + c.width / 2 + c.stop.gap, (left * width) / 4, c.stop.width, width / 2 - 0.4)
    }

    // ── Farolas ───────────────────────────────────────────────────────

    /** Repartidas por el tramo y alternando de acera. */
    #streetLamps(street) {
        const { spacing, setback, pool } = this.data.lamps
        const { arm, height } = this.m.props.lamp
        const count = Math.round((street.to - street.from) / spacing)
        const step = (street.to - street.from) / count
        for (let i = 0; i < count; i++) {
            const side = (i + street.index) % 2 ? 1 : -1
            const s = street.from + step * (i + 0.5)
            const edge = street.width / 2
            const [x, z] = this.#point(street, s, side * (edge + setback))
            const [hx, hz] = this.#point(street, s, side * (edge + setback - arm)) // la cabeza, sobre la calzada
            // El brazo va por +X local: (cos θ, −sin θ) en planta
            const rotY = Math.atan2(-(hz - z), hx - x)
            this.#put('lamp', x, z, rotY)
            this.#put('lightPool', hx, hz, 0, { scale: [pool.radius, 1, pool.radius], color: pool.color, glow: pool.glow })
            this.lamps.push([hx, height - 0.3, hz])
        }
    }

    #put(type, x, z, rotY, extra = {}) {
        this.placements.push({ type, x, y: this.m.curb, z, rotY, label: 'Calles', ...extra })
    }
}
