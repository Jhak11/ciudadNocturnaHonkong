import WindowTypology from './WindowTypology.js'

/**
 * ShopFronts — qué negocio tiene la planta baja de cada edificio procedural y en qué caras.
 *
 * Datos puros. El barrio sale de la posición (cityPlan.shopFronts): comercial junto a la avenida,
 * portuario junto al mar y residencial en el resto. Todo se decide con el hash del nombre, sin gastar
 * azar de la ciudad: ningún edificio se mueve. Los que tienen ajustes propios (hero y
 * cityPlan.buildingOverrides) no se tocan.
 *
 * Deja el resultado en `spec.shops`. En los bloques sin podio marca además su tipología como
 * `storefront`: el shader pinta la tienda, y así se sigue viendo donde ya no se dibujan las piezas.
 */
export default class ShopFronts {
    static assign(buildings, blocks, data) {
        for (const spec of buildings) {
            if (spec.zone !== 'mid' || spec.overrides) continue
            const { rect } = spec.masses[0]
            const faces = ShopFronts.#streetFaces(rect, blocks, data.reach)
            if (!faces.length) continue
            const hash = (salt) => WindowTypology.hash(spec.name + salt)
            const district = data.districts[ShopFronts.#district(rect, data)]
            const kind = ShopFronts.#weighted(district.kinds, hash('negocio'))
            spec.shops = {
                kind,
                faces,
                seed: Math.floor(hash('tienda') * 4294967296),
                bay: data.bay,
                closed: district.closed,
                band: { ...data.bands, colors: ['franja', 'otra franja'].map((salt) => data.bands.colors[Math.floor(hash(salt) * data.bands.colors.length)]) },
                portal: kind === 'shops',
                awning: kind !== 'bank' && hash('toldo') < district.awnings ? { color: data.awnings[Math.floor(hash('lona') * data.awnings.length)], depth: 1.2 } : null
            }
            if (spec.masses[0].role === 'body' && kind !== 'lobby') spec.typology = { ...spec.typology, storefront: true }
        }
    }

    /** Caras a menos de `reach` m del borde de su manzana; las que miran al interior quedan mucho más lejos. */
    static #streetFaces([x0, z0, x1, z1], blocks, reach) {
        const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2]
        const block = blocks.find(({ rect: r }) => x > r[0] && x < r[2] && z > r[1] && z < r[3])
        if (!block) return []
        const gaps = { '-x': x0 - block.rect[0], '-z': z0 - block.rect[1], '+x': block.rect[2] - x1, '+z': block.rect[3] - z1 }
        return Object.keys(gaps).filter((face) => gaps[face] < reach)
    }

    static #district([x0, z0, x1, z1], { port, commercial }) {
        if ((z0 + z1) / 2 > port && Math.abs(x0 + x1) / 2 > commercial) return 'port'
        return Math.abs(x0 + x1) / 2 < commercial ? 'commercial' : 'residential'
    }

    /** Elige una clave según su peso; `roll` va de 0 a 1. */
    static #weighted(weights, roll) {
        const entries = Object.entries(weights)
        let left = roll * entries.reduce((sum, [, weight]) => sum + weight, 0)
        for (const [key, weight] of entries) if ((left -= weight) < 0) return key
        return entries[0][0]
    }
}
