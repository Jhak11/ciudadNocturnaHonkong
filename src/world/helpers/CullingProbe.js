import * as THREE from 'three'

/**
 * CullingProbe — qué parte del mobiliario se dibuja en este frame y cuál se descarta, y por qué.
 *
 * No cambia nada: repite la comprobación de Three.js (¿toca la esfera envolvente de la malla el
 * frustum de la cámara?) y lee el corte por distancia de Streetscape. Un grupo es un tipo en un sector:
 * sus partes son InstancedMesh con las mismas copias, y se dibuja entero o no se dibuja.
 *
 *   'drawn'    toca el frustum y está cerca         → se envía a la GPU
 *   'far'      toca el frustum, pero es pequeño y está lejos
 *   'outside'  no toca el frustum
 *
 * Devuelve solo números, sin objetos de Three.js: los dibuja ui/CullingMap, que no lo conoce.
 */
export default class CullingProbe {
    #frustum = new THREE.Frustum()
    #matrix = new THREE.Matrix4()
    #corner = new THREE.Vector3()

    /** @param {import('../city/City.js').default} city */
    constructor(city) {
        this.city = city
    }

    /** Planta fija de la ciudad: tierra [x, z] y edificios [x0, z0, x1, z1]. */
    get plan() {
        const { coast, buildings } = this.city.layout
        return { land: coast.land, buildings: buildings.map(({ masses }) => masses[0].rect) }
    }

    /** Las copias no se mueven: sus posiciones se leen una vez por ciudad construida. */
    #groups() {
        const { streetscape } = this.city
        if (this.streetscape === streetscape) return this.groups
        this.streetscape = streetscape
        this.groups = [...Map.groupBy(streetscape.meshes, (mesh) => mesh.userData.group).values()].map((meshes) => {
            const { count, instanceMatrix: { array } } = meshes[0]
            const points = new Float32Array(count * 2)
            for (let i = 0; i < count; i++) points.set([array[i * 16 + 12], array[i * 16 + 14]], i * 2)
            return { meshes, points, count, state: 'outside' }
        })
        return this.groups
    }

    /** @param {THREE.PerspectiveCamera} camera  con las matrices del frame ya dibujado */
    read(camera) {
        this.#frustum.setFromProjectionMatrix(this.#matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
        const stats = { drawn: 0, far: 0, outside: 0, drawCalls: 0, triangles: 0, totalTriangles: 0 }
        const groups = this.#groups().filter(({ meshes }) => meshes[0].parent.visible) // capas que el look apaga
        for (const group of groups) {
            group.state = 'outside'
            for (const mesh of group.meshes) {
                const { index, attributes } = mesh.geometry
                const triangles = ((index ?? attributes.position).count / 3) * mesh.count
                stats.totalTriangles += triangles
                if (!this.#frustum.intersectsObject(mesh)) continue
                if (!mesh.visible) {
                    if (group.state === 'outside') group.state = 'far'
                    continue
                }
                group.state = 'drawn'
                stats.drawCalls++
                stats.triangles += triangles
            }
            stats[group.state] += group.count
        }
        const { x, z } = camera.position
        return { groups, stats, camera: [x, z], cone: this.#cone(camera) }
    }

    /** Silueta del frustum vista desde arriba: envolvente convexa de la cámara y las 4 esquinas del plano lejano. */
    #cone(camera) {
        const points = [[camera.position.x, camera.position.z]]
        for (const x of [-1, 1]) for (const y of [-1, 1]) {
            this.#corner.set(x, y, 1).unproject(camera)
            points.push([this.#corner.x, this.#corner.z])
        }
        points.sort((a, b) => a[0] - b[0] || a[1] - b[1])
        const half = (list) => {
            const hull = []
            for (const p of list) {
                while (hull.length > 1) {
                    const [a, b] = hull.slice(-2)
                    if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break
                    hull.pop()
                }
                hull.push(p)
            }
            return hull.slice(0, -1)
        }
        return [...half(points), ...half([...points].reverse())]
    }
}
