import { FACES } from './facade.js'

const CELL = 24 // m
const EPS = 0.02

/**
 * BuildingVolumes — las cajas de todos los edificios (con su forma tallada) y los letreros del plan, para
 * saber si una pieza que sobresale se metería dentro de otra cosa. Datos puros, sin Three.js.
 *
 * Una caja es [x0, y0, z0, x1, y1, z1]. Una rejilla en planta evita comparar cada pieza con toda la ciudad.
 */
export default class BuildingVolumes {
    constructor(buildings, signs = []) {
        this.cells = new Map()
        for (const spec of buildings) for (const mass of spec.forms ?? spec.masses) this.add(BuildingVolumes.boxOf(mass), mass)
        for (const { position: [x, y, z], size: [w, h], facing = 'z' } of signs) {
            const [nx, nz] = FACES[facing.startsWith('-') ? facing : `+${facing}`].normal
            const [hx, hz] = [nx ? 1 : w / 2, nz ? 1 : w / 2]
            this.add([x - hx, y - h / 2, z - hz, x + hx, y + h / 2, z + hz], null)
        }
    }

    static boxOf = ({ rect: [x0, z0, x1, z1], y = 0, height }) => [x0, y, z0, x1, y + height, z1]

    static overlap = (a, b) => [0, 1, 2].every((i) => a[i] < b[i + 3] - EPS && a[i + 3] > b[i] + EPS)

    static *#cellsOf(box) {
        for (let i = Math.floor(box[0] / CELL); i <= Math.floor(box[3] / CELL); i++) for (let j = Math.floor(box[2] / CELL); j <= Math.floor(box[5] / CELL); j++) yield i * 10000 + j
    }

    /** `mass`: la masa del edificio, o null si es un letrero o una pieza ya puesta. */
    add(box, mass = null) {
        for (const key of BuildingVolumes.#cellsOf(box)) {
            if (!this.cells.has(key)) this.cells.set(key, [])
            this.cells.get(key).push({ box, mass })
        }
    }

    /** ¿Choca esta caja con algo que no sea `own`, la masa de la que cuelga? */
    hits(box, own) {
        for (const key of BuildingVolumes.#cellsOf(box)) for (const item of this.cells.get(key) ?? []) if (item.mass !== own && BuildingVolumes.overlap(box, item.box)) return true
        return false
    }
}
