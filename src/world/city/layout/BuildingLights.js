import config from '../../../config/config.js'
import WindowTypology from './WindowTypology.js'

const STYLES = { edges: 1, crown: 2, bands: 3 }
const MOTIONS = { still: 0, breathe: 1, climb: 2, cycle: 3 }

/**
 * BuildingLights — con qué luz brilla cada edificio: color de sus ventanas y contorno LED.
 *
 * Datos puros, sin Three.js. Todo sale de un hash del NOMBRE del edificio, no del generador de azar de la
 * ciudad: añadir o quitar luces no mueve ni un edificio. `spec.light` y `spec.outline` (cityPlan) mandan.
 */
export default class BuildingLights {
    static #pick = (list, spec, salt) => list[Math.floor(WindowTypology.hash(spec.name + salt) * list.length)]

    /** @returns {{ color: string, level: number }}  color de la luz (hex) y brillo relativo */
    static windows(spec) {
        const { lights } = config.facades
        const office = spec.windows ? spec.windows === 'office' || spec.windows === 'curtain' : spec.zone !== 'hero' && WindowTypology.isOffice(spec)
        const [min, max] = lights.level
        return {
            color: spec.light ?? BuildingLights.#pick(office ? lights.office : lights.residential, spec, 'luz'),
            level: min + (max - min) * WindowTypology.hash(spec.name + 'brillo')
        }
    }

    /** @returns {{ color: string, mode: number } | null}  mode = estilo + 10 × movimiento (lo lee el shader) */
    static outline(mass, spec) {
        if (mass.role === 'podium' || mass.role === 'spire' || mass.outline === false) return null
        const o = config.facades.outlines
        let { outline } = spec
        if (!outline) {
            if (spec.zone === 'hero') return null // la escena principal, solo a mano
            const top = Math.max(...spec.masses.map((m) => m.y + m.height))
            if (top < o.minHeight) return null
            const [x0, z0, x1, z1] = spec.masses[0].rect
            const front = (z0 + z1) / 2 > o.front.sea || Math.abs((x0 + x1) / 2) < o.front.avenue
            const share = spec.zone === 'skyline' ? o.share.skyline : front ? o.share.front : o.share.city
            if (WindowTypology.hash(spec.name + 'led') >= share) return null
            outline = { color: BuildingLights.#pick(o.colors, spec, 'color'), style: BuildingLights.#pick(o.styles, spec, 'estilo'), motion: BuildingLights.#pick(o.motions, spec, 'mueve') }
        }
        return { color: outline.color, mode: STYLES[outline.style ?? 'edges'] + 10 * MOTIONS[outline.motion ?? 'still'] }
    }
}
