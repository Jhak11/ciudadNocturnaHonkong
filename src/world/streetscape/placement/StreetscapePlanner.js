import entrancePath from '../../entities/entrancePath.js'
import Sections from './Sections.js'
import Occupancy, { LAYER } from './Occupancy.js'
import DressingPlanner from './DressingPlanner.js'
import Random from '../../../utils/Random.js'

/**
 * StreetscapePlanner — DÓNDE va cada elemento del mobiliario urbano (sprints D0–D2).
 *
 * Como CityPlanner: recibe datos y devuelve datos, sin Three.js (se ejecuta también en Node, en
 * tools/streetscape-report.mjs). Streetscape convierte el resultado en InstancedMesh.
 *
 * Orden = prioridad. Lo primero ocupa la rejilla y lo siguiente se adapta:
 *   1. zonas vetadas: pies de las entidades, marquesina de la parada
 *   2. semáforos y balizas (junto a los pasos: van antes de marcar los pasos)
 *   3. pasos de cebra (+ margen en las aceras), marcas viales, caja amarilla
 *   4. farolas (toda la avenida)
 *   5. barandillas (se cortan solas en pasos y pies)
 *   6. bolardos en las esquinas
 *   7. composición de cada sección (bancos, maceteros)
 *   8. papeleras
 *   9. vehículos (sprint D3): en la calzada, fuera de pasos y pies
 *  10. planta baja, fachadas y azoteas de los edificios con ID (sprint D4, DressingPlanner)
 *
 * Resultado:
 *   placements: [{ type, x, y, z, rotY, label, scale?, color?, glow?, lights?, data? }]
 *   signs:      letreros lightbox de las plantas bajas (para Signage)
 *   markings:   [{ material, x, z, w, d, rotY }]   rectángulos planos sobre el asfalto
 *   lamps:      posiciones de las cabezas de farola (para Lighting)
 *   rejected:   { tipo: n }   colocaciones descartadas por la rejilla
 */
export default class StreetscapePlanner {
    /**
     * @param {object} layout  resultado de CityPlanner
     * @param {object} plan    cityPlan (entidades, avenida)
     * @param {object} data    config/streetscape.js
     * @param {object} m       config/measurements.js
     */
    constructor(layout, plan, data, m) {
        this.layout = layout
        this.plan = plan
        this.data = data
        this.m = m
        this.sections = new Sections(layout, data, m)
        this.avenue = layout.avenue
        const [z0, z1] = data.scene.z
        this.grid = new Occupancy([-110, z0 - 10, 110, z1 + 10], 0.25) // 25 cm: más fino que una barandilla
        this.placements = []
        this.markings = []
        this.rejected = {}
    }

    generate() {
        this.#reserve()
        this.#crosswalkGeometry()
        this.#signals()
        this.#markCrosswalks()
        this.#lamps()
        this.#railings()
        this.#bollards()
        this.#compositions()
        this.#bins()
        this.#vehicles()
        const dressing = new DressingPlanner(this.layout.buildings, this.data.dressing, this.m, this.plan.seed, this.plan.signs).generate()
        this.placements.push(...dressing.placements)
        return {
            signs: dressing.signs,
            placements: this.placements,
            markings: this.markings,
            lamps: this.lamps,
            rejected: this.rejected,
            sections: this.sections,
            crosswalks: this.crosswalks
        }
    }

    // ── Utilidades ────────────────────────────────────────────────────

    /** Intenta colocar un elemento; si choca con `mask`, lo descarta y lo cuenta. */
    #place(type, x, y, z, rotY, mask, data = {}) {
        const size = this.data.footprints[type]
        if (size) {
            const rect = Occupancy.footprint(x, z, size, rotY)
            if (!this.grid.tryPlace(rect, mask, LAYER.PROP)) {
                this.rejected[type] = (this.rejected[type] ?? 0) + 1
                return false
            }
        }
        this.placements.push({ type, x, y, z, rotY, label: this.sections.labelAt(z), ...data })
        return true
    }

    #flat(material, x, z, w, d, rotY = 0) {
        this.markings.push({ material, x, z, w, d, rotY })
    }

    // ── 1. Zonas vetadas ──────────────────────────────────────────────

    #reserve() {
        for (const [name, radius] of Object.entries(this.data.entityFeet)) {
            const e = this.plan.entities[name]
            if (!e) continue
            const [x, , z] = e.position
            if (e.footprint) for (const [x0, z0, x1, z1] of Array.isArray(e.footprint[0]) ? e.footprint : [e.footprint]) this.grid.mark([x + x0, z + z0, x + x1, z + z1], LAYER.FEET)
            else this.grid.markCircle(x, z, radius, LAYER.FEET)
            // Pisadas de su llegada por la avenida: pares, pie izquierdo (+x); impares, derecho
            if (!e.entrance) continue
            const [x0, z0, x1, z1] = e.entrance.foot
            for (let i = 0; i < e.entrance.steps; i++) {
                const [bx, bz] = entrancePath(e, i)
                this.grid.mark(i % 2 ? [bx - x1, bz + z0, bx - x0, bz + z1] : [bx + x0, bz + z0, bx + x1, bz + z1], LAYER.FEET)
            }
        }
        const stop = this.avenue.bands.find((b) => b.tramStop)
        if (stop) this.grid.mark([stop.x0, stop.tramStop.z0, stop.x1, stop.tramStop.z1], LAYER.RESERVED)
    }

    // ── 3a. Geometría de los pasos (antes de los semáforos, que se apoyan en ella) ──

    #crosswalkGeometry() {
        const c = this.data.crossings
        const a = this.avenue
        this.crosswalks = { avenue: [], side: [] }

        for (const crossing of this.sections.crossings) {
            const north = { za: crossing.z1 + c.avenueCrosswalk.gap, crossing, side: 'north' }
            north.zb = north.za + c.avenueCrosswalk.width
            this.crosswalks.avenue.push(north)
            if (c.bothSides.includes(crossing.section)) {
                const south = { zb: crossing.z0 - c.avenueCrosswalk.gap, crossing, side: 'south' }
                south.za = south.zb - c.avenueCrosswalk.width
                this.crosswalks.avenue.push(south)
            }
            for (const [key, dir] of [['left', -1], ['right', 1]]) {
                const { offset, width } = c.sideCrosswalk[key]
                const xc = (dir < 0 ? a.x0 : a.x1) + dir * offset
                this.crosswalks.side.push({ xc, width, dir, crossing })
            }
        }
        // Paso a mitad de manzana junto a la parada (sus franjas ya las dibuja Avenue)
        for (const { z, width } of a.crosswalks ?? []) {
            this.crosswalks.avenue.push({ za: z - width / 2, zb: z + width / 2, crossing: null, side: 'mid', painted: true })
        }
    }

    // ── 2. Semáforos y balizas (sprint D2) ───────────────────────────

    /**
     * Grupos de señal (el shader decide qué lente se enciende según el grupo y el ciclo de 60 s):
     *   0  vehículos de la avenida      1  vehículos de la calle transversal
     *   2  peatones que cruzan la avenida (van con la calle transversal)
     *   3  peatones que cruzan la calle transversal (van con la avenida)
     */
    #signals() {
        const s = this.sections
        const a = this.avenue
        const step = this.data.crossings.signals.phaseStep
        const pole = (x, z, strip) => this.#place('signalPole', x, s.strips[strip].y, z, 0, LAYER.FEET | LAYER.PROP)
        const head = (type, x, y, z, rotY, group, phase) => this.placements.push({ type, x, y, z, rotY, label: s.labelAt(z), data: { group, phase } })
        const vAt = this.m.props.vehicleHead.at
        const pAt = this.m.props.pedHead.at
        // rotY: la cara de la cabeza (+Z local) mira hacia +Z (0), +X (π/2), −Z (π), −X (−π/2)
        const PI = Math.PI

        for (const cw of this.crosswalks.avenue) {
            const phase = (cw.crossing?.index ?? 7) * step
            // Borde norte: los vehículos que bajan (P2, hacia −Z) llegan desde +Z
            const zn = cw.zb + 0.5
            for (const strip of ['AI', 'MV']) {
                const x = strip === 'AI' ? a.x0 - 0.7 : s.center('MV')
                if (!pole(x, zn, strip)) continue
                const y = s.strips[strip].y
                head('vehicleHead', x, y + vAt, zn + 0.18, 0, 0, phase)
                if (strip === 'AI') head('pedHead', x + 0.18, y + pAt, zn, PI / 2, 2, phase)
            }
            // Borde sur: los que suben (P3, P4, hacia +Z) llegan desde −Z
            const zs = cw.za - 0.5
            for (const strip of ['MC', 'IP', 'AD']) {
                const x = strip === 'AD' ? a.x1 + 0.7 : s.center(strip)
                if (!pole(x, zs, strip)) continue
                const y = s.strips[strip].y
                head('vehicleHead', x, y + vAt, zs - 0.18, PI, 0, phase)
                if (strip === 'AD') head('pedHead', x - 0.18, y + pAt, zs, -PI / 2, 2, phase)
            }
        }

        for (const cw of this.crosswalks.side) {
            const { crossing } = cw
            const phase = crossing.index * step
            const x = cw.xc + cw.dir * (cw.width / 2 + 0.6) // al lado exterior del paso (la esquina es de la avenida)
            const strip = cw.dir < 0 ? 'AI' : 'AD'
            const y = s.strips[strip].y
            const zn = crossing.z1 + 0.6
            if (pole(x, zn, strip)) {
                head('pedHead', x, y + pAt, zn - 0.18, PI, 3, phase)
                head('vehicleHead', x + cw.dir * 0.18, y + vAt, zn, (cw.dir * PI) / 2, 1, phase)
            }
            const zs = crossing.z0 - 0.6
            if (pole(x, zs, strip)) head('pedHead', x, y + pAt, zs + 0.18, 0, 3, phase)
        }

        // Balizas "keep left" en la punta de las medianas sin valla que ve el tráfico que baja (−Z).
        // En la otra punta ya está el poste del semáforo
        for (const crossing of s.crossings) {
            for (const strip of ['MC', 'IP']) {
                this.#place('keepLeft', s.center(strip), s.strips[strip].y, crossing.z0 - 0.4, 0, LAYER.FEET | LAYER.PROP | LAYER.RESERVED)
            }
        }
    }

    // ── 3b. Pasos de cebra, marcas y caja amarilla ───────────────────

    #markCrosswalks() {
        const c = this.data.crossings
        const a = this.avenue
        const s = this.sections
        const isMedian = (x) => ['MV', 'MC', 'IP'].some((id) => x > s.strips[id].x0 && x < s.strips[id].x1)

        for (const cw of this.crosswalks.avenue) {
            // Margen: corta barandillas (aceras y mediana) y aparta el mobiliario. A lo largo de z
            // solo medio margen: la esquina (bolardos) queda libre
            this.grid.mark([a.x0 - 3, cw.za - c.apron / 2, a.x1 + 3, cw.zb + c.apron / 2], LAYER.CROSSWALK)
            if (cw.painted) continue
            // Franjas de 0.5 m cada metro, largas en la dirección del tráfico (z)
            for (let x = a.x0 + 0.5; x < a.x1; x += 1) if (!isMedian(x)) this.#flat('crosswalk', x, (cw.za + cw.zb) / 2, 0.5, cw.zb - cw.za)
        }

        for (const cw of this.crosswalks.side) {
            const { z0, z1 } = cw.crossing
            this.grid.mark([cw.xc - cw.width / 2 - c.apron / 2, z0 - 3, cw.xc + cw.width / 2 + c.apron / 2, z1 + 3], LAYER.CROSSWALK)
            // El tráfico de la calle va en x: franjas largas en x, repetidas a lo ancho de la calle
            for (let z = z0 + 0.5; z < z1; z += 1) this.#flat('crosswalk', cw.xc, z, cw.width, 0.5)
        }

        // Líneas de detención: P2 (baja, hacia −Z) antes del paso norte; P3 y P4 (suben) antes del
        // cruce, o del paso sur si lo hay
        const { width: lw, gap } = c.stopLine
        const bandLine = (strip, z) => this.#flat('roadLine', s.center(strip), z, s.strips[strip].x1 - s.strips[strip].x0, lw)
        for (const crossing of s.crossings) {
            const north = this.crosswalks.avenue.find((cw) => cw.crossing === crossing && cw.side === 'north')
            const south = this.crosswalks.avenue.find((cw) => cw.crossing === crossing && cw.side === 'south')
            bandLine('P2', north.zb + gap)
            for (const strip of ['P3', 'P4']) bandLine(strip, (south ? south.za : crossing.z0) - gap)
        }

        // Caja amarilla: marco + rayado en diagonal (dos familias a ±45°)
        const yb = c.yellowBox
        const crossing = s.crossings.find((x) => x.section === yb.section)
        if (crossing) this.#yellowBox([a.x0 + yb.inset, crossing.z0 + yb.inset, a.x1 - yb.inset, crossing.z1 - yb.inset])
    }

    #yellowBox([x0, z0, x1, z1]) {
        const t = 0.3
        this.#flat('crosswalk', (x0 + x1) / 2, z0, x1 - x0, t)
        this.#flat('crosswalk', (x0 + x1) / 2, z1, x1 - x0, t)
        this.#flat('crosswalk', x0, (z0 + z1) / 2, t, z1 - z0)
        this.#flat('crosswalk', x1, (z0 + z1) / 2, t, z1 - z0)
        // Rectas x + z = u (dirección (1, −1)) y x − z = v (dirección (1, 1)), recortadas a la caja
        const spacing = 3.5
        for (const sign of [1, -1]) {
            const uMin = sign > 0 ? x0 + z0 : x0 - z1
            const uMax = sign > 0 ? x1 + z1 : x1 - z0
            for (let u = uMin + spacing / 2; u < uMax; u += spacing) {
                // z = sign·(u − x) → x ∈ [x0, x1] y z ∈ [z0, z1]
                const xa = Math.max(x0, sign > 0 ? u - z1 : u + z0)
                const xb = Math.min(x1, sign > 0 ? u - z0 : u + z1)
                if (xb - xa < 0.3) continue
                const xm = (xa + xb) / 2
                const zm = sign > 0 ? u - xm : xm - u
                this.#flat('crosswalk', xm, zm, (xb - xa) * Math.SQRT2, 0.22, (sign * Math.PI) / 4)
            }
        }
    }

    // ── 4. Farolas (como en la Fase 4, ahora respetando la rejilla en la escena) ──

    #lamps() {
        const a = this.avenue
        const s = this.sections
        const L = this.m.props.lamp
        const lines = [
            { x: a.x0 - 0.6, side: 1, strip: 'AI' },
            { x: a.x1 + 0.6, side: -1, strip: 'AD' },
            { x: s.center('MV'), side: 1, strip: 'MV' }
        ]
        this.lamps = []
        for (const { x, side, strip } of lines) {
            for (const [z0, z1] of s.rowsWithin(a.z0, a.z1)) {
                for (let z = z1 - L.spacing / 2; z > z0; z -= L.spacing) {
                    const rotY = side > 0 ? 0 : Math.PI
                    // En la mediana con valla, farola de doble brazo: ilumina las dos calzadas
                    const double = strip === 'MV'
                    if (!this.#place(double ? 'lampDouble' : 'lamp', x, s.strips[strip].y, z, rotY, LAYER.FEET | LAYER.CROSSWALK | LAYER.PROP, { side })) continue
                    this.lamps.push([x + side * L.arm, L.height - 0.3, z])
                    if (double) this.lamps.push([x - side * L.arm, L.height - 0.3, z])
                }
            }
        }
    }

    // ── 5. Barandillas (módulos de 2 m) ──────────────────────────────

    #railings() {
        const a = this.avenue
        const s = this.sections
        const r = this.data.base.railings
        const module = this.m.props.railing.module
        const mask = LAYER.FEET | LAYER.CROSSWALK | LAYER.RESERVED
        const thickness = 0.12
        const run = (x, y, z0, z1, alongX = false) => {
            for (let t = z0 + module / 2; t + module / 2 <= z1 + 0.01; t += module) {
                const [px, pz] = alongX ? [t, x] : [x, t]
                const rotY = alongX ? 0 : Math.PI / 2
                const rect = Occupancy.footprint(px, pz, [module, thickness], rotY)
                if (!this.grid.tryPlace(rect, mask, LAYER.RAILING)) {
                    this.rejected.railing = (this.rejected.railing ?? 0) + 1
                    continue
                }
                this.placements.push({ type: 'railing', x: px, y, z: pz, rotY, label: s.labelAt(pz) })
            }
        }
        const rows = s.rowsWithin(a.z0, a.z1)
        const [sz0, sz1] = this.data.scene.z
        if (r.curbs.AI) for (const [z0, z1] of rows) run(a.x0 - 0.25, s.strips.AI.y, z0, z1)
        if (r.curbs.AD) for (const [z0, z1] of s.rowsWithin(sz0, sz1)) run(a.x1 + 0.25, s.strips.AD.y, z0, z1)
        if (r.medianMV) for (const [z0, z1] of rows) run(s.center('MV'), s.strips.MV.y, z0, z1)

        // Esquinas: a lo largo del bordillo de la calle transversal, dejando la esquina para los bolardos
        const side = this.data.crossings.sideCrosswalk
        for (const crossing of s.crossings) {
            for (const z of [crossing.z1 + 0.25, crossing.z0 - 0.25]) {
                const leftEnd = a.x0 - side.left.offset - side.left.width / 2 - r.cornerLength
                run(z, s.strips.AI.y, leftEnd, a.x0 - 4, true)
                const rightEnd = a.x1 + side.right.offset + side.right.width / 2 + r.cornerLength
                run(z, s.strips.AD.y, a.x1 + 1, rightEnd, true)
            }
        }
    }

    // ── 6. Bolardos en las esquinas ──────────────────────────────────

    #bollards() {
        const a = this.avenue
        const s = this.sections
        const { perCorner, spacing } = this.data.base.bollards
        const mask = LAYER.FEET | LAYER.CROSSWALK | LAYER.PROP | LAYER.RAILING
        for (const crossing of s.crossings) {
            for (const z of [crossing.z1 + 0.3, crossing.z0 - 0.3]) {
                for (let k = 0; k < perCorner; k++) {
                    this.#place('bollard', a.x0 - 1 - k * spacing, s.strips.AI.y, z, 0, mask)
                    this.#place('bollard', a.x1 + 0.45 + k * spacing, s.strips.AD.y, z, 0, mask)
                }
            }
        }
    }

    // ── 7. Composición de cada sección ───────────────────────────────

    #compositions() {
        const a = this.avenue
        const s = this.sections
        const all = LAYER.FEET | LAYER.CROSSWALK | LAYER.PROP | LAYER.RAILING | LAYER.RESERVED
        for (const [sectionId, rules] of Object.entries(this.data.compositions)) {
            const section = s.sections.find((x) => x.id === sectionId)
            if (!section) continue
            for (const rule of rules) {
                if (rule.strip !== 'AI') continue // por ahora solo la acera ancha admite bancos y maceteros
                const y = s.strips.AI.y
                for (const [z0, z1] of s.rowsWithin(section.z0, section.z1)) {
                    for (let z = z1 - rule.start; z > z0 + 1; z -= rule.spacing) {
                        if (rule.rule === 'benches') {
                            // Pareja de bancos mirando a la calle (+X) y una papelera al lado
                            const x = a.x0 - 3.6
                            if (!this.#place('bench', x, y, z, Math.PI / 2, all)) continue
                            this.#place('bench', x, y, z - 2.1, Math.PI / 2, all)
                            this.#place('bin', x, y, z + 1.4, 0, all)
                        } else if (rule.rule === 'planters') {
                            this.#place('planter', a.x0 - 1.25, y, z, Math.PI / 2, all)
                        }
                    }
                }
            }
        }
    }

    // ── 8. Papeleras ─────────────────────────────────────────────────

    // ── 9. Vehículos ─────────────────────────────────────────────────

    #vehicles() {
        const v = this.data.vehicles
        const s = this.sections
        const rng = new Random(this.plan.seed * 31 + 7)
        const mask = LAYER.FEET | LAYER.CROSSWALK | LAYER.PROP | LAYER.RESERVED
        const deg = Math.PI / 180
        const place = (spec, x, z, rotY) => {
            const color = rng.pick(v.palette[spec.type])
            // lights: faros encendidos (abandonados con el motor en marcha) o apagados
            this.#place(spec.type, x, 0, z, rotY, mask, { color, lights: spec.lights ? 1 : 0 })
        }
        for (const sec of s.sections) {
            for (const spec of v[sec.id] ?? []) {
                const strip = s.strips[spec.strip]
                let x = strip.x0 + (strip.x1 - strip.x0) * (spec.at ?? 0.5)
                if (spec.track !== undefined) x = s.center(spec.strip) + (spec.track ? 1 : -1) * (this.m.tram.trackSpacing / 2)
                const heading = spec.dir > 0 ? 0 : Math.PI
                place(spec, x, spec.z, heading + (spec.yaw ?? 0) * deg)
            }
        }
        for (const spec of v.street ?? []) place(spec, spec.x, spec.z, spec.heading * deg)
    }

    #bins() {
        const a = this.avenue
        const s = this.sections
        const { spacing, strips } = this.data.base.bins
        const all = LAYER.FEET | LAYER.CROSSWALK | LAYER.PROP | LAYER.RAILING | LAYER.RESERVED
        const [sz0, sz1] = this.data.scene.z
        for (const strip of strips) {
            const x = strip === 'AI' ? a.x0 - 1.4 : a.x1 + 1.2
            for (const [z0, z1] of s.rowsWithin(sz0, sz1)) {
                for (let z = z1 - spacing / 2; z > z0 + 1; z -= spacing) {
                    // Si choca, prueba un poco antes o después
                    for (const dz of [0, 2, -2, 4, -4]) {
                        const rect = Occupancy.footprint(x, z + dz, this.data.footprints.bin)
                        if (!this.grid.isFree(rect, all)) continue
                        this.#place('bin', x, s.strips[strip].y, z + dz, 0, all)
                        break
                    }
                }
            }
        }
    }
}
