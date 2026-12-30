import Random from '../../../utils/Random.js'
import WindowTypology from '../../city/layout/WindowTypology.js'
import GroundFloor from './GroundFloor.js'
import { FACES, faceLine, pointOn } from './facade.js'

/**
 * DressingPlanner — viste los edificios con ID según cityPlan.buildingOverrides (sprint D4).
 *
 *   planta baja  → por cada cara elegida, la construye GroundFloor (compartida con ShopStreetPlanner)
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
        this.groundFloor = new GroundFloor(data, m.props, { placements: this.placements, signs: this.signs })
    }

    generate() {
        for (const b of this.buildings) {
            this.current = b.id // etiqueta de las colocaciones: el ID del edificio
            const o = b.overrides
            const rng = new Random(this.seed ^ DressingPlanner.#hash(b.id))
            const faces = o.faces ?? [b.id.startsWith('AD') ? '-x' : '+x']
            const names = [...(o.shopNames ?? [])] // compartidos entre caras: cada nombre sale una vez
            const { groundFloor: kind, awning, mullion, ledge } = o
            // En H01 la cara +z ya tiene sus rótulos medidos: `signFaces` la deja sin ellos
            if (kind) for (const face of faces) this.groundFloor.build(b, face, rng, { label: b.id, kind, names, signed: (o.signFaces ?? faces).includes(face), awning, mullion, ledge })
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

    #push(type, [x, z], y, face, extra = {}) {
        this.placements.push({ type, x, y, z, rotY: FACES[face].rotY, label: this.current, ...extra })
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
            const line = faceLine(mass.rect, face)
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
                    const [x, z] = pointOn(line, face, t, ac.depth / 2)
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
