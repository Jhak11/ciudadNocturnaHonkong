import * as THREE from 'three'
import GiantWalk from './GiantWalk.js'
import data from '../../config/interaction.js'

/**
 * Pilot — la persona maneja a un personaje por la avenida.
 *
 *   ChaseNavigation (teclas y ratón) → `input` → GiantWalk (dónde cabe) → Entity (pose y pasos)
 *
 * Al soltarlo se queda donde esté; `home` lo devuelve a su sitio (el combate y la llegada parten de allí).
 *
 * Eventos: 'stomp' ({ position, force }), 'edge' al llegar frente al Kaiju
 */
export default class Pilot extends THREE.EventDispatcher {
    /** @param {World} world  @param {Entity} entity */
    constructor(world, entity) {
        super()
        this.world = world
        this.entity = entity
        this.active = false
        this.input = { x: 0, z: 0, run: false } // lo comparte con la cámara que lo sigue
        this.setCity(world.city.layout)
    }

    /** Otra ciudad: otras paredes. */
    setCity({ avenue, buildings }) {
        const { x, z, yaw } = this.walk ?? {}
        const front = data.combat.clash[this.entity.name][2] // más allá empieza el Kaiju
        this.walk = new GiantWalk(this.entity.params, buildings, GiantWalk.limitsOf(avenue, front))
        if (this.away) this.walk.reset(x, z, yaw)
    }

    start() {
        const { position, rotation } = this.entity.group
        this.walk.reset(position.x, position.z, rotation.y)
        this.active = this.away = true
    }

    stop() {
        this.active = false
        Object.assign(this.input, { x: 0, z: 0 })
    }

    /** A su sitio y a su pose. */
    home() {
        this.stop()
        if (!this.away) return
        this.away = false
        const { position, rotationY } = this.entity.params
        this.walk.reset(position[0], position[2], THREE.MathUtils.degToRad(rotationY))
        this.#place()
    }

    /** Punto que mira la cámara: a la altura del pecho. */
    focus(target) {
        return target.copy(this.entity.group.position).setY(this.entity.params.height * 0.72)
    }

    get heading() {
        return this.entity.group.rotation.y
    }

    isOpen(x, y, z) {
        return this.walk.isOpen(x, y, z)
    }

    update(delta) {
        const { walk, input } = this
        if (!this.active && (!this.away || walk.gait < 0.01)) return // al soltarlo termina de frenar
        const before = walk.z
        const stomped = walk.update(Math.min(delta, 0.1), input)
        this.#place()
        if (stomped) this.dispatchEvent({ type: 'stomp', position: this.entity.group.position.clone(), force: input.run ? 1.2 : 1 })
        const edge = walk.limits.z[1] - 1
        if (this.active && before <= edge && walk.z > edge) this.dispatchEvent({ type: 'edge' })
    }

    #place() {
        const { entity, walk } = this
        entity.group.position.set(walk.x, entity.params.position[1], walk.z)
        entity.group.rotation.y = walk.yaw
        entity.setPose({ phase: walk.phase, gait: walk.gait, attack: 0, hurt: 0 })
        entity.aimAt(this.world.environment.searchlights.targets[entity.name]?.position) // los drones lo siguen
    }
}
