import Random from '../../../utils/Random.js'
import m from '../../../config/measurements.js'
import StreetGrid from './StreetGrid.js'
import HeroZone from './HeroZone.js'
import MidgroundZone from './MidgroundZone.js'
import SkylineZone from './SkylineZone.js'
import FlankZone from './FlankZone.js'
import CoastLine from './CoastLine.js'
import BuildingIds from './BuildingIds.js'
import WindowStyles from './WindowStyles.js'
import ShopFronts from './ShopFronts.js'
import BuildingForms from './BuildingForms.js'

/**
 * CityPlanner — combina las 3 zonas de profundidad en un único plan de datos.
 *
 *   StreetGrid → manzanas
 *   HeroZone → edificios a mano (y su espacio queda reservado)
 *   MidgroundZone → relleno procedural de las manzanas libres
 *   SkylineZone → siluetas lejanas dentro del cono de la cámara hero
 *   FlankZone → barrios laterales, más bajos, hacia las colinas
 *   CoastLine → orilla, muelles, puertos, rompeolas, islas y colinas
 *
 *   BuildingIds → IDs (H01…, AI-xx, AD-xx) y cityPlan.buildingOverrides (Fase 11)
 *   WindowStyles → tipología de ventanas de cada edificio procedural, distinta de la de sus vecinos
 *   ShopFronts → negocio de la planta baja según el barrio, y las caras que dan a la calle
 *   BuildingForms → la forma detallada (`forms`), tallada dentro de las masas de cada edificio
 *
 * Resultado: { blocks, avenue, bounds, buildings[], coast } — solo números, sin Three.js.
 */
export default class CityPlanner {
    /**
     * @param {object} plan     cityPlan (puede venir modificado por la GUI)
     * @param {object} camera   { position, target, fov, aspect } de la cámara hero
     */
    constructor(plan, camera) {
        this.plan = plan
        this.camera = camera
    }

    generate() {
        const plan = this.plan
        const baseY = m.curb // los edificios se apoyan sobre la acera

        const grid = new StreetGrid(plan.grid).generate()

        const hero = new HeroZone(plan.hero, baseY).generate()

        const clearings = Object.values(plan.entities).map(({ position, clearingAt: [x, z] = [position[0], position[2]], clearance }) => ({ x, z, radius: clearance }))
        const reserved = [...plan.hero.reserved, ...hero.map((b) => b.footprint)]

        // Cada zona usa su propio generador: cambiar la cantidad del skyline no altera la zona media.
        const mid = new MidgroundZone(plan.midground, new Random(plan.seed), { baseY, reserved, clearings }).generate(grid.blocks)
        const skyline = new SkylineZone(plan.skyline, new Random(plan.seed + 1), this.camera).generate()

        const flanks = new FlankZone(plan.flanks, grid, new Random(plan.seed + 2), baseY).generate()

        const buildings = [...hero, ...mid, ...flanks.buildings, ...skyline]
        BuildingIds.assign(buildings, grid.avenue, plan.ids)
        BuildingIds.applyOverrides(buildings, plan.buildingOverrides)
        const blocks = [...grid.blocks, ...flanks.blocks]
        WindowStyles.assign(buildings)
        ShopFronts.assign(buildings, blocks, plan.shopFronts)
        BuildingForms.assign(buildings, plan.forms)
        return { ...grid, blocks, buildings, coast: new CoastLine(plan.coast).generate() }
    }
}
