import * as THREE from 'three'
import config from '../../config/config.js'
import m from '../../config/measurements.js'

/**
 * Sea — el mar (greybox): un plano opaco a la cota del agua.
 *
 * Es mayor que el alcance de la cámara (`camera.far`), así que su borde nunca se ve: el horizonte
 * lo cierran la distancia y la niebla. Pasa por debajo de la tierra, que lo tapa; la forma de la
 * costa la da el recorte del asfalto (city/layout/CoastLine), no el agua.
 * El oleaje y los reflejos llegarán después, sustituyendo este material.
 */
export default class Sea {
    constructor() {
        const size = config.camera.far * 3
        this.geometry = new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2)
        this.material = new THREE.MeshStandardMaterial({ color: config.greybox.sea, roughness: 0.6 })
        this.mesh = new THREE.Mesh(this.geometry, this.material)
        this.mesh.name = 'Mar'
        this.mesh.position.y = m.coast.seaLevel
    }

    setLook(look) {
        this.material.color.set(look.surfaces?.sea ?? config.greybox.sea)
    }

    setDebug(folder) {
        folder.add(this.mesh, 'visible').name('Visible')
        folder.addColor(this.material, 'color').name('Color')
        folder.add(this.material, 'roughness', 0, 1, 0.01).name('Rugosidad')
    }

    dispose() {
        this.mesh.removeFromParent()
        this.geometry.dispose()
        this.material.dispose()
    }
}
