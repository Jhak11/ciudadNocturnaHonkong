import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import Random from '../../utils/Random.js'
import { miterNormals, subdivide } from '../../utils/polyline.js'
import lawnPaths from './layout/lawnPaths.js'
import m from '../../config/measurements.js'

/**
 * Waterfront — la unión entre la ciudad y el mar (greybox).
 *
 *   ciudad │ calle costera │ paseo │ pretil ┃ muro de contención ┃ mar      (borde 'promenade')
 *   tierra │ talud de escollera que se hunde en el agua │ mar               (borde 'rocks')
 *
 * Más los muelles, el rompeolas con sus torres y las islas y colinas que cierran
 * el horizonte. Aquí están los VOLÚMENES; farolas, barandillas, grúas y demás detalles los coloca
 * streetscape/placement/WaterfrontPlanner.
 * Casi todo es un PERFIL (sección transversal) barrido a lo largo de una polilínea: #sweep().
 * Como en Avenue, las piezas se fusionan: un draw call por material.
 */
export default class Waterfront {
    /**
     * @param {object} coast      resultado de CoastLine
     * @param {object} materials  { promenade, quay, seawall, rock, hill, grass, pier, pierShed, edgeLight }
     */
    constructor(coast, materials) {
        this.group = new THREE.Group()
        this.group.name = 'Frente marítimo'
        this.geometries = []
        this.random = new Random(coast.runs.length)
        this.parts = { promenade: [], quay: [], hill: [], grass: [], edgeLight: [], seawall: [], rock: [], pier: [], pierShed: [] }

        for (const run of coast.runs) run.edge === 'rocks' ? this.#buildRocks(run.points) : this.#buildPaved(run)
        for (const points of coast.parapet) this.#buildParapet(points)
        for (const pier of coast.piers) this.#buildPier(pier)
        for (const breakwater of coast.breakwaters) this.#buildBreakwater(breakwater)
        for (const island of coast.islands) this.#buildHill(this.parts.rock, island, m.coast.seaLevel - 1)
        for (const lawn of coast.lawns) {
            this.#box(this.parts.grass, lawn.rect, 0, m.curb + 0.1)
            // 1 cm entre los dos sentidos: en los cruces no compiten por el mismo plano
            for (const { axis, rect } of lawnPaths(lawn, m.lawnPath.width)) this.#box(this.parts.promenade, rect, 0, m.curb + 0.1 + m.lawnPath.height - (axis === 'x' ? 0.01 : 0))
        }
        for (const hill of coast.hills) this.#buildHill(this.parts.hill, hill, -1)
        const { radius, height } = m.lighthouse
        this.#add(this.parts.pierShed, new THREE.CylinderGeometry(radius * 0.65, radius, height, 14).translate(coast.lighthouse[0], height / 2, coast.lighthouse[1]))
        this.#flush(materials)
    }

    // ── Helpers ───────────────────────────────────────────────────────

    /**
     * Barre un perfil [[desplazamiento, y], …] a lo largo de la polilínea.
     * El perfil va de tierra a mar por encima, para que las caras miren hacia fuera.
     * @param {number} jitter  irregularidad en metros (el primer punto del perfil no se mueve)
     */
    #sweep(list, points, profile, jitter = 0) {
        const normals = miterNormals(points)
        const noise = () => (jitter ? this.random.range(-jitter, jitter) : 0)
        const rings = points.map(([x, z], i) =>
            profile.map(([offset, y], k) => {
                const d = offset + (k ? noise() : 0)
                return [x + normals[i][0] * d, y + (k ? noise() * 0.5 : 0), z + normals[i][1] * d]
            })
        )
        const position = []
        for (let i = 1; i < rings.length; i++) {
            for (let k = 1; k < profile.length; k++) {
                const [a, b, c, d] = [rings[i - 1][k - 1], rings[i - 1][k], rings[i][k], rings[i][k - 1]]
                position.push(...a, ...b, ...c, ...a, ...c, ...d)
            }
        }
        // Tapas de los extremos (abanico: vale para perfiles convexos)
        for (let k = 2; k < profile.length; k++) {
            const [first, last] = [rings[0], rings.at(-1)]
            position.push(...first[0], ...first[k], ...first[k - 1], ...last[0], ...last[k - 1], ...last[k])
        }
        const geometry = new THREE.BufferGeometry()
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
        geometry.computeVertexNormals() // sin índices: una normal por cara (facetado)
        list.push(geometry)
    }

    /** Caja con su base en y, sobre un rectángulo en planta. */
    #box(list, [x0, z0, x1, z1], y, height) {
        this.#add(list, new THREE.BoxGeometry(x1 - x0, height, z1 - z0).translate((x0 + x1) / 2, y + height / 2, (z0 + z1) / 2))
    }

    /** Iguala los atributos con los de #sweep (sin índices ni UV) para poder fusionar. */
    #add(list, geometry) {
        const flat = geometry.index ? geometry.toNonIndexed() : geometry
        if (flat !== geometry) geometry.dispose()
        flat.deleteAttribute('uv')
        list.push(flat)
    }

    // ── Bordes ────────────────────────────────────────────────────────

    /** Borde urbano: losa del ancho del tramo, muro vertical y la línea de luz que dibuja la orilla. */
    #buildPaved({ edge, points }) {
        const { [edge]: width, seaLevel, footing, edgeLight } = m.coast
        this.#sweep(this.parts[edge], points, [[-width, 0], [-width, m.curb], [0, m.curb]])
        this.#sweep(this.parts.edgeLight, points, [[0.06, m.curb - edgeLight.drop], [0.06, m.curb - edgeLight.drop - edgeLight.height]])
        this.#sweep(this.parts.seawall, points, [[0, m.curb], [0, seaLevel - footing]])
    }

    #buildParapet(points) {
        const { height, width } = m.coast.parapet
        this.#sweep(this.parts.seawall, points, [[-width, m.curb], [-width, m.curb + height], [0, m.curb + height], [0, m.curb]])
    }

    /** Escollera: arranca en el borde exacto del asfalto y baja de forma irregular hasta el agua. */
    #buildRocks(points) {
        const { rocks, seaLevel, footing } = m.coast
        this.#sweep(this.parts.rock, subdivide(points, rocks.step), [[0, 0], [rocks.width / 2, seaLevel / 2], [rocks.width, seaLevel - footing]], rocks.jitter)
    }

    // ── Elementos en el agua ──────────────────────────────────────────

    /** Muelle: tablero sobre pilotes y, si tiene, la terminal del transbordador. */
    #buildPier({ rect, shed }) {
        const { deck, pile, pileSpacing } = m.coast.pier
        const { seaLevel, footing } = m.coast
        const [x0, z0, x1, z1] = rect
        this.#box(this.parts.pier, rect, m.curb - deck, deck)
        const bottom = seaLevel - footing
        for (let z = z0 + pileSpacing; z < z1; z += pileSpacing) {
            for (const x of [x0 + pile, x1 - pile]) {
                this.#box(this.parts.pier, [x - pile / 2, z - pile / 2, x + pile / 2, z + pile / 2], bottom, m.curb - deck - bottom)
            }
        }
        if (shed) this.#box(this.parts.pierShed, shed.rect, m.curb, shed.height)
    }

    #buildBreakwater({ points, beacon }) {
        const { crest, height, slope, step, jitter, beacon: b } = m.coast.breakwater
        const { seaLevel, footing } = m.coast
        const top = seaLevel + height
        const bottom = seaLevel - footing
        this.#sweep(this.parts.rock, subdivide(points, step), [[-slope, bottom], [-crest / 2, top], [crest / 2, top], [slope, bottom]], jitter)
        if (!beacon) return
        this.#add(this.parts.pierShed, new THREE.CylinderGeometry(b.radius * 0.7, b.radius, b.height, 12).translate(beacon[0], top + b.height / 2 - 1, beacon[1]))
    }

    /** Isla o colina: media esfera de baja resolución, deformada con ondas que dependen de la posición. */
    #buildHill(list, { position: [x, z], radius: [rx, rz], height }, base) {
        const geometry = new THREE.IcosahedronGeometry(1, 5)
        const p = geometry.attributes.position
        for (let i = 0; i < p.count; i++) {
            const [a, y, b] = [p.getX(i), p.getY(i), p.getZ(i)]
            const ridge = 1 + 0.22 * Math.sin(a * 5 + x) * Math.cos(b * 4 + z) + 0.1 * Math.sin(a * 11 + b * 9 + x)
            const up = y > 0 ? y ** 1.5 * ridge * height : 0
            p.setXYZ(i, x + a * rx * ridge, base + up, z + b * rz * ridge)
        }
        geometry.computeVertexNormals()
        this.#add(list, geometry)
    }

    #flush(materials) {
        for (const [key, list] of Object.entries(this.parts)) {
            if (list.length === 0) continue
            const merged = mergeGeometries(list)
            list.forEach((g) => g.dispose())
            this.geometries.push(merged)
            const mesh = new THREE.Mesh(merged, materials[key])
            mesh.name = `Frente marítimo · ${key}`
            mesh.matrixAutoUpdate = false
            if (key === 'edgeLight') this.edgeLight = mesh
            this.group.add(mesh)
        }
    }

    /** La línea de luz del muro se enciende con las farolas. */
    setLook(look) {
        this.edgeLight.visible = Boolean(look.streetLights)
    }

    dispose() {
        this.geometries.forEach((g) => g.dispose())
        this.group.removeFromParent()
    }
}
