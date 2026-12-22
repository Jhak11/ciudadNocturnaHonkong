import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import m from '../../config/measurements.js'

/**
 * Avenue — la avenida principal, construida a partir de su sección transversal.
 *
 *   carriles │ mediana con valla │ carriles │ mediana │ carriles │ isla + parada │ carriles │ bahía
 *
 * Cada tipo de pieza (medianas, vallas, marcas, rieles…) puede tener cientos de
 * segmentos. En lugar de un mesh por segmento, se crean todas las geometrías,
 * se FUSIONAN con BufferGeometryUtils.mergeGeometries y se dibujan con un solo
 * mesh por material: un draw call por tipo de pieza en vez de cientos.
 *
 * Las medianas y vallas se interrumpen en los cruces (los huecos entre filas de manzanas).
 */
export default class Avenue {
    /**
     * @param {object} layout     resultado de CityPlanner (avenue, rows)
     * @param {object} materials  { median, railing, rail, trackBed, tramLane, tramStop, roadLine, crosswalk }
     */
    constructor(layout, materials) {
        this.avenue = layout.avenue
        this.rows = layout.rows.filter(([z0, z1]) => z1 > this.avenue.z0 && z0 < this.avenue.z1)
        this.materials = materials
        this.group = new THREE.Group()
        this.group.name = 'Avenida'
        this.geometries = []

        // Listas de geometrías por material; al final se fusionan
        this.parts = { median: [], railing: [], rail: [], trackBed: [], tramLane: [], tramStop: [], roadLine: [], crosswalk: [] }

        for (const band of this.avenue.bands) this.#buildBand(band)
        if (this.avenue.railingLeft) this.#buildLeftRailing()
        for (const crosswalk of this.avenue.crosswalks ?? []) this.#buildCrosswalk(crosswalk)

        this.#flush()
    }

    // ── Helpers ───────────────────────────────────────────────────────

    /** Caja con su base en y, centrada en (x, z). */
    #box(list, x, y, z, width, height, depth) {
        list.push(new THREE.BoxGeometry(width, height, depth).translate(x, y + height / 2, z))
    }

    /** Rectángulo plano (marcas viales) a la altura y. */
    #flat(list, x, y, z, width, depth) {
        list.push(new THREE.PlaneGeometry(width, depth).rotateX(-Math.PI / 2).translate(x, y, z))
    }

    /** Ejecuta fn(z0, z1) por cada tramo de manzana (entre cruces). */
    #forEachSegment(fn) {
        for (const [z0, z1] of this.rows) fn(Math.max(z0, this.avenue.z0), Math.min(z1, this.avenue.z1))
    }

    // ── Bandas ────────────────────────────────────────────────────────

    #buildBand(band) {
        const xc = (band.x0 + band.x1) / 2
        const length = this.avenue.z1 - this.avenue.z0
        const zc = (this.avenue.z0 + this.avenue.z1) / 2

        if (band.type === 'median') {
            this.#forEachSegment((z0, z1) => {
                this.#box(this.parts.median, xc, 0, (z0 + z1) / 2, band.width, m.median.height, z1 - z0)
                if (band.railing) {
                    this.#box(this.parts.railing, xc, m.median.height, (z0 + z1) / 2, m.railing.width, m.railing.height, z1 - z0)
                }
            })
            if (band.tramStop) this.#buildTramStop(band, xc)
        }

        if (band.type === 'lanes') {
            // Línea discontinua entre carriles: 3 m de trazo, 6 m de hueco.
            // En la plataforma del tranvía no hay: los carriles los marcan las vías.
            for (let i = 1; i < band.lanes && !band.tram; i++) {
                const x = band.x0 + (band.width * i) / band.lanes
                for (let z = this.avenue.z0; z < this.avenue.z1 - 3; z += 9) this.#flat(this.parts.roadLine, x, 0.02, z + 1.5, 0.15, 3)
            }
            if (band.tram) this.#buildTram(band, xc, zc, length)
        }
    }

    /**
     * Plataforma del tranvía: superficie de otro tono + 2 vías. Cada vía es una franja de balasto
     * más oscura (trocha + 0.8 m) con sus 2 rieles: así se lee como vía y no como 4 marcas de carril.
     */
    #buildTram(band, xc, zc, length) {
        this.#flat(this.parts.tramLane, xc, 0.01, zc, band.width, length)
        const { gauge, trackSpacing, rail } = m.tram
        for (const track of [-trackSpacing / 2, trackSpacing / 2]) {
            this.#flat(this.parts.trackBed, xc + track, 0.02, zc, gauge + 0.8, length)
            for (const side of [-gauge / 2, gauge / 2]) {
                this.#box(this.parts.rail, xc + track + side, 0, zc, rail, 0.05, length)
            }
        }
    }

    /** Marquesina de la parada sobre la isla. */
    #buildTramStop(band, xc) {
        const { z0, z1 } = band.tramStop
        const width = Math.min(m.tramStop.width, band.width - 0.6)
        this.#box(this.parts.tramStop, xc, m.median.height, (z0 + z1) / 2, width, m.tramStop.height, z1 - z0)
    }

    /** Valla peatonal sobre el bordillo izquierdo de la avenida. */
    #buildLeftRailing() {
        const x = this.avenue.x0 - 0.4
        this.#forEachSegment((z0, z1) => this.#box(this.parts.railing, x, m.curb, (z0 + z1) / 2, m.railing.width, m.railing.height, z1 - z0))
    }

    /** Paso de cebra: franjas de 0.5 m cada 1 m, de bordillo a bordillo. */
    #buildCrosswalk({ z, width }) {
        for (let x = this.avenue.x0 + 0.5; x < this.avenue.x1; x += 1) this.#flat(this.parts.crosswalk, x, 0.03, z, 0.5, width)
    }

    /** Fusiona cada lista en una geometría y crea un mesh por material. */
    #flush() {
        for (const [key, list] of Object.entries(this.parts)) {
            if (list.length === 0) continue
            const merged = mergeGeometries(list)
            list.forEach((g) => g.dispose()) // las piezas sueltas ya no hacen falta
            this.geometries.push(merged)

            const mesh = new THREE.Mesh(merged, this.materials[key])
            mesh.name = `Avenida · ${key}`
            mesh.matrixAutoUpdate = false
            this.group.add(mesh)
        }
    }

    dispose() {
        this.geometries.forEach((g) => g.dispose())
        this.group.removeFromParent()
    }
}
