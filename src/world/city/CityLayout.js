/**
 * CityLayout — calcula DÓNDE va cada cosa de la ciudad. Solo datos, sin Three.js.
 *
 * Separar el "qué y dónde" (números) del "cómo se ve" (meshes) permite:
 *   - probar la generación en Node, sin navegador
 *   - cambiar la representación (cajas → instancias → shaders) sin tocar el algoritmo
 *
 * Planta de la ciudad (vista desde arriba, la avenida va hacia -Z):
 *
 *        ix=1     ix=0   avenida   ix=0     ix=1
 *      ┌──────┐ ┌──────┐   │ │   ┌──────┐ ┌──────┐   iz=0
 *      └──────┘ └──────┘   │ │   └──────┘ └──────┘
 *      ═══════════════ calle secundaria ═══════════
 *      ┌──────┐ ┌──────┐   │ │   ┌──────┐ ┌──────┐   iz=1
 *      └──────┘ └──────┘   │ │   └──────┘ └──────┘
 *        side = -1 (izquierda)  side = +1 (derecha)
 *
 * Cada manzana se divide en una cuadrícula de lotes y cada lote recibe un edificio.
 */
export default class CityLayout {
    /**
     * @param {object} params    config.city
     * @param {import('../../utils/Random.js').default} random  generador con semilla
     * @param {{x:number, z:number, radius:number}[]} clearings  zonas donde no se construye
     */
    constructor(params, random, clearings = []) {
        this.params = params
        this.random = random
        this.clearings = clearings
    }

    generate() {
        const p = this.params
        const halfAvenue = p.avenue.width / 2
        const stepX = p.block.width + p.street.width
        const stepZ = p.block.depth + p.street.width

        const blocks = []
        const buildings = []

        for (const side of [-1, 1]) {
            for (let ix = 0; ix < p.blocksX; ix++) {
                // Distancia del borde interior de la manzana al eje de la avenida
                const inner = halfAvenue + ix * stepX
                const x = side * (inner + p.block.width / 2)

                for (let iz = 0; iz < p.blocksZ; iz++) {
                    const z = p.startZ - iz * stepZ - p.block.depth / 2
                    const block = { id: blocks.length, side, ix, iz, x, z, width: p.block.width, depth: p.block.depth }
                    blocks.push(block)

                    const landmark = p.landmarks.find((l) => l.side === side && l.ix === ix && l.iz === iz)
                    if (landmark) buildings.push(this.#landmarkBuilding(block, landmark))
                    else buildings.push(...this.#fillBlock(block))
                }
            }
        }

        const outerX = halfAvenue + p.blocksX * stepX - p.street.width
        const endZ = p.startZ - p.blocksZ * stepZ + p.street.width

        return {
            blocks,
            buildings: buildings.filter((b) => b.landmark || !this.#isInClearing(b)),
            avenue: { width: p.avenue.width, startZ: p.startZ, endZ },
            bounds: { minX: -outerX, maxX: outerX, minZ: endZ, maxZ: p.startZ }
        }
    }

    /** Divide la manzana (menos la acera) en lotes y genera un edificio por lote. */
    #fillBlock(block) {
        const p = this.params
        const r = this.random
        const innerW = block.width - 2 * p.sidewalk.width
        const innerD = block.depth - 2 * p.sidewalk.width

        const cols = r.int(1, Math.max(1, Math.floor(innerW / p.lot.minSize)))
        const rows = r.int(1, Math.max(1, Math.floor(innerD / p.lot.minSize)))
        const lotW = innerW / cols
        const lotD = innerD / rows

        const result = []
        for (let c = 0; c < cols; c++) {
            for (let row = 0; row < rows; row++) {
                if (r.chance(p.lot.emptyChance)) continue

                const height = this.#heightFor(block)
                result.push({
                    x: block.x - innerW / 2 + (c + 0.5) * lotW,
                    z: block.z - innerD / 2 + (row + 0.5) * lotD,
                    y: p.sidewalk.height,
                    width: (lotW - p.lot.gap) * r.range(p.lot.fill, 1),
                    depth: (lotD - p.lot.gap) * r.range(p.lot.fill, 1),
                    ...height,
                    blockId: block.id,
                    landmark: false
                })
            }
        }
        return result
    }

    /** Un único edificio que ocupa toda la manzana, con altura fija. */
    #landmarkBuilding(block, landmark) {
        const p = this.params
        const floors = Math.round(landmark.height / p.floorHeight)
        return {
            x: block.x,
            z: block.z,
            y: p.sidewalk.height,
            width: block.width - 2 * p.sidewalk.width,
            depth: block.depth - 2 * p.sidewalk.width,
            floors,
            height: floors * p.floorHeight,
            blockId: block.id,
            landmark: true,
            name: landmark.name
        }
    }

    /**
     * Perfil de alturas: las manzanas junto a la avenida (ix = 0) son las más altas
     * y bajan hacia afuera. Encima se añade ruido y alguna torre destacada.
     * La altura final se redondea a un número entero de pisos.
     */
    #heightFor(block) {
        const p = this.params
        const h = p.height
        const r = this.random

        const t = p.blocksX > 1 ? block.ix / (p.blocksX - 1) : 0 // 0 junto a la avenida, 1 en el borde
        let height = h.min + (h.max - h.min) * (1 - h.falloff * t) * r.range(h.variation, 1)
        if (r.chance(h.towerChance)) height *= h.towerMultiplier

        const floors = Math.max(1, Math.round(height / p.floorHeight))
        return { floors, height: floors * p.floorHeight }
    }

    /** ¿La huella del edificio toca algún círculo reservado? (punto del rectángulo más cercano al centro) */
    #isInClearing(b) {
        return this.clearings.some((c) => {
            const nx = Math.max(b.x - b.width / 2, Math.min(c.x, b.x + b.width / 2))
            const nz = Math.max(b.z - b.depth / 2, Math.min(c.z, b.z + b.depth / 2))
            return (nx - c.x) ** 2 + (nz - c.z) ** 2 < c.radius ** 2
        })
    }
}
