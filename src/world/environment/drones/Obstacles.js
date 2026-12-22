/**
 * Obstacles — los edificios de la zona de los drones, como datos (sin Three.js).
 *
 * La ciudad real es un InstancedMesh de miles de masas: preguntarle "¿dónde choca este rayo?" o
 * dibujarla tres veces más para las sombras de los focos sería caro. Pero cada masa es una CAJA
 * alineada a los ejes, y en la zona de la pelea solo hay unas 265. Con eso basta:
 *
 *   rayHit(o, d, far)    método de las "slabs": por cada eje, el intervalo de t en el que el rayo
 *                        está entre los dos planos de la caja; la intersección de los 3 intervalos
 *                        es el tramo dentro de la caja. ~265 cajas × 3 rayos: microsegundos.
 *   heightAround(x, z)   campo de alturas de celdas de 5 m (altura de techo máxima por celda):
 *                        consulta O(celdas del radio) para que los drones vuelen por encima.
 *   boxes                las cajas, para el mesh de sombra simplificado (Searchlights)
 */
export default class Obstacles {
    /**
     * @param {object[]} buildings  layout.buildings (CityPlanner)
     * @param {number[]} zone       [x0, z0, x1, z1] zona que importa a los drones
     * @param {number} cell         lado de celda del campo de alturas (m)
     */
    constructor(buildings, zone, cell = 5) {
        const [zx0, zz0, zx1, zz1] = zone
        this.boxes = []
        for (const b of buildings) {
            if (b.zone === 'skyline') continue
            for (const mass of b.masses) {
                const [x0, z0, x1, z1] = mass.rect
                if (x1 < zx0 || x0 > zx1 || z1 < zz0 || z0 > zz1) continue
                const y0 = mass.y ?? 0
                this.boxes.push([x0, y0, z0, x1, y0 + mass.height, z1])
            }
        }

        // Campo de alturas
        this.cell = cell
        this.x0 = zx0
        this.z0 = zz0
        this.cols = Math.ceil((zx1 - zx0) / cell)
        this.rows = Math.ceil((zz1 - zz0) / cell)
        this.heights = new Float32Array(this.cols * this.rows)
        for (const [x0, , z0, x1, y1, z1] of this.boxes) {
            const i0 = Math.max(0, Math.floor((x0 - zx0) / cell))
            const i1 = Math.min(this.cols - 1, Math.floor((x1 - zx0) / cell))
            const j0 = Math.max(0, Math.floor((z0 - zz0) / cell))
            const j1 = Math.min(this.rows - 1, Math.floor((z1 - zz0) / cell))
            for (let j = j0; j <= j1; j++)
                for (let i = i0; i <= i1; i++) {
                    const k = j * this.cols + i
                    if (y1 > this.heights[k]) this.heights[k] = y1
                }
        }
    }

    /** Distancia al primer impacto del rayo (o + t·d, d unitario) con alguna caja, o Infinity. */
    rayHit(o, d, far = Infinity) {
        let best = far
        const inv = [1 / d.x, 1 / d.y, 1 / d.z] // 1/0 = ±Infinity: el método sigue funcionando
        const org = [o.x, o.y, o.z]
        for (const box of this.boxes) {
            let tMin = 0
            let tMax = best
            for (let a = 0; a < 3; a++) {
                let t0 = (box[a] - org[a]) * inv[a]
                let t1 = (box[a + 3] - org[a]) * inv[a]
                if (t0 > t1) [t0, t1] = [t1, t0]
                if (t0 > tMin) tMin = t0
                if (t1 < tMax) tMax = t1
                if (tMin > tMax) break
            }
            if (tMin <= tMax && tMin < best) best = tMin
        }
        return best
    }

    /** Altura de techo máxima en un círculo de radio `radius` alrededor de (x, z). */
    heightAround(x, z, radius) {
        const c = this.cell
        const i0 = Math.max(0, Math.floor((x - radius - this.x0) / c))
        const i1 = Math.min(this.cols - 1, Math.floor((x + radius - this.x0) / c))
        const j0 = Math.max(0, Math.floor((z - radius - this.z0) / c))
        const j1 = Math.min(this.rows - 1, Math.floor((z + radius - this.z0) / c))
        let h = 0
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) h = Math.max(h, this.heights[j * this.cols + i])
        return h
    }
}
