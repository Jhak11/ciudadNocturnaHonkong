import m from '../../../config/measurements.js'
import BuildingMassing from './BuildingMassing.js'
import { insetRect, rectWidth, rectDepth, rectsOverlap, rectTouchesCircle } from '../../../utils/rect.js'

/**
 * MidgroundZone — zona media: manzanas generadas por procedimiento.
 *
 * Para cada manzana:
 *   1. retirar las aceras (la de la avenida según el lado, 2.5 m en el resto)
 *   2. dividir en lotes de 22–40 m de frente
 *   3. por lote: altura según el anillo (más alto junto a la avenida) + azar controlado
 *   4. arquetipo según la altura → BuildingMassing → masas
 *
 * Se saltan los lotes que tocan zonas reservadas (hero) o el espacio de los proxies.
 */
export default class MidgroundZone {
    /**
     * @param {object} plan        cityPlan.midground
     * @param {import('../../../utils/Random.js').default} random
     * @param {object} options     { baseY, reserved: rect[], clearings: {x,z,radius}[] }
     */
    constructor(plan, random, { baseY, reserved, clearings }) {
        this.plan = plan
        this.random = random
        this.massing = new BuildingMassing(random)
        this.baseY = baseY
        this.reserved = reserved
        this.clearings = clearings
    }

    generate(blocks) {
        return blocks.flatMap((block) => this.#fillBlock(block))
    }

    #fillBlock(block) {
        const r = this.random
        const sw = m.street.sidewalk
        const av = block.avenueSidewalk
        // [oeste, sur, este, norte]: el lado que da a la avenida lleva la acera ancha
        const inset = block.facesAvenue ? (block.side < 0 ? [sw, sw, av, sw] : [av, sw, sw, sw]) : sw
        const inner = insetRect(block.rect, inset)

        const cols = Math.max(1, Math.round(rectWidth(inner) / r.range(...m.lot.size)))
        const rows = Math.max(1, Math.round(rectDepth(inner) / r.range(...m.lot.size)))
        const lotW = rectWidth(inner) / cols
        const lotD = rectDepth(inner) / rows

        // Las torres se pegan a la fachada que mira hacia la avenida
        const front = [-block.side, 0]
        const band = this.plan.heightBands[Math.min(block.ix, this.plan.heightBands.length - 1)]

        const buildings = []
        for (let c = 0; c < cols; c++) {
            for (let row = 0; row < rows; row++) {
                const lot = insetRect(
                    [inner[0] + c * lotW, inner[1] + row * lotD, inner[0] + (c + 1) * lotW, inner[1] + (row + 1) * lotD],
                    m.lot.gap / 2
                )
                // Consumir los números al azar siempre, aunque se descarte el lote:
                // así quitar una zona reservada no cambia el resto de la ciudad.
                let height = r.range(...band)
                if (r.chance(this.plan.towerChance)) height *= this.plan.towerMultiplier
                const empty = r.chance(this.plan.emptyChance)
                if (empty || this.#isBlocked(lot)) continue

                const archetype = BuildingMassing.archetypeFor(height)
                const masses = this.massing.build(archetype, lot, height, front).map((mass) => ({ ...mass, y: mass.y + this.baseY }))
                buildings.push({ name: `Manzana ${block.id} · lote ${c},${row}`, zone: 'mid', archetype, masses, footprint: lot })
            }
        }
        return buildings
    }

    #isBlocked(lot) {
        return (
            this.reserved.some((rect) => rectsOverlap(lot, rect)) ||
            this.clearings.some((c) => rectTouchesCircle(lot, c.x, c.z, c.radius))
        )
    }
}
