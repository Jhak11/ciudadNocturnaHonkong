import Random from '../../../utils/Random.js'
import { sampleAlong } from '../../../utils/polyline.js'
import lawnPaths from '../../city/layout/lawnPaths.js'

/**
 * WaterfrontPlanner — DÓNDE va cada detalle del litoral: paseo, muelles, puerto, noria, refugio, parque,
 * mercado y rompeolas.
 *
 * Mismo contrato que StreetscapePlanner (datos → datos, sin Three.js): sus `placements`, `lamps`,
 * `signs` y `markings` se suman a los de la avenida. Así el litoral hereda sin código nuevo las
 * luces reales que siguen a la cámara, la lluvia iluminada, la niebla y el bloom.
 *
 * No usa la rejilla de ocupación: cada tipo tiene su propia franja paralela a la orilla
 * (data.promenade, en metros desde el borde hacia tierra), así que no pueden chocar.
 */
export default class WaterfrontPlanner {
    /**
     * @param {object} layout  resultado de CityPlanner (coast, avenue)
     * @param {object} data    config/streetscape.js → waterfront
     * @param {object} m       config/measurements.js
     * @param {number} seed
     */
    constructor(layout, data, m, seed) {
        this.coast = layout.coast
        this.avenue = layout.avenue
        this.data = data
        this.m = m
        this.random = new Random(seed)
        this.placements = []
        this.lamps = []
        this.signs = []
        this.markings = []
    }

    generate() {
        for (const run of this.coast.runs) {
            if (run.edge === 'promenade') this.#promenade(run.points)
            if (run.edge === 'quay') this.#quayEdge(run.points)
        }
        this.coast.parapet.forEach((points) => this.#railing(points))
        this.#esplanade()
        this.#coastRoad()
        this.coast.piers.forEach((pier) => this.#pier(pier))
        this.coast.ports.forEach((port) => this.#port(port))
        this.#shelter()
        this.coast.lawns.forEach((lawn) => this.#lawn(lawn))
        this.#market()
        this.#landmarks()
        this.coast.breakwaters.forEach((b) => this.#breakwater(b))
        const { placements, lamps, signs, markings } = this
        return { placements, lamps, signs, markings }
    }

    // ── Utilidades ────────────────────────────────────────────────────

    #put(type, x, y, z, rotY = 0, extra = {}) {
        this.placements.push({ type, x, y, z, rotY, label: 'Litoral', ...extra })
    }

    /** Reparte un tipo por una franja paralela a la orilla. rotY: su frente (+Z local) mira al mar. */
    #strip(points, { spacing, offset }, fn) {
        for (const s of sampleAlong(points, spacing)) fn(s.x - s.nx * offset, s.z - s.nz * offset, Math.atan2(s.nx, s.nz), s)
    }

    /** Mancha de luz en el suelo: las farolas sin luz real también iluminan "algo" a lo lejos. */
    #pool(x, z, radius, color, glow, y = this.m.curb) {
        this.#put('lightPool', x, y, z, 0, { scale: [radius, 1, radius], color, glow })
    }

    #lampAt(x, z, rotY, double, y = this.m.curb) {
        const L = this.m.props.lamp
        const { pool } = this.data
        this.#put(double ? 'lampDouble' : 'lamp', x, y, z, rotY)
        // El brazo va por +X local: (cos θ, −sin θ) en planta
        for (const s of double ? [1, -1] : [1]) this.lamps.push([x + s * L.arm * Math.cos(rotY), L.height - 0.3, z - s * L.arm * Math.sin(rotY)])
        this.#pool(x, z, pool.radius, pool.color, pool.glow, y)
    }

    #lantern(x, y, z, color, glow, size = 1) {
        this.#put('lantern', x, y, z, 0, { scale: [size, size, size], color, glow })
    }

    // ── Paseo ─────────────────────────────────────────────────────────

    #promenade(points) {
        const p = this.data.promenade
        const y = this.m.curb
        this.#strip(points, p.lamps, (x, z, rotY) => this.#lampAt(x, z, rotY - Math.PI / 2, true)) // un brazo al mar y otro a la ciudad
        this.#strip(points, p.palms, (x, z) => this.#put('palm', x, y, z, this.random.range(0, 6.28), { scale: this.#uniform(0.85, 1.15) }))
        this.#strip(points, p.benches, (x, z, rotY) => this.#put('bench', x, y, z, rotY))
        this.#strip(points, p.planters, (x, z, rotY) => this.#put('planter', x, y, z, rotY))
        this.#strip(points, p.bins, (x, z) => this.#put('bin', x, y, z))
        this.#strip(points, p.lifebuoys, (x, z, rotY) => this.#put('lifebuoy', x, y, z, rotY + Math.PI)) // se leen desde el paseo
    }

    #uniform(min, max) {
        const s = this.random.range(min, max)
        return [s, s, s]
    }

    /** Barandilla sobre el murete. En el oeste y el este sigue los chaflanes. */
    #railing(points) {
        const { module } = this.m.props.railing
        const { height, width } = this.m.coast.parapet
        this.#strip(points, { spacing: module, offset: width / 2 }, (x, z, rotY) => this.#put('railing', x, this.m.curb + height, z, rotY))
    }

    /** Explanada donde desemboca la avenida: bolardos hacia la calle y palmeras, con el eje libre. */
    #esplanade() {
        const { x: [west, east], axis, bollards, palms } = this.data.esplanade
        for (const side of [-1, 1]) {
            const end = side < 0 ? -west : east
            for (let x = bollards.spacing / 2; x < end; x += bollards.spacing) this.#put('bollard', side * x, 0, bollards.z)
            for (let x = axis; x < end; x += palms.spacing) {
                this.#put('planter', side * x, 0, palms.z, 0, { scale: [2, 1, 3] })
                this.#put('palm', side * x, 0.3, palms.z, this.random.range(0, 6.28), { scale: this.#uniform(0.95, 1.2) })
            }
        }
    }

    /** Calle costera: línea discontinua y los dos pasos hacia la explanada, junto a la avenida. */
    #coastRoad() {
        const { z, x: [west, east], crosswalk } = this.data.road
        const clear = this.avenue.x1 + 14
        for (const side of [-1, 1]) {
            for (let x = clear; x < (side < 0 ? -west : east); x += 9) this.markings.push({ material: 'roadLine', x: side * x, z, w: 3, d: 0.15, rotY: 0 })
            const xc = side * (this.avenue.x1 + 4)
            for (let dz = -crosswalk.depth / 2 + 0.5; dz < crosswalk.depth / 2; dz += 1) this.markings.push({ material: 'crosswalk', x: xc, z: z + dz, w: crosswalk.width, d: 0.5, rotY: 0 })
        }
    }

    // ── Muelle del transbordador ──────────────────────────────────────

    #pier({ name, rect, shed }) {
        if (shed) this.#terminal(name, shed)
        this.#pierEdge(rect)
    }

    #terminal(name, shed) {
        const p = this.data.pier
        const y = this.m.curb
        const [sx0, sz0, sx1, sz1] = shed.rect
        const xc = (sx0 + sx1) / 2
        const top = y + shed.height

        // Terminal: cubierta volada, franja acristalada con luz por dentro y torre sobre la entrada
        this.#put('slab', xc, top, sz0 - p.eave, 0, { scale: [sx1 - sx0 + 2 * p.eave, 0.6, sz1 - sz0 + 2 * p.eave] })
        this.#put('slab', xc, top + 0.6, sz0 + 6, 0, { scale: [6, 2.2, sz1 - sz0 - 12] }) // lucernario
        this.#put('slab', xc, top + 0.6, sz0 - p.eave, 0, { scale: [p.tower.width, p.tower.height, p.tower.width] })
        const bays = Math.floor((sz1 - sz0) / p.bay)
        for (let i = 0; i < bays; i++) {
            const z = sz0 + ((i + 0.5) * (sz1 - sz0)) / bays
            for (const [x, rotY] of [[sx0 - 0.05, -Math.PI / 2], [sx1 + 0.05, Math.PI / 2]]) {
                this.#put('shopfront', x, y + 0.6, z, rotY, { scale: [p.bay - 0.6, 3.6, 1], color: p.glass, glow: p.glow })
            }
            if (i) for (const x of [sx0 - p.eave + 0.3, sx1 + p.eave - 0.3]) this.#put('pier', x, y, z - (sz1 - sz0) / bays / 2, 0, { scale: [0.7, shed.height, 1.5] })
        }
        for (const [z, rotY] of [[sz0 - 0.05, Math.PI], [sz1 + 0.05, 0]]) this.#put('shopfront', xc, y, z, rotY, { scale: [8, 4.2, 1], color: p.glass, glow: p.glow })

        const sign = { kind: 'lightbox', text: p.sign, color: '#ffffff', background: '#17508f', size: [11, 1.9], intensity: 1.3 }
        this.signs.push({ ...sign, name: `${name} (ciudad)`, position: [xc, top - 1, sz0 - p.eave - 0.1], facing: '-z' })
        this.signs.push({ ...sign, name: `${name} (mar)`, position: [xc, top - 1, sz1 + p.eave + 0.1], facing: 'z' })
        this.signs.push({ kind: 'emblem', text: 'FERRI', color: '#ffd21a', name: `${name} (torre)`, size: [3.4, 3.4], intensity: 3, position: [xc, top + p.tower.height - 1.8, sz0 - p.eave - 0.1], facing: '-z' })
    }

    /** Borde de un muelle: barandilla a los lados, norays y faroles; el extremo queda abierto para atracar. */
    #pierEdge([x0, z0, x1, z1]) {
        const p = this.data.pier
        const y = this.m.curb
        const xc = (x0 + x1) / 2
        const module = this.m.props.railing.module
        for (let z = z0 + module / 2; z < z1 - 8; z += module) for (const x of [x0 + 0.2, x1 - 0.2]) this.#put('railing', x, y, z, Math.PI / 2)
        for (let z = z0 + 5; z < z1; z += p.lampSpacing) {
            this.#lampAt(x0 + 0.8, z, 0, false)
            if (x1 - x0 > 12) this.#lampAt(x1 - 0.8, z, Math.PI, false) // en un muelle estrecho basta una hilera
        }
        for (const x of [x0 + 1.5, xc, x1 - 1.5]) this.#put('mooring', x, y, z1 - 0.8)
        this.#put('lifebuoy', x0 + 2.4, y, z1 - 1.5, Math.PI)
        for (const x of [x0, x1]) this.#lantern(x, y + 0.4, z1, '#ffc27a', 4, 0.7)
    }

    // ── Puerto de contenedores ────────────────────────────────────────

    #quayEdge(points) {
        const q = this.data.quay
        this.#strip(points, q.moorings, (x, z) => this.#put('mooring', x, this.m.curb, z))
        this.#strip(points, q.fenders, (x, z, rotY) => this.#put('fender', x, 0, z, rotY))
    }

    #port({ yard, cranes, ship }) {
        const side = Math.sign(ship)
        const d = this.data.port
        const { container: c, crane, ship: s, mast } = this.m.port
        const y = this.m.curb
        const [x0, z0, x1, z1] = yard
        const edge = this.coast.runs.find((r) => r.edge === 'quay').points[0][1]

        cranes.forEach((x, i) => {
            const z = edge - d.craneInset
            this.#put('crane', x, y, z, 0, { color: d.craneColors[i % d.craneColors.length] })
            this.#pool(x, z - crane.gauge / 2, 24, d.flood, d.floodGlow)
        })

        // Patio: bloques de contenedores separados por calles; las pilas de fuera son más bajas
        const [cols, rows] = d.block
        const blockW = cols * (c.length + 0.6)
        const blockD = rows * (c.width + 0.3)
        for (let bx = x0; bx + blockW <= x1; bx += blockW + d.lane) {
            for (let bz = z0; bz + blockD <= z1; bz += blockD + d.lane) {
                for (let i = 0; i < cols; i++) for (let k = 0; k < rows; k++) {
                    const levels = this.random.int(k === 0 || k === rows - 1 ? 0 : 1, d.maxLevels)
                    this.#stack(bx + (i + 0.5) * (c.length + 0.6), y, bz + (k + 0.5) * (c.width + 0.3), levels)
                }
            }
            const mx = bx + blockW + d.lane / 2
            if (mx > x1) continue
            this.#put('mast', mx, y, (z0 + z1) / 2)
            this.#pool(mx, (z0 + z1) / 2, mast.height * 1.3, d.flood, d.floodGlow)
        }

        // Buque atracado, con la proa hacia fuera
        const shipZ = edge + s.beam / 2 + 2.5
        const deck = this.m.coast.seaLevel + s.freeboard
        this.#put('ship', ship, this.m.coast.seaLevel, shipZ, side > 0 ? 0 : Math.PI, { color: this.random.pick(d.shipColors) })
        for (let i = 0; i < 7; i++) for (let k = 0; k < 8; k++) {
            this.#stack(ship + side * (-s.length / 2 + 38 + i * (c.length + 1.4)), deck, shipZ + (k - 3.5) * (c.width + 0.1), this.random.int(2, 4))
        }
    }

    #stack(x, y, z, levels) {
        const { height } = this.m.port.container
        for (let n = 0; n < levels; n++) this.#put('container', x, y + n * height, z, 0, { color: this.random.pick(this.data.port.containerColors) })
    }

    // ── Refugio de barcos, noria y faro ───────────────────────────────

    /** Barcos amarrados en filas algo torcidas, cada uno con su luz. */
    #shelter() {
        const { rect: [x0, z0, x1, z1], count } = this.coast.shelter
        const { hulls, lamps } = this.data.shelter
        const r = this.random
        const { length, beam } = this.m.boat
        const cols = Math.floor((x1 - x0) / (beam * 3.6))
        const rows = Math.ceil(count / cols)
        for (let i = 0; i < count; i++) {
            const x = x0 + ((i % cols) + 0.5) * ((x1 - x0) / cols) + r.range(-1.5, 1.5)
            const z = z0 + (Math.floor(i / cols) + 0.5) * ((z1 - z0) / rows) + r.range(-3, 3)
            const scale = r.range(0.75, 1.3)
            const y = this.m.coast.seaLevel
            this.#put('boat', x, y, z, r.range(-0.25, 0.25) + (r.chance(0.3) ? Math.PI : 0), { scale: [scale, scale, scale], color: r.pick(hulls) })
            this.#lantern(x, y + 5.3 * scale, z, r.pick(lamps), r.range(2, 5), 0.55)
        }
    }

    /** Árboles repartidos al azar sin pisarse (dardos con distancia mínima) y farolas en el parque. */
    #lawn(lawn) {
        const { rect: [x0, z0, x1, z1], trees } = lawn
        const paths = lawnPaths(lawn, this.m.lawnPath.width)
        const r = this.random
        const { treeScale, lampSpacing } = this.data.park
        const y = this.m.curb + 0.1
        const placed = []
        for (let tries = 0; placed.length < trees && tries < trees * 12; tries++) {
            const [x, z] = [r.range(x0 + 3, x1 - 3), r.range(z0 + 3, z1 - 3)]
            if (placed.some((p) => Math.hypot(p[0] - x, p[1] - z) < 6.5)) continue
            placed.push([x, z])
            const [turn, scale] = [r.range(0, 6.28), this.#uniform(...treeScale)] // antes de descartar: así no se rebaraja el resto del litoral
            if (!WaterfrontPlanner.#onPath(paths, x, z, 1.5)) this.#put('tree', x, y, z, turn, { scale })
        }
        if (paths.length) return this.#pathLights(paths, y + this.m.lawnPath.height)
        for (let x = x0 + lampSpacing / 2; x < x1; x += lampSpacing) this.#lampAt(x, z1 + 1.2, Math.PI / 2, false)
        for (let x = x0 + lampSpacing; x < x1; x += lampSpacing) this.#put('bench', x, 0, z1 + 1.4, 0)
    }

    static #onPath = (paths, x, z, margin = 0) => paths.some(({ rect: [x0, z0, x1, z1] }) => x > x0 - margin && x < x1 + margin && z > z0 - margin && z < z1 + margin)

    /** Farolas a los lados del camino, alternando, con un banco enfrente. Ninguna en medio de un cruce. */
    #pathLights(paths, y) {
        const { lampSpacing, setback } = this.data.park.path
        for (const { axis, at, from, to } of paths) {
            const count = Math.round((to - from) / lampSpacing)
            const out = this.m.lawnPath.width / 2 + setback
            for (let i = 0; i < count; i++) {
                const s = from + ((i + 0.5) * (to - from)) / count
                const side = i % 2 ? 1 : -1
                const point = (t) => (axis === 'z' ? [at + t, s] : [s, at + t])
                const [lamp, bench] = [point(side * out), point(-side * out)]
                // El brazo de la farola y el frente del banco (+X y +Z locales) dan al camino
                const facing = axis === 'z' ? (side > 0 ? Math.PI : 0) : (side * Math.PI) / 2
                if (!WaterfrontPlanner.#onPath(paths, ...lamp)) this.#lampAt(...lamp, facing, false, y)
                if (i % 3 === 0 && !WaterfrontPlanner.#onPath(paths, ...bench)) this.#put('bench', bench[0], y, bench[1], facing - Math.PI / 2)
            }
        }
    }

    /** Mercado nocturno: dos hileras de puestos enfrentadas, con taburetes y guirnaldas de farolillos. */
    #market() {
        const { x: [x0, x1], rows } = this.coast.market
        const d = this.data.market
        const { width, depth, height } = this.m.stall
        const r = this.random
        for (const { z, facing } of rows) {
            const rotY = facing > 0 ? 0 : Math.PI
            for (let x = x0 + d.spacing / 2; x < x1; x += d.spacing) {
                if (r.chance(d.gap)) continue
                const front = z + facing * (depth / 2)
                this.#put('stall', x, 0, z, rotY, { color: r.pick(d.awnings) })
                this.#put('shopfront', x, 1.1, z - facing * (depth / 2 - 0.1), rotY, { scale: [width - 0.6, 1.3, 1], color: r.pick(d.glows), glow: r.range(1.2, 2) })
                this.#put('signBand', x, height - 0.05, front + facing * 0.15, rotY, { scale: [width * r.range(0.5, 0.95), 0.5, 1], color: r.pick(d.signs), glow: 1.7 })
                this.#put('lightPool', x, 0, front + facing * 1.2, 0, { scale: [d.pool.radius, 1, d.pool.radius], color: d.glows[0], glow: d.pool.glow })
                for (let i = 0; i < r.int(0, 4); i++) this.#put('stool', x + r.range(-2, 2), 0, front + facing * r.range(0.9, 2.2), 0, { color: r.pick(d.awnings) })
            }
        }
        // Farolillos sobre el pasillo, en catenaria
        const [za, zb] = rows.map((row) => row.z)
        for (let x = x0 + 5; x < x1; x += d.spacing * 1.5) {
            for (let i = 1; i < 6; i++) {
                const t = i / 6
                this.#lantern(x, height + 1.5 - 4 * t * (1 - t) * 0.8, za + (zb - za) * t, d.lanternColors[i % 3], 3.2, 0.5)
            }
        }
        // Dos farolas por tramo: aportan luz REAL al pasillo cuando la cámara se acerca
        for (let x = x0 + 14; x < x1; x += 34) this.#lampAt(x, (za + zb) / 2, 0, true)
    }

    #landmarks() {
        const { wheel, lighthouse } = this.coast
        const w = this.data.wheel
        this.#put('wheel', wheel[0], this.m.curb, wheel[1])
        this.#pool(wheel[0], wheel[1], w.pool, w.color, w.glow)
        this.#lantern(lighthouse[0], this.m.lighthouse.height + 1.2, lighthouse[1], '#fff1cf', 14, 5)
    }

    // ── Rompeolas ─────────────────────────────────────────────────────

    #breakwater({ points, beacon }) {
        const { breakwater: b, seaLevel } = this.m.coast
        const w = this.data.breakwater
        const top = seaLevel + b.height
        const r = this.random
        // Tetrápodos en el lado de mar abierto: dos hileras desordenadas
        for (const offset of w.tetrapods.offsets) {
            this.#strip(points, { spacing: w.tetrapods.spacing, offset: -offset }, (x, z) =>
                this.#put('tetrapod', x + r.range(-1, 1), seaLevel + r.range(0.2, 1.4), z + r.range(-1, 1), r.range(0, 6.28), { scale: this.#uniform(0.85, 1.25) })
            )
        }
        // Balizamiento de entrada: al entrar (hacia −Z) queda el rojo a babor (oeste) y el verde a estribor
        const light = this.data.channel[beacon[0] < 0 ? 'port' : 'starboard']
        this.#lantern(beacon[0], top + b.beacon.height - 0.2, beacon[1], light.color, light.glow, 2.6)
        this.#strip(points, w.lanterns, (x, z) => this.#lantern(x, top + 0.9, z, w.lanterns.color, 3, 0.7))
    }
}
