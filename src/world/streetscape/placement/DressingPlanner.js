import Random from '../../../utils/Random.js'

/**
 * DressingPlanner — viste los edificios con ID según cityPlan.buildingOverrides (sprint D4).
 *
 *   planta baja  → por cada cara elegida, locales de `bay` m: escaparate, persiana o vestíbulo,
 *                  pilares entre locales, franja de rótulo y toldo
 *   rótulos      → los `shopNames` salen como letreros lightbox de Signage (Fase 7)
 *   fachada      → aires acondicionados al azar (densidad) en las caras `acFaces`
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
    constructor(buildings, data, m, seed = 1) {
        this.buildings = buildings.filter((b) => b.id && b.overrides)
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
            if (o.groundFloor) for (const face of faces) this.#groundFloor(b, face, rng, names)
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

    #groundFloor(b, face, rng, names) {
        const o = b.overrides
        const g = this.m.groundFloor
        const d = this.data
        const base = b.masses.find((mass) => (mass.y ?? 0) < 0.5) ?? b.masses[0]
        const line = DressingPlanner.#faceLine(base.rect, face)
        const n = Math.max(1, Math.round(line.length / g.bay))
        const bay = line.length / n
        const kind = o.groundFloor
        const lobbyBay = Math.floor(n / 2)

        for (let i = 0; i < n; i++) {
            const t = (i + 0.5) * bay
            // Pilar entre locales (y en los extremos)
            this.#push('pier', DressingPlanner.#at(line, face, i * bay + (i === 0 ? 0.25 : 0), 0.1), 0, face, { scale: [1, g.height, 1] })
            const shut = kind === 'shutters' || (kind === 'shops' && rng.chance(d.shutteredShare))
            const lobby = kind === 'lobby'
            const width = bay - 0.6

            if (lobby && i !== lobbyBay) continue // vestíbulo: solo el local central tiene puerta
            if (shut) {
                this.#push('shutter', DressingPlanner.#at(line, face, t, 0.06), 0, face, { scale: [width, g.glass + 0.2, 1], color: rng.pick(d.shutters) })
            } else {
                const glass = kind === 'bank' ? '#dfe9ff' : rng.pick(d.shopGlass)
                const glow = lobby ? 2.2 : rng.range(1.1, 1.7)
                this.#push('shopfront', DressingPlanner.#at(line, face, t, 0.06), 0.15, face, { scale: [width, g.glass, 1], color: glass, glow })
            }

            // Rótulo: con texto (Signage) si queda alguno; si no, franja de color en las tiendas abiertas
            const bandY = g.glass + 0.15 + g.band / 2 + 0.1
            if (names.length && !lobby && (!shut || kind === 'shutters')) {
                const [x, z] = DressingPlanner.#at(line, face, t, 0.32)
                this.signs.push({
                    name: `${b.id} · ${names[0]}`,
                    kind: 'lightbox',
                    text: names.shift(),
                    color: '#ffffff',
                    background: rng.pick(d.bands),
                    position: [x, bandY, z],
                    size: [Math.min(width, 5.5), g.band + 0.3],
                    facing: FACES[face].facing,
                    intensity: 1.6
                })
            } else if (!shut && !lobby && kind !== 'bank') {
                this.#push('signBand', DressingPlanner.#at(line, face, t, 0.15), bandY, face, { scale: [width, g.band, 1], color: rng.pick(d.bands), glow: 1.4 })
            }

            if (o.awning && !shut) {
                this.#push('awning', DressingPlanner.#at(line, face, t, 0.02), g.glass + 0.2, face, { scale: [bay - 0.3, 1, o.awning.depth], color: o.awning.color })
            }
        }
        // Último pilar
        this.#push('pier', DressingPlanner.#at(line, face, line.length - 0.25, 0.1), 0, face, { scale: [1, g.height, 1] })
    }

    // ── Aires acondicionados ─────────────────────────────────────────

    #acUnits(b, face, density, rng) {
        const ac = this.m.acUnit
        const floor = 3
        for (const mass of b.masses) {
            if (mass.role === 'crown' || mass.role === 'spire') continue
            const y0 = (mass.y ?? 0) + ((mass.y ?? 0) < 0.5 ? this.m.groundFloor.height + 1.5 : 1.5)
            const top = (mass.y ?? 0) + mass.height - 1.5
            const line = DressingPlanner.#faceLine(mass.rect, face)
            const cols = Math.floor((line.length - 2) / 2.8)
            if (cols < 1) continue
            const step = (line.length - 2) / cols
            for (let y = y0; y < top; y += floor) {
                for (let c = 0; c < cols; c++) {
                    if (!rng.chance(density)) continue
                    const t = 1 + (c + 0.5) * step + rng.range(-0.4, 0.4)
                    this.#push('acUnit', DressingPlanner.#at(line, face, t, ac.depth / 2), y + 0.2, face, { color: rng.pick(['#d8d6d0', '#c4c2bc', '#b0aea8']) })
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
