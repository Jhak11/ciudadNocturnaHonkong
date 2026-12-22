import { pointInPolygon } from '../utils/polyline.js'
import m from '../config/measurements.js'

/**
 * WalkMap — por dónde puede caminar una persona. Datos puros, sin Three.js.
 *
 * No se usa la geometría dibujada: cada obstáculo es una caja (girada en planta) sacada de los
 * mismos datos que construyen la ciudad. Una rejilla de celdas de 12 m hace que cada paso solo
 * mire los obstáculos de alrededor, aunque haya miles.
 *
 *   suelo      la cara superior de lo que se puede pisar: acera, mediana, coche al que se ha saltado
 *   paredes    lo que sobresale más de STEP sobre los pies: empuja hacia fuera (se resbala por la pared)
 *   límites    polígono de tierra y muelles, menos las colinas
 */
const STEP = 0.4 // m que se suben sin saltar
const CELL = 12
const BODY = 1.7

// [semiancho x, semifondo z, altura] de lo que estorba. Lo que no está aquí se atraviesa
const half = ({ width, height, length }) => [width / 2, length / 2, height]
const SOLID = {
    car: half(m.car), taxi: half(m.taxi), van: half(m.van), bus: half(m.bus), tram: half(m.tramCar),
    lamp: [0.14, 0.14, 9], lampDouble: [0.14, 0.14, 9], signalPole: [0.1, 0.1, 3.6], keepLeft: [0.2, 0.2, 1.25],
    railing: [1, 0.06, m.railing.height], bollard: [0.1, 0.1, 0.9], bin: [0.26, 0.26, 1], bench: [0.9, 0.23, 0.5],
    planter: [0.6, 0.3, 0.7], palm: [0.2, 0.2, 8], tree: [0.25, 0.25, 5], mast: [0.4, 0.4, 28], mooring: [0.3, 0.3, 0.6],
    stall: [m.stall.width / 2, m.stall.depth / 2, m.stall.height],
    container: [m.port.container.length / 2, m.port.container.width / 2, m.port.container.height]
}

export default class WalkMap {
    /** @param {object} layout  CityPlanner  @param {object[]} placements  mobiliario */
    constructor(layout, placements) {
        this.layout = layout
        this.cells = new Map()
        this.limits = { x: 1000, z0: layout.bounds.minZ, z1: 420 }

        const rect = ([x0, z0, x1, z1], y0, top) => this.#add((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, 0, y0, top)
        for (const b of layout.buildings) for (const mass of b.masses) if ((mass.y ?? 0) < 3) rect(mass.rect, 0, (mass.y ?? 0) + mass.height)
        for (const block of layout.blocks) rect(block.rect, 0, m.curb)
        const { avenue, coast } = layout
        for (const band of avenue.bands) if (band.type === 'median') rect([band.x0, avenue.z0, band.x1, avenue.z1], 0, m.median.height)
        for (const lawn of coast.lawns) rect(lawn.rect, 0, m.curb + 0.1)
        for (const pier of coast.piers) if (pier.shed) rect(pier.shed.rect, 0, pier.shed.height)

        for (const p of placements) {
            const solid = SOLID[p.type]
            if (solid) this.#add(p.x, p.z, solid[0], solid[1], p.rotY ?? 0, p.y, p.y + solid[2])
            if (p.type === 'wheel') this.#add(p.x, p.z, 15, 6.5, 0, p.y, p.y + 0.8)
            if (p.type === 'crane') {
                const { gauge, width, portal } = m.port.crane
                for (const x of [-width / 2, width / 2]) for (const z of [0, -gauge]) this.#add(p.x + x, p.z + z, 1.2, 1.2, 0, 0, portal)
            }
        }
        /** Obstáculos que se mueven (pies del Jaeger y del Kaiju): () => [{ x, z, r }] */
        this.moving = () => []
    }

    #add(x, z, hx, hz, rotY, y0, top) {
        const [cos, sin] = [Math.cos(rotY), Math.sin(rotY)]
        const item = { x, z, hx, hz, cos, sin, y0, top }
        const ex = Math.abs(hx * cos) + Math.abs(hz * sin) + 0.6
        const ez = Math.abs(hx * sin) + Math.abs(hz * cos) + 0.6
        for (let i = Math.floor((x - ex) / CELL); i <= Math.floor((x + ex) / CELL); i++)
            for (let j = Math.floor((z - ez) / CELL); j <= Math.floor((z + ez) / CELL); j++) {
                const key = i * 10000 + j
                if (!this.cells.has(key)) this.cells.set(key, [])
                this.cells.get(key).push(item)
            }
    }

    #near(x, z) {
        return this.cells.get(Math.floor(x / CELL) * 10000 + Math.floor(z / CELL)) ?? []
    }

    /** ¿Hay tierra o muelle bajo este punto? */
    isLand(x, z) {
        const { coast } = this.layout
        if (Math.abs(x) > this.limits.x || z < this.limits.z0 || z > this.limits.z1) return false
        if (coast.hills.some(({ position: [hx, hz], radius: [rx, rz] }) => ((x - hx) / rx) ** 2 + ((z - hz) / rz) ** 2 < 1)) return false
        if (coast.piers.some(({ rect: [x0, z0, x1, z1] }) => x > x0 && x < x1 && z > z0 - 1 && z < z1)) return true
        return pointInPolygon([x, z], coast.land)
    }

    /** Los cuatro lados del cuerpo sobre tierra: no se cuelga del borde. */
    canStand(x, z, r = 0.7) {
        return this.isLand(x + r, z) && this.isLand(x - r, z) && this.isLand(x, z + r) && this.isLand(x, z - r)
    }

    /** Altura de lo que se pisa en (x, z) con los pies a la altura `feet`. */
    groundAt(x, z, feet) {
        let ground = 0
        for (const c of this.#near(x, z)) {
            if (c.top > feet + STEP || c.top <= ground) continue
            const [dx, dz] = [x - c.x, z - c.z]
            if (Math.abs(dx * c.cos - dz * c.sin) < c.hx + 0.15 && Math.abs(dx * c.sin + dz * c.cos) < c.hz + 0.15) ground = c.top
        }
        return ground
    }

    /** Distancia aproximada (pasos de 0.4 m) hasta la primera pared o el suelo, mirando desde `origin`. */
    distanceAhead(origin, direction, reach = 9) {
        for (let d = 0.4; d < reach; d += 0.4) {
            const [x, y, z] = [origin.x + direction.x * d, origin.y + direction.y * d, origin.z + direction.z * d]
            if (y <= 0) return d
            for (const c of this.#near(x, z)) {
                if (y < c.y0 || y > c.top) continue
                const [dx, dz] = [x - c.x, z - c.z]
                if (Math.abs(dx * c.cos - dz * c.sin) < c.hx && Math.abs(dx * c.sin + dz * c.cos) < c.hz) return d
            }
        }
        return reach
    }

    /** Saca el cuerpo (círculo de radio `r`) de las paredes. Devuelve la posición corregida. */
    resolve(x, z, feet, r) {
        for (let pass = 0; pass < 3; pass++) {
            let moved = false
            for (const c of this.#near(x, z)) {
                if (c.top <= feet + STEP || c.y0 > feet + BODY) continue
                // Al sistema de la caja: allí es un rectángulo recto
                const [dx, dz] = [x - c.x, z - c.z]
                const u = dx * c.cos - dz * c.sin
                const v = dx * c.sin + dz * c.cos
                const nu = Math.min(c.hx, Math.max(-c.hx, u))
                const nv = Math.min(c.hz, Math.max(-c.hz, v))
                let [pu, pv] = [u - nu, v - nv]
                const d = Math.hypot(pu, pv)
                if (d >= r) continue
                if (d > 1e-6) {
                    pu *= (r - d) / d
                    pv *= (r - d) / d
                } else if (c.hx - Math.abs(u) < c.hz - Math.abs(v)) {
                    ;[pu, pv] = [(u < 0 ? -1 : 1) * (c.hx - Math.abs(u) + r), 0] // dentro: por el lado más cercano
                } else {
                    ;[pu, pv] = [0, (v < 0 ? -1 : 1) * (c.hz - Math.abs(v) + r)]
                }
                x += pu * c.cos + pv * c.sin
                z += -pu * c.sin + pv * c.cos
                moved = true
            }
            for (const c of this.moving()) {
                const d = Math.hypot(x - c.x, z - c.z)
                if (d >= c.r + r) continue
                const k = d > 1e-6 ? (c.r + r) / d : 0
                ;[x, z] = k ? [c.x + (x - c.x) * k, c.z + (z - c.z) * k] : [c.x + c.r + r, c.z]
                moved = true
            }
            if (!moved) break
        }
        return [x, z]
    }

    /** ¿Cabe una persona aquí sin tocar nada? */
    isFree(x, z, r = 0.45) {
        if (!this.canStand(x, z)) return false
        const [a, b] = this.resolve(x, z, 0.2, r)
        return Math.hypot(a - x, b - z) < 1e-3
    }

    /** Punto libre más cercano, en espiral. null si no hay ninguno en `reach` metros. */
    nearestFree(x, z, reach = 450) {
        for (let d = 0; d <= reach; d += d < 40 ? 2 : 8) {
            const n = Math.max(1, Math.round(d))
            for (let i = 0; i < n; i++) {
                const a = (i / n) * Math.PI * 2
                const [px, pz] = [x + Math.cos(a) * d, z + Math.sin(a) * d]
                if (this.isFree(px, pz)) return [px, pz]
            }
        }
        return null
    }
}
