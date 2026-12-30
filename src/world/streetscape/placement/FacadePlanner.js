import Random from '../../../utils/Random.js'
import WindowTypology from '../../city/layout/WindowTypology.js'
import FacadeColors from '../../city/layout/FacadeColors.js'
import BuildingVolumes from './BuildingVolumes.js'
import { FACES, faceLine, pointOn } from './facade.js'

/**
 * FacadePlanner — balcones, miradores, aires, tendederos y bajantes en las fachadas de toda la ciudad.
 *
 * Mismo contrato que ShopStreetPlanner (datos → datos, sin Three.js). El shader ya PINTA cada tipo de
 * ventana; aquí se le da volumen a lo que sobresale, sobre la misma rejilla (WindowTypology.grid): de lejos
 * se ve lo pintado y de cerca se le suma la pieza, en el mismo sitio.
 *
 *   qué piezas    según la tipología de ventana del edificio (config/streetscape.js → facades.kits)
 *   dónde         en las cajas talladas (spec.forms), solo en las caras que dan a la calle (spec.shops.faces)
 *   sin chocar    BuildingVolumes descarta lo que se metería en otro brazo del edificio, en el vecino o en un letrero
 *
 * Las torres de oficinas se quedan lisas: son de vidrio. Los edificios hechos a mano los viste DressingPlanner.
 */
export default class FacadePlanner {
    /**
     * @param {object} layout    CityPlanner
     * @param {BuildingVolumes} volumes
     * @param {object} data      config/streetscape.js → facades
     * @param {object} m         config/measurements.js
     */
    constructor({ buildings }, volumes, data, m) {
        this.buildings = buildings.filter((b) => b.forms && b.shops)
        this.volumes = volumes
        this.taken = new BuildingVolumes([]) // las piezas ya puestas: en un rincón se tocan las de dos caras
        this.data = data
        this.m = m.props
        this.placements = []
    }

    generate() {
        for (const spec of this.buildings) {
            const rng = new Random(Math.floor(WindowTypology.hash(spec.name + 'fachada') * 4294967296))
            const pipeShade = rng.range(0.6, 0.95)
            for (const mass of spec.forms) {
                if (mass.role === 'crown') continue
                const kit = mass.role === 'podium' ? this.data.podium : this.data.kits[spec.typology.type]
                if (kit) for (const face of spec.shops.faces) this.#dress({ spec, mass, face, kit, rng, pipeShade })
            }
        }
        return { placements: this.placements }
    }

    #dress({ spec, mass, face, kit, rng, pipeShade }) {
        const line = faceLine(mass.rect, face)
        if (line.length < 3) return
        const { w, bays, floors, floorHeight } = WindowTypology.grid(mass, spec, line.length)
        const wall = { mass, face, line, color: FacadeColors.of(mass, spec) }
        const bay = line.length / bays
        const lowest = this.m.groundFloor.height + this.data.clear
        const columns = Array.from({ length: bays }, () => rng.chance(kit.column ?? 0)) // los miradores se apilan
        if (kit.pipes && bays > 3) this.#pipe(wall, rng.int(1, bays - 1) * bay, lowest, pipeShade)
        for (let k = 0; k < floors; k++) {
            const y = mass.y + k * floorHeight
            if (y < lowest) continue
            if (kit.balcony === 'floor') {
                this.#corridor(wall, y, kit.depth, bays, bay, rng)
                continue
            }
            for (let c = 0; c < bays; c++) {
                const t = (c + 0.5) * bay
                if (columns[c]) this.#bayWindow(wall, t, y, floorHeight, w, bay, kit.depth)
                else if (typeof kit.balcony === 'number' && rng.chance(kit.balcony)) this.#balcony(wall, t, y, bay * 0.92, kit.depth, rng)
                else if (rng.chance(kit.ac ?? 0)) this.#ac(wall, t, y, floorHeight, w, rng)
                else if (rng.chance(kit.laundry ?? 0)) this.#laundry(wall, t, y, floorHeight, w, rng)
            }
        }
    }

    /** Coloca una pieza de `width` × `height` × `depth` m si cabe. `at`: { t, y } de su origen en la cara. */
    #place(type, { mass, face, line }, { t, y }, [width, height, depth], extra = {}, out = 0) {
        if (t - width / 2 < 0 || t + width / 2 > line.length) return false
        const [a, b] = [pointOn(line, face, t - width / 2, 0), pointOn(line, face, t + width / 2, depth)]
        const box = [Math.min(a[0], b[0]), y, Math.min(a[1], b[1]), Math.max(a[0], b[0]), y + height, Math.max(a[1], b[1])]
        if (this.volumes.hits(box, mass) || this.taken.hits(box)) return false
        this.taken.add(box)
        const [x, z] = pointOn(line, face, t, out)
        this.placements.push({ type, x, y, z, rotY: FACES[face].rotY, label: 'Fachadas', box, ...extra })
        return true
    }

    // ── Piezas ────────────────────────────────────────────────────────

    #balcony(wall, t, y, width, depth, rng) {
        return this.#place('balcony', wall, { t, y }, [width, this.m.balcony.height, depth], { scale: [width, 1, depth], color: wall.color, glow: rng.range(...this.data.shades) })
    }

    /** Balcón corrido: uno por tramo libre, no uno por vivienda. Los tramos tapados por otro brazo se saltan. */
    #corridor(wall, y, depth, bays, bay, rng) {
        const shade = { range: () => 1.05 } // toda la planta, igual
        const { sides } = this.data
        const [from, to] = [sides, wall.line.length - sides]
        if (this.#balcony(wall, (from + to) / 2, y, to - from, depth, shade)) return
        for (let c = 0; c < bays; c++) this.#balcony(wall, (c + 0.5) * bay, y, bay * 0.98, depth, rng)
    }

    /** El hueco pintado por el shader mide (ancho + 0,12) × (alto + 0,14) de su celda, centrado a 0,55. */
    #bayWindow(wall, t, y, floorHeight, w, bay, depth) {
        const [width, height] = [(w.width + 0.12) * bay, (w.height + 0.14) * floorHeight]
        this.#place('bayWindow', wall, { t, y: y + 0.55 * floorHeight - height / 2 }, [width, height, depth], { scale: [width, height, depth], color: wall.color, glow: 1.12 })
    }

    static #sill = (floorHeight, w) => floorHeight * ((w.type === 7 ? 0.65 : 0.55) - w.height / 2)

    #ac(wall, t, y, floorHeight, w, rng) {
        const { width, height, depth } = this.m.acUnit
        const center = y + FacadePlanner.#sill(floorHeight, w) - height / 2 - 0.1
        if (center - height / 2 < y) return
        // El origen del aparato es su centro
        const placed = this.#place('acBox', wall, { t, y: center - height / 2 }, [width, height, depth], { color: rng.pick(this.data.acColors) }, depth / 2)
        if (placed) this.placements.at(-1).y = center
    }

    #laundry(wall, t, y, floorHeight, w, rng) {
        const { width, height, depth } = this.m.laundry
        this.#place('laundry', wall, { t, y: y + FacadePlanner.#sill(floorHeight, w) - height - 0.05 }, [width, height, depth], { color: rng.pick(this.data.cloths) })
    }

    /** Bajante de arriba abajo, en la junta entre dos ventanas. */
    #pipe(wall, t, lowest, shade) {
        const y = Math.max(wall.mass.y, lowest)
        const height = wall.mass.y + wall.mass.height - y
        if (height > 3) this.#place('pipe', wall, { t, y }, [0.13, height, 0.14], { scale: [1, height, 1], color: wall.color, glow: shade })
    }
}
