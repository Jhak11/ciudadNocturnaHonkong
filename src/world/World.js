import * as THREE from 'three'
import Engine from '../core/Engine.js'

/**
 * World — compone todo lo que vive en la escena.
 *
 * Espera a que Resources termine ('ready') antes de construir,
 * porque más adelante los objetos usarán modelos y texturas cargados.
 */
export default class World {
    constructor() {
        this.engine = new Engine()
        this.scene = this.engine.scene
        this.resources = this.engine.resources
        this.isBuilt = false

        this.resources.on('ready', () => this.#build())
    }

    #build() {
        // Fase 1: cubo de prueba para validar el motor (bucle, delta, resize, cámara).
        this.testCube = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.MeshNormalMaterial())
        this.scene.add(this.testCube)
        this.isBuilt = true
    }

    update(delta) {
        if (!this.isBuilt) return
        // 90° por segundo, sin importar si el monitor va a 60 o a 144 Hz.
        this.testCube.rotation.y += (Math.PI / 2) * delta
    }

    dispose() {
        if (!this.testCube) return
        this.scene.remove(this.testCube)
        this.testCube.geometry.dispose()
        this.testCube.material.dispose()
    }
}
