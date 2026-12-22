import MidgroundZone from './MidgroundZone.js'

/**
 * FlankZone — barrios laterales: manzanas a ambos lados de la trama, cada vez más bajas.
 *
 * La ciudad deja de acabar en un corte recto: desciende hacia las colinas (cityPlan.coast.hills).
 * Reutiliza MidgroundZone con sus propias alturas y su propio generador de azar. No se añaden
 * columnas a grid.columns porque cambiarían la secuencia aleatoria, y con ella los edificios con ID.
 */
export default class FlankZone {
    /**
     * @param {object} plan  cityPlan.flanks
     * @param {object} grid  resultado de StreetGrid
     * @param {import('../../../utils/Random.js').default} random
     */
    constructor(plan, grid, random, baseY) {
        this.plan = plan
        this.grid = grid
        this.random = random
        this.baseY = baseY
    }

    generate() {
        const { columns, gap, maxZ } = this.plan
        const rows = this.grid.rows.filter(([, z1]) => z1 <= maxZ)
        const blocks = []
        for (const side of [-1, 1]) {
            let inner = this.grid.bounds.maxX + gap
            columns[side > 0 ? 'east' : 'west'].forEach((width, ix) => {
                const [x0, x1] = side > 0 ? [inner, inner + width] : [-inner - width, -inner]
                rows.forEach(([z0, z1], iz) => blocks.push({ id: `L${side > 0 ? 'E' : 'O'}${ix}-${iz}`, side, ix, iz, rect: [x0, z0, x1, z1], facesAvenue: false }))
                inner += width + gap
            })
        }
        const zone = new MidgroundZone(this.plan, this.random, { baseY: this.baseY, reserved: [], clearings: [] })
        return { blocks, buildings: zone.generate(blocks) }
    }
}
