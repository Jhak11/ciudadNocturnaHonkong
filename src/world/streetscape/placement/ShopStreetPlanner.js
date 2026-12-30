import Random from '../../../utils/Random.js'
import GroundFloor from './GroundFloor.js'

/**
 * ShopStreetPlanner — levanta las plantas bajas de los edificios procedurales de toda la ciudad.
 *
 * Mismo contrato que SideStreetPlanner y WaterfrontPlanner (datos → datos, sin Three.js). QUÉ negocio
 * tiene cada edificio y en qué caras ya lo decidió city/layout/ShopFronts (`spec.shops`); aquí solo se
 * colocan las piezas. Los edificios de cityPlan.buildingOverrides los viste DressingPlanner.
 */
export default class ShopStreetPlanner {
    /**
     * @param {object[]} buildings  de CityPlanner
     * @param {object} data         config/streetscape.js → dressing
     * @param {object} m            config/measurements.js
     */
    constructor(buildings, data, m) {
        this.buildings = buildings.filter((b) => b.shops)
        this.placements = []
        this.builder = new GroundFloor(data, m.props, { placements: this.placements, signs: [] })
    }

    generate() {
        for (const b of this.buildings) {
            const { seed, faces, ...options } = b.shops
            const rng = new Random(seed)
            faces.forEach((face, i) => this.builder.build(b, face, rng, { ...options, label: 'Tiendas', fit: true, portal: options.portal && i === 0 }))
        }
        return { placements: this.placements }
    }
}
