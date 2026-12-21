import * as THREE from 'three'

/**
 * Lighting — luces de la escena.
 *
 * Fase 2 (greybox): iluminación NEUTRA de "maqueta". Su único fin es que
 * cada cara de un volumen tenga un tono distinto y se lea la forma:
 *   - HemisphereLight: cielo claro arriba, suelo oscuro abajo (relleno suave)
 *   - DirectionalLight: "sol" lateral que separa las caras (techo, frente, costado)
 *
 * En la Fase 4 se reemplaza por la iluminación nocturna.
 */
export default class Lighting {
    constructor(scene) {
        this.group = new THREE.Group()
        this.group.name = 'Luces'

        this.hemisphere = new THREE.HemisphereLight('#e8f0ff', '#3a3530', 1.6)
        this.group.add(this.hemisphere)

        this.sun = new THREE.DirectionalLight('#ffffff', 2.2)
        this.sun.position.set(180, 300, 120) // la dirección es lo que importa: desde position hacia target (origen)
        this.group.add(this.sun)

        scene.add(this.group)
    }

    setDebug(folder) {
        if (!folder) return
        folder.add(this.hemisphere, 'intensity', 0, 5, 0.01).name('Hemisférica')
        folder.add(this.sun, 'intensity', 0, 10, 0.01).name('Direccional')
        folder.add(this.sun.position, 'x', -500, 500, 1).name('Sol X')
        folder.add(this.sun.position, 'z', -500, 500, 1).name('Sol Z')
    }

    dispose() {
        this.group.removeFromParent()
        this.sun.dispose()
        this.hemisphere.dispose()
    }
}
