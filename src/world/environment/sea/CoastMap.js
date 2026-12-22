import * as THREE from 'three'
import { pointInPolygon } from '../../../utils/polyline.js'
import m from '../../../config/measurements.js'

/**
 * CoastMap — mapa del litoral visto desde arriba, para que el agua "sepa" dónde está la tierra.
 *
 *   r → distancia al borde más cercano (orilla, rompeolas, casco del buque), 0–64 m
 *   g → exposición: 0 agua abrigada tras los rompeolas o en la ensenada, 1 mar abierto
 *
 * Se calcula una vez en la CPU a partir de los mismos datos que construyen la costa (CoastLine), así
 * que la espuma siempre coincide con el muro aunque se mueva.
 */
const BOUNDS = [-1700, 150, 1900, 1050] // x0, z0, x1, z1
const SIZE = [768, 256]
const RANGE = 64

export default class CoastMap {
    static create(coast) {
        const [x0, z0, x1, z1] = BOUNDS
        const [w, h] = SIZE
        const segments = []
        const add = (points, radius = 0) => {
            for (let i = 1; i < points.length; i++) segments.push([...points[i - 1], ...points[i], radius])
        }
        coast.runs.forEach((run) => add(run.points, run.edge === 'rocks' ? m.coast.rocks.width * 0.7 : 0))
        coast.breakwaters.forEach((b) => add(b.points, m.coast.breakwater.slope * 0.75))
        const { length, beam } = m.port.ship
        const quay = coast.runs.find((r) => r.edge === 'quay').points[0][1]
        for (const { ship } of coast.ports) add([[ship - length / 2 + beam / 2, quay + beam / 2 + 2.5], [ship + length / 2 - beam / 2, quay + beam / 2 + 2.5]], beam / 2)

        const data = new Uint8Array(w * h * 4)
        const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
        const moles = coast.breakwaters.map((b) => ({ points: b.points, x0: b.points[0][0], x1: b.points.at(-1)[0] }))
        for (let j = 0; j < h; j++) {
            for (let i = 0; i < w; i++) {
                const x = x0 + ((i + 0.5) / w) * (x1 - x0)
                const z = z0 + ((j + 0.5) / h) * (z1 - z0)
                let d = Infinity
                for (const [ax, az, bx, bz, radius] of segments) {
                    const [ex, ez] = [bx - ax, bz - az]
                    const t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez)))
                    d = Math.min(d, Math.hypot(x - ax - ex * t, z - az - ez * t) - radius)
                }
                if (d < 40 && pointInPolygon([x, z], coast.land)) d = 0
                // Abrigo: crece mar adentro, y la sombra de cada brazo del rompeolas lo reduce
                let exposure = smooth(300, 640, z)
                for (const mole of moles) {
                    const inside = smooth(mole.x0 - 90, mole.x0 + 40, x) * (1 - smooth(mole.x1 - 40, mole.x1 + 90, x))
                    exposure *= 1 - 0.7 * inside * (1 - smooth(500, 620, z))
                }
                data.set([Math.min(255, (Math.max(0, d) / RANGE) * 255), exposure * 255, 0, 255], (j * w + i) * 4)
            }
        }
        const texture = new THREE.DataTexture(data, w, h)
        texture.magFilter = texture.minFilter = THREE.LinearFilter
        texture.needsUpdate = true
        return { texture, bounds: new THREE.Vector4(x0, z0, 1 / (x1 - x0), 1 / (z1 - z0)) }
    }
}
