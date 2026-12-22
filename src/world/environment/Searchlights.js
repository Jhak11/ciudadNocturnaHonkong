import * as THREE from 'three'
import BeamMaterial from '../../materials/BeamMaterial.js'

/**
 * Searchlights — reflectores antiaéreos barriendo el cielo (Fase 10).
 *
 * Cada haz es un cono abierto (ConeGeometry openEnded) con el vértice en la fuente. Su geometría se
 * construye ya orientada a lo largo de +Y y con el vértice en el origen: después basta con girar el
 * mesh (yaw, pitch) para apuntarlo. El barrido es una oscilación lenta del yaw y el pitch.
 *
 * Datos en `look.searchlights`: posición, dirección media (grados), amplitud y periodo del barrido,
 * color, largo, apertura e intensidad. Como son conos 3D, se ven bien desde cualquier vista.
 */
export default class Searchlights {
    constructor() {
        this.group = new THREE.Group()
        this.group.name = 'Reflectores'
        this.beams = []
    }

    setLook(list) {
        this.#clear()
        this.group.visible = Boolean(list?.length)
        for (const def of list ?? []) this.#add(def)
    }

    #add(def) {
        const radius = Math.tan(THREE.MathUtils.degToRad(def.spread)) * def.length
        const geometry = new THREE.ConeGeometry(radius, def.length, 32, 1, true)
        geometry.rotateX(Math.PI) // ConeGeometry tiene el vértice arriba: se invierte
        geometry.translate(0, def.length / 2, 0) // vértice (la fuente) en el origen, el haz hacia +Y

        const material = new BeamMaterial({ color: def.color, intensity: def.intensity, length: def.length })
        const mesh = new THREE.Mesh(geometry, material)
        mesh.name = 'Haz de reflector'
        mesh.position.set(...def.position)
        mesh.rotation.order = 'YXZ' // primero el rumbo (yaw), luego la inclinación desde la vertical
        mesh.frustumCulled = false // un cono de 600 m casi siempre cruza la vista
        mesh.renderOrder = 5
        this.group.add(mesh)
        this.beams.push({ mesh, def })
    }

    update(elapsed) {
        if (!this.group.visible) return
        for (const { mesh, def } of this.beams) {
            const phase = (elapsed / def.period) * Math.PI * 2 + def.phase
            const yaw = def.yaw + def.sweep[0] * Math.sin(phase)
            const tilt = def.tilt + def.sweep[1] * Math.sin(phase * 0.7 + 1.3) // desde la vertical
            mesh.rotation.set(THREE.MathUtils.degToRad(tilt), THREE.MathUtils.degToRad(yaw), 0)
            mesh.updateMatrixWorld()
            const u = mesh.material.uniforms
            u.uSource.value.copy(mesh.position)
            u.uDirection.value.set(0, 1, 0).applyQuaternion(mesh.quaternion)
        }
    }

    #clear() {
        for (const { mesh } of this.beams) {
            mesh.geometry.dispose()
            mesh.material.dispose()
            mesh.removeFromParent()
        }
        this.beams = []
    }

    setDebug(folder) {
        if (!folder) return
        const params = { intensity: this.beams[0]?.def.intensity ?? 0.15 }
        folder
            .add(params, 'intensity', 0, 2, 0.01)
            .name('Reflectores · intensidad')
            .onChange((v) => this.beams.forEach(({ mesh }) => (mesh.material.uniforms.uIntensity.value = v)))
    }

    dispose() {
        this.#clear()
        this.group.removeFromParent()
    }
}
