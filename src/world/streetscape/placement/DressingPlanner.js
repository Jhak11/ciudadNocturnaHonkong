import Random from '../../../utils/Random.js'
import WindowTypology from '../../city/layout/WindowTypology.js'

/**
 * DressingPlanner — viste los edificios con ID según cityPlan.buildingOverrides (sprint D4).
 *
 *   planta baja  → por cada cara elegida, locales de `bay` m: escaparate, persiana o vestíbulo,
 *                  pilares entre locales, franja de rótulo y toldo
 *   rótulos      → los `shopNames` salen como letreros lightbox de Signage (Fase 7)
 *   fachada      → aires acondicionados al azar (densidad) en las caras `acFaces`, ALINEADOS con la
 *                  rejilla de ventanas del shader (WindowTypology): bajo la ventana o, en las
 *                  pareadas, en el muro entre dos habitaciones. Nunca encima de un letrero.
 *   saliente     → `ledge`: losa y antepecho corridos sobre la planta baja (balcón del primer piso)
 *   azotea       → depósito de agua, antenas con luz roja, parabólica
 *
 * Devuelve colocaciones con el mismo formato que StreetscapePlanner (más `scale` y `color`) y las
 * definiciones de letrero. Datos puros: sin Three.js. Con la misma semilla e ID, el mismo resultado.
 */

// Cara → normal hacia fuera y giro: la cara +Z de un elemento de la biblioteca mira a la normal
const FACES = {
    '+x': { normal: [1, 0], rotY: Math.PI / 2, facing: 'x' },
    '-x': { normal: [-1, 0], rotY: -Math.PI / 2, facing: '-x' },
    '+z': { normal: [0, 1], rotY: 0, facing: 'z' },
    '-z': { normal: [0, -1], rotY: Math.PI, facing: '-z' }
}

export default class DressingPlanner {
    /** @param {object[]} signs  letreros del plan (cityPlan.signs): los aires no los tapan */
    constructor(buildings, data, m, seed = 1, signs = []) {
        this.buildings = buildings.filter((b) => b.id && b.overrides)
        this.planSigns = signs
        this.data = data
        this.m = m.props
        this.seed = seed
        this.placements = []
        this.signs = []
    }

    generate() {
        for (const b of this.buildings) {
            this.current = b.id // etiqueta de las colocaciones: el ID del edificio
            const o = b.overrides
            const rng = new Random(this.seed ^ DressingPlanner.#hash(b.id))
            const faces = o.faces ?? [b.id.startsWith('AD') ? '-x' : '+x']
            const names = [...(o.shopNames ?? [])] // compartidos entre caras: cada nombre sale una vez
            if (o.groundFloor) for (const face of faces) this.#groundFloor(b, face, rng, names, (o.signFaces ?? faces).includes(face))
            if (o.acUnits) for (const face of o.acFaces ?? faces) this.#acUnits(b, face, o.acUnits, rng)
            if (o.roof) this.#roof(b, o.roof, rng)
        }
        return { placements: this.placements, signs: this.signs }
    }

    static #hash(text) {
        let h = 2166136261
        for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
        return h >>> 0
    }

    /** Recorrido de una cara de una masa: inicio, dirección a lo largo y longitud. */
    static #faceLine([x0, z0, x1, z1], face) {
        if (face === '+x') return { origin: [x1, z0], along: [0, 1], length: z1 - z0 }
        if (face === '-x') return { origin: [x0, z1], along: [0, -1], length: z1 - z0 }
        if (face === '+z') return { origin: [x1, z1], along: [-1, 0], length: x1 - x0 }
        return { origin: [x0, z0], along: [1, 0], length: x1 - x0 }
    }

    /** Punto de la cara: t metros a lo largo, `out` metros hacia fuera. */
    static #at(line, face, t, out) {
        const n = FACES[face].normal
        return [line.origin[0] + line.along[0] * t + n[0] * out, line.origin[1] + line.along[1] * t + n[1] * out]
    }

    #push(type, [x, z], y, face, extra = {}) {
        this.placements.push({ type, x, y, z, rotY: FACES[face].rotY, label: this.current, ...extra })
    }

    // ── Planta baja ──────────────────────────────────────────────────

    /**
     * Locales de una cara. Si la masa de la planta baja tiene ventanas pareadas, los locales usan
     * SUS módulos (mismo número que el shader): escaparate, pilar y rótulo quedan bajo cada par.
     * @param signed  si la cara lleva franjas y rótulos (en H01 la cara +z ya tiene los suyos medidos)
     */
    #groundFloor(b, face, rng, names, signed) {
        const o = b.overrides
        const g = this.m.groundFloor
        const d = this.data
        const base = b.masses.find((mass) => (mass.y ?? 0) < 0.5) ?? b.masses[0]
        const line = DressingPlanner.#faceLine(base.rect, face)
        const grid = WindowTypology.grid(base, b, line.length)
        const paired = grid?.w.type === 4
        const n = paired ? grid.bays : Math.max(1, Math.round(line.length / g.bay))
        const bay = line.length / n
        const height = paired ? grid.base : g.height // alto de la planta baja
        const glassH = g.glass + (height - g.height)
        const bandY = glassH + 0.15 + 0.1 + g.band / 2
        const kind = o.groundFloor
        const lobbyBay = Math.floor(n / 2)

        for (let i = 0; i <= n; i++) {
            // Pilares en los límites de los locales (los extremos, metidos 0.25 m)
            const t = Math.min(Math.max(i * bay, 0.25), line.length - 0.25)
            this.#push('pier', DressingPlanner.#at(line, face, t, 0.1), 0, face, { scale: [1, height, 1] })
        }
        for (let i = 0; i < n; i++) {
            const t = (i + 0.5) * bay
            const width = bay - 0.6
            const lobby = kind === 'lobby'
            if (lobby && i !== lobbyBay) continue // vestíbulo: solo el local central tiene puerta
            const shut = kind === 'shutters' || (kind === 'shops' && rng.chance(d.shutteredShare))

            if (shut) {
                this.#push('shutter', DressingPlanner.#at(line, face, t, 0.06), 0, face, { scale: [width, glassH + 0.2, 1], color: rng.pick(d.shutters) })
            } else {
                const glass = kind === 'bank' ? '#dfe9ff' : rng.pick(d.shopGlass)
                this.#push('shopfront', DressingPlanner.#at(line, face, t, 0.06), 0.15, face, { scale: [width, glassH, 1], color: glass, glow: lobby ? 0.8 : rng.range(0.35, 0.6) }) // con exposición 2.4, > 0.8 ya sale blanco
                // Montante central: el escaparate repite el par de ventanas de encima
                if (o.mullion) this.#push('pier', DressingPlanner.#at(line, face, t, 0.08), 0.15, face, { scale: [0.24, glassH, 0.6] })
            }

            // Rótulo: todos del mismo ancho y a la misma altura, centrados en su local. Con texto
            // (Signage) mientras queden nombres; si no, franja de color. También sobre las persianas
            if (!signed || lobby || kind === 'bank' && !names.length) continue
            if (names.length) {
                const [x, z] = DressingPlanner.#at(line, face, t, 0.27)
                this.signs.push({
                    name: `${b.id} · ${names[0]}`,
                    kind: 'lightbox',
                    text: names.shift(),
                    color: '#ffffff',
                    background: rng.pick(d.bands),
                    position: [x, bandY, z],
                    size: [width, g.band],
                    facing: FACES[face].facing,
                    intensity: 1.6
                })
            } else if (kind !== 'bank') {
                this.#push('signBand', DressingPlanner.#at(line, face, t, 0.26), bandY, face, { scale: [width, g.band, 1], color: rng.pick(d.bands), glow: shut ? 0.25 : 0.55 })
            }

            if (o.awning && !shut) {
                this.#push('awning', DressingPlanner.#at(line, face, t, 0.02), glassH + 0.2, face, { scale: [bay - 0.3, 1, o.awning.depth], color: o.awning.color })
            }
        }

        // Saliente corrido sobre la planta baja: losa + antepecho (el balcón del primer piso)
        if (o.ledge) {
            const mid = DressingPlanner.#at(line, face, line.length / 2, 0)
            const along = line.length + 2 * o.ledge.depth // dobla la esquina
            this.#push('slab', mid, height - 0.3, face, { scale: [along, 0.3, o.ledge.depth] })
            const front = DressingPlanner.#at(line, face, line.length / 2, o.ledge.depth - 0.12)
            this.#push('slab', front, height, face, { scale: [along, 0.75, 0.12] })
        }
    }

    // ── Aires acondicionados ─────────────────────────────────────────

    /** ¿Tapa un letrero del plan o de las plantas bajas? (misma cara, a menos de 2 m del plano) */
    #onSign(face, x, y, z, half = 0.6) {
        const facing = FACES[face].facing
        const axis = facing.endsWith('x') ? 0 : 2
        for (const s of [...this.planSigns, ...this.signs]) {
            if ((s.facing ?? 'z') !== facing) continue
            const [sx, sy, sz] = s.position
            if (Math.abs((axis === 0 ? sx - x : sz - z)) > 2) continue
            const along = axis === 0 ? z - sz : x - sx
            if (Math.abs(along) < s.size[0] / 2 + half && Math.abs(y - sy) < s.size[1] / 2 + half) return true
        }
        return false
    }

    #acUnits(b, face, density, rng) {
        const ac = this.m.acUnit
        for (const mass of b.masses) {
            const line = DressingPlanner.#faceLine(mass.rect, face)
            const grid = WindowTypology.grid(mass, b, line.length)
            if (!grid || grid.w.type === 3 || grid.w.type === 8) continue // sin ventanas, o fachada de vidrio (sin aparatos)
            const { w, bays, floors, floorHeight, base } = grid
            const bay = line.length / bays
            const y0 = mass.y ?? 0
            const paired = w.type === 4
            // Altura del aparato dentro del piso: bajo el alféizar o, en las pareadas, a media altura
            const center = { 0: 0.55, 1: 0.64, 2: 0.55, 5: 0.55, 6: 0.55, 7: 0.65, 9: 0.55 }[w.type] ?? 0.5
            const sill = floorHeight * (center - w.height / 2) - ac.height / 2 - 0.08
            for (let k = 0; k < floors; k++) {
                const floorBase = y0 + base + k * floorHeight
                if (floorBase < this.m.groundFloor.height + 0.5) continue // la planta baja no lleva
                const y = paired ? floorBase + floorHeight * 0.35 : floorBase + sill
                if (y - ac.height / 2 < floorBase + 0.05) continue
                // Columnas: el centro de cada módulo o, en las pareadas, el muro entre dos módulos
                for (let c = paired ? 1 : 0; c < bays; c++) {
                    if (!rng.chance(density)) continue
                    const t = paired ? c * bay : (c + 0.5) * bay
                    const [x, z] = DressingPlanner.#at(line, face, t, ac.depth / 2)
                    if (this.#onSign(face, x, y, z)) continue
                    this.#push('acUnit', [x, z], y, face, { color: rng.pick(['#d8d6d0', '#c4c2bc', '#b0aea8']) })
                }
            }
        }
    }

    // ── Azotea ───────────────────────────────────────────────────────

    #roof(b, items, rng) {
        // Azotea más alta (sin contar agujas)
        const masses = b.masses.filter((mass) => mass.role !== 'spire')
        const top = masses.reduce((best, mass) => ((mass.y ?? 0) + mass.height > (best.y ?? 0) + best.height ? mass : best))
        const [x0, z0, x1, z1] = top.rect
        const y = (top.y ?? 0) + top.height
        const spot = (margin) => [rng.range(x0 + margin, x1 - margin), rng.range(z0 + margin, z1 - margin)]
        for (const item of items) {
            if (item === 'waterTank') {
                const [x, z] = spot(2.5)
                this.placements.push({ type: 'waterTank', x, y, z, rotY: 0, label: b.id })
            } else if (item === 'antennas') {
                for (let i = 0; i < 3; i++) {
                    const [x, z] = spot(1)
                    this.placements.push({ type: 'antenna', x, y, z, rotY: 0, label: b.id, scale: [1, rng.range(0.6, 1.4), 1] })
                }
            } else if (item === 'dish') {
                const [x, z] = spot(1.5)
                this.placements.push({ type: 'dish', x, y, z, rotY: rng.range(0, Math.PI * 2), label: b.id })
            }
        }
    }
}
