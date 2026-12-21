import BuildingMassing from './BuildingMassing.js'
import { rectFromCenter } from '../../../utils/rect.js'

/**
 * SkylineZone — zona de horizonte: siluetas muy altas al fondo.
 *
 * Su trabajo es tapar el horizonte vacío y dar capas de profundidad (luego,
 * con niebla, se verán como siluetas cada vez más claras). Solo se colocan
 * dentro del cono de visión horizontal de la cámara hero: camera-first.
 */
export default class SkylineZone {
    /**
     * @param {object} plan     cityPlan.skyline
     * @param {import('../../../utils/Random.js').default} random
     * @param {object} camera   { position, target, fov, aspect }
     */
    constructor(plan, random, camera) {
        this.plan = plan
        this.random = random
        this.massing = new BuildingMassing(random)
        this.camera = camera
    }

    generate() {
        const r = this.random
        const p = this.plan
        const [cx, , cz] = this.camera.position
        const [tx, , tz] = this.camera.target

        // Dirección horizontal de la cámara y semiángulo horizontal del FOV
        const len = Math.hypot(tx - cx, tz - cz)
        const dx = (tx - cx) / len
        const dz = (tz - cz) / len
        const vfov = (this.camera.fov * Math.PI) / 180
        const halfH = Math.atan(Math.tan(vfov / 2) * this.camera.aspect) + (p.angleMargin * Math.PI) / 180

        const buildings = []
        for (let i = 0; i < p.count; i++) {
            const angle = r.range(-halfH, halfH)
            const dist = r.range(...p.distance)
            const cos = Math.cos(angle)
            const sin = Math.sin(angle)
            const x = cx + dist * (dx * cos - dz * sin)
            const z = cz + dist * (dx * sin + dz * cos)

            const w = r.range(...p.footprint)
            const d = w * r.range(0.7, 1.3)
            const lot = rectFromCenter(x, z, w, d)
            const height = r.range(...p.height)

            buildings.push({
                name: `Skyline ${i}`,
                zone: 'skyline',
                archetype: 'skyline',
                masses: this.massing.build('skyline', lot, height),
                footprint: lot
            })
        }
        return buildings
    }
}
