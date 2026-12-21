import m from '../../../config/measurements.js'
import { rectWidth, rectDepth, rectCenter, rectFromCenter } from '../../../utils/rect.js'

/**
 * BuildingMassing — gramática de masas (regla de las 3 masas).
 *
 * Convierte "un lote + una altura total" en máximo 3 cajas apiladas:
 *
 *   podiumTower:  [ podio ] → [ torre ] → [ coronación ]     (> 60 m)
 *   slab:         [ bloque ] → [ coronación ]                 (25–60 m)
 *   lowrise:      [ bloque ] → [ caseta ]                     (< 25 m)
 *   skyline:      [ torre ] → [ retranqueo ] → [ aguja ]      (zona horizonte)
 *
 * Cada masa: { role, rect: [x0, z0, x1, z1], y, height }  (y = base de la masa)
 * Todo es pura geometría de datos: no hay Three.js aquí.
 */
export default class BuildingMassing {
    /** @param {import('../../../utils/Random.js').default} random */
    constructor(random) {
        this.random = random
    }

    static archetypeFor(height) {
        if (height >= 60) return 'podiumTower'
        if (height >= 25) return 'slab'
        return 'lowrise'
    }

    /**
     * @param {string} archetype
     * @param {number[]} lot     rectángulo del lote
     * @param {number} height    altura total deseada
     * @param {number[]} front   dirección [x, z] hacia la calle principal (la torre se alinea a ese lado)
     */
    build(archetype, lot, height, front = [0, 0]) {
        switch (archetype) {
            case 'podiumTower': return this.#podiumTower(lot, height, front)
            case 'slab': return this.#slab(lot, height)
            case 'lowrise': return this.#lowrise(lot, height)
            case 'skyline': return this.#skyline(lot, height)
            default: throw new Error(`BuildingMassing: arquetipo desconocido "${archetype}"`)
        }
    }

    /** Apila masas definidas a mano (zona hero): cada una empieza donde termina la anterior. */
    static stack(masses, baseY) {
        let y = baseY
        return masses.map((mass) => {
            const result = { ...mass, y }
            y += mass.height
            return result
        })
    }

    #podiumTower(lot, height, front) {
        const r = this.random
        const podiumFloors = r.int(...m.podium.floors)
        const podiumH = podiumFloors * m.floor.commercial
        const crownH = r.int(...m.crown.floors) * m.crown.floorHeight
        const towerFloors = Math.max(4, Math.round((height - podiumH - crownH) / m.floor.residential))

        const podium = this.#scaled(lot, r.range(...m.podium.fill), r.range(...m.podium.fill))
        const tower = this.#aligned(podium, r.range(...m.tower.footprint), r.range(...m.tower.footprint), front)
        const crown = this.#scaled(tower, r.range(...m.crown.footprint), r.range(...m.crown.footprint))

        return BuildingMassing.stack(
            [
                { role: 'podium', rect: podium, height: podiumH },
                { role: 'tower', rect: tower, height: towerFloors * m.floor.residential },
                { role: 'crown', rect: crown, height: crownH }
            ],
            0
        )
    }

    #slab(lot, height) {
        const r = this.random
        const floors = Math.max(3, Math.round(height / m.floor.residential))
        const body = this.#scaled(lot, r.range(0.85, 1), r.range(0.85, 1))
        const crown = this.#scaled(body, r.range(...m.crown.footprint), r.range(...m.crown.footprint))
        return BuildingMassing.stack(
            [
                { role: 'body', rect: body, height: floors * m.floor.residential },
                { role: 'crown', rect: crown, height: m.crown.floorHeight }
            ],
            0
        )
    }

    #lowrise(lot, height) {
        const r = this.random
        const floors = Math.max(1, Math.round(height / m.floor.commercial))
        const body = this.#scaled(lot, r.range(0.9, 1), r.range(0.9, 1))
        const hut = this.#scaled(body, 0.25, 0.3)
        return BuildingMassing.stack(
            [
                { role: 'body', rect: body, height: floors * m.floor.commercial },
                { role: 'crown', rect: hut, height: 3 }
            ],
            0
        )
    }

    #skyline(lot, height) {
        const r = this.random
        const lower = height * r.range(0.68, 0.8)
        const upper = height * 0.93 - lower
        const setback = this.#scaled(lot, 0.7, 0.7)
        const spire = this.#scaled(lot, 0.08, 0.08)
        return BuildingMassing.stack(
            [
                { role: 'tower', rect: lot, height: lower },
                { role: 'crown', rect: setback, height: upper },
                { role: 'spire', rect: spire, height: height * 0.07 }
            ],
            0
        )
    }

    /** Rectángulo centrado en el mismo punto, escalado por eje. */
    #scaled(rect, sx, sz) {
        const [cx, cz] = rectCenter(rect)
        return rectFromCenter(cx, cz, rectWidth(rect) * sx, rectDepth(rect) * sz)
    }

    /** Escala y desplaza hacia `front`: la torre se pega a la fachada de la calle principal. */
    #aligned(rect, sx, sz, front) {
        const [cx, cz] = rectCenter(rect)
        const w = rectWidth(rect) * sx
        const d = rectDepth(rect) * sz
        const ox = (front[0] * (rectWidth(rect) - w)) / 2
        const oz = (front[1] * (rectDepth(rect) - d)) / 2
        return rectFromCenter(cx + ox, cz + oz, w, d)
    }
}
