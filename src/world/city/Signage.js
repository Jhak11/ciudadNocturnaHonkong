import * as THREE from 'three'
import NeonSign from './NeonSign.js'
import NeonMaterial from '../../materials/NeonMaterial.js'

/**
 * Signage — los letreros de la ciudad (Fase 7), definidos como datos en cityPlan.signs.
 *
 * Sus posiciones se midieron en la referencia proyectando el píxel de cada letrero sobre el plano
 * de la fachada que lo sostiene (rayo de la cámara hero ∩ plano, como en camera-match).
 *
 * Luz: un letrero emisivo NO ilumina su entorno (ver NeonMaterial). Los que tienen `light` llevan
 * una PointLight delante, de su color: eso es lo que tiñe la fachada y el suelo mojado. Cada luz
 * real cuesta en el shader de TODOS los materiales iluminados, así que solo las llevan los grandes.
 */
export default class Signage {
    constructor(signs = []) {
        this.group = new THREE.Group()
        this.group.name = 'Letreros'
        this.signs = signs.map((def) => new NeonSign(def))
        this.lights = []
        for (const sign of this.signs) {
            this.group.add(sign.mesh)
            const light = sign.def.light
            if (!light) continue
            const point = new THREE.PointLight(light.color ?? sign.def.color, light.intensity ?? 200, light.distance ?? 40, 2)
            // Delante del letrero (a `offset` metros hacia donde mira), para no quedar dentro de la fachada
            const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(sign.mesh.quaternion)
            point.position.copy(sign.mesh.position).addScaledVector(normal, light.offset ?? 2)
            point.name = `Luz · ${sign.mesh.name}`
            this.lights.push(point)
            this.group.add(point)
        }
    }

    /** Brillo según la hora: los letreros y las luces que tiñen la fachada. */
    setEnergy(energy) {
        NeonMaterial.energy.value = energy
        for (const light of this.lights) light.intensity = (light.userData.full ??= light.intensity) * energy
    }

    static update(elapsed) {
        NeonMaterial.time.value = elapsed
    }

    dispose() {
        this.signs.forEach((sign) => sign.dispose())
        this.lights.forEach((light) => light.removeFromParent())
        this.group.removeFromParent()
    }
}
