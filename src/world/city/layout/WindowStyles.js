import config from '../../../config/config.js'
import WindowTypology from './WindowTypology.js'

const NEAR = 20 // m entre fachadas: hasta el otro lado de una calle

/**
 * WindowStyles — reparte las tipologías de ventana entre los edificios procedurales.
 *
 * Datos puros. Cada edificio recorre la lista de su clase (config.facades.styles) desde un punto que sale
 * del hash de su nombre y se queda con la primera tipología que no use ningún vecino. Así dos fachadas
 * que se ven juntas no comparten ventana, y no se gasta azar de la ciudad: ningún edificio se mueve.
 *
 * Deja el resultado en `spec.typology`: la tipología con SU ancho de módulo y SU marco. Los edificios
 * hechos a mano (hero) y los que fijan `windows` en cityPlan no se tocan.
 */
export default class WindowStyles {
    static assign(buildings) {
        const { styles, windows, frames, bayVariation } = config.facades
        const placed = []
        for (const spec of buildings) {
            if (spec.zone === 'hero') continue
            const hash = (salt) => WindowTypology.hash(spec.name + salt)
            const top = Math.max(...spec.masses.map((mass) => mass.y + mass.height))
            const list = WindowTypology.isOffice(spec) ? styles.office : top < styles.lowRise ? styles.low : styles.high
            const { rect } = spec.masses[0]
            const used = new Set(placed.filter((other) => WindowStyles.#gap(rect, other.rect) < NEAR).map((other) => other.key))

            const start = Math.floor(hash('ventana') * list.length)
            const order = list.map((_, i) => list[(start + i) % list.length])
            const key = order.find((name) => !used.has(name)) ?? order[0]
            placed.push({ rect, key })

            const base = windows[key]
            spec.typology = {
                ...base,
                bay: base.bay * (1 + (hash('modulo') * 2 - 1) * bayVariation),
                frame: Math.floor(hash('marco') * frames.length)
            }
        }
    }

    /** Separación en planta entre dos rectángulos (0 si se tocan). */
    static #gap(a, b) {
        return Math.max(a[0] - b[2], b[0] - a[2], a[1] - b[3], b[1] - a[3], 0)
    }
}
