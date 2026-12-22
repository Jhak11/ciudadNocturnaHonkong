import * as THREE from 'three'
import entrancePath from './entrancePath.js'

/**
 * Entrance — un personaje llega caminando desde el fondo de la avenida y se detiene en su sitio.
 *
 * Recorre un número entero de pasos (`entity.params.entrance.steps`) y acaba justo en `position`. El clip
 * de caminar lo mueve Entity según los pasos dados, así que los pies no patinan ni al frenar. Los
 * apoyos caen donde StreetscapePlanner ha dejado el suelo libre.
 *
 * Eventos: 'stomp' ({ position, force }), 'end' ({ arrived })
 */
const BRAKE = 1.5 // pasos que tarda en detenerse

export default class Entrance extends THREE.EventDispatcher {
    constructor(world, entity) {
        super()
        this.world = world
        this.entity = entity
        this.active = false
    }

    start() {
        this.active = true
        this.time = 0
        this.phase = 0
        this.#place()
    }

    /** Lo deja en su sitio, haya llegado o no. */
    stop(arrived = false) {
        if (!this.active) return
        this.active = false
        this.phase = this.entity.params.entrance.steps
        this.#place()
        if (arrived) this.#stomp()
        this.dispatchEvent({ type: 'end', arrived })
    }

    update(delta) {
        if (!this.active) return
        const { steps, pace } = this.entity.params.entrance
        this.time += Math.min(delta, 0.1) // con la pestaña oculta no da un salto
        const last = Math.floor(this.phase)
        const cruise = (steps - BRAKE) * pace
        const u = (this.time - cruise) / (2 * BRAKE * pace) // frenada uniforme: dura el doble
        if (u >= 1) return this.stop(true)
        this.phase = u <= 0 ? this.time / pace : steps - BRAKE + BRAKE * (2 * u - u * u)
        this.#place()
        if (Math.floor(this.phase) !== last) this.#stomp()
    }

    #stomp() {
        this.dispatchEvent({ type: 'stomp', position: this.entity.group.position.clone(), force: 1 })
    }

    #place() {
        const { entity, phase } = this
        const { position, rotationY, entrance } = entity.params
        const [x, z] = entrancePath(entity.params, phase)
        const left = entrance.steps - phase
        entity.group.position.set(x, position[1], z)
        // Mira hacia donde camina y en el último paso se gira hacia su pose
        const [bx, bz] = entrancePath(entity.params, phase - 0.05)
        entity.group.rotation.y = Math.atan2(x - bx, z - bz) * Math.min(1, left / 0.3) + THREE.MathUtils.degToRad(rotationY) * (1 - THREE.MathUtils.smoothstep(left, 0, 1))
        entity.setPose({ phase, gait: THREE.MathUtils.smoothstep(left, 0, 0.5), attack: 0, hurt: 0 })
        entity.aimAt(this.world.environment.searchlights.targets[entity.name]?.position) // los drones lo siguen
    }
}
