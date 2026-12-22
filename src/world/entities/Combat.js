import * as THREE from 'three'
import data from '../../config/interaction.js'

/**
 * Combat — el Jaeger y el Kaiju avanzan por la avenida, se golpean y, al terminar, vuelven a su sitio.
 *
 * Decide recorrido, pasos y golpes; cómo se ve cada cosa es asunto de Entity (el clip del modelo o
 * las piezas del volumen).
 *
 * `advance` va de 0 (en su sitio) a 1 (cuerpo a cuerpo): apagar a mitad de camino solo invierte el
 * sentido. Los pasos salen de la DISTANCIA recorrida, no del tiempo: por eso los pies no patinan.
 *
 * Eventos: 'stomp' ({ position, force }), 'hit' ({ position }), 'end'
 */
export default class Combat extends THREE.EventDispatcher {
    constructor(world) {
        super()
        this.world = world
        this.active = false
        this.advance = 0
        this.round = 0
        this.fighters = Object.fromEntries(world.entities.map((entity) => [entity.name, { entity, phase: 0, clash: new THREE.Vector3(...data.combat.clash[entity.name]) }]))
    }

    toggle(on = !this.active) {
        this.active = on
        this.round = 0
    }

    /** Cada uno a su sitio, sin retirada. */
    reset() {
        this.active = false
        if (this.advance === 0) return
        this.advance = 0
        this.#move(this.fighters.jaeger, 0, 0)
        this.#move(this.fighters.kaiju, 0, 0)
    }

    #home = new THREE.Vector3()

    update(delta) {
        if (!this.active && this.advance === 0) return
        const { approach, retreat, round } = data.combat
        this.advance = this.active ? Math.min(1, this.advance + delta / approach) : Math.max(0, this.advance - delta / retreat)

        // Un asalto: puñetazo del Jaeger, respuesta del Kaiju
        const { jaeger, kaiju } = this.fighters
        let [punch, bite] = [0, 0]
        if (this.active && this.advance === 1) {
            const last = this.round
            this.round += delta / round
            const t = this.round % 1
            punch = Combat.#blow(t, 0.22)
            bite = Combat.#blow(t, 0.7)
            for (const [at, { entity }] of [[0.22, kaiju], [0.7, jaeger]]) {
                if (last % 1 < at && t >= at) this.dispatchEvent({ type: 'hit', position: entity.group.position.clone().setY(entity.params.height * 0.6) })
            }
        }
        this.#move(jaeger, punch, bite)
        this.#move(kaiju, bite, punch)
        if (this.advance === 0) this.dispatchEvent({ type: 'end' })
    }

    /** Golpe: carga lenta, impacto en `at` y recuperación. 0 → 1 → 0. */
    static #blow(t, at) {
        return t < at ? THREE.MathUtils.smoothstep(t, at - 0.13, at) ** 2 : 1 - THREE.MathUtils.smoothstep(t, at, at + 0.2)
    }

    #move(fighter, attack, hurt) {
        const { entity, clash } = fighter
        const { group, params, name } = entity
        const home = this.#home.set(...params.position)
        const k = THREE.MathUtils.smoothstep(this.advance, data.combat.start[name], 1)
        const steps = Math.round(home.distanceTo(clash) / entity.step) // 0: pelea sin moverse del sitio
        const last = fighter.phase
        fighter.phase = k * steps
        group.position.lerpVectors(home, clash, k)
        // Pisada: se ha cruzado un entero (avanzando, al llegar a él; retirándose, al dejarlo atrás)
        if (Math.floor(last) !== Math.floor(fighter.phase)) this.dispatchEvent({ type: 'stomp', position: group.position.clone(), force: name === 'jaeger' ? 1 : 0.7 })
        // El primer medio paso sale de la pose de reposo y el último vuelve a ella
        const gait = THREE.MathUtils.smoothstep(Math.min(fighter.phase, steps - fighter.phase), 0, 0.5)
        entity.setPose({ phase: fighter.phase, gait, attack, hurt })
        // Los drones siguen iluminándolos: apuntan a donde están ahora
        entity.aimAt(this.world.environment.searchlights.targets[name]?.position)
    }

    /** Pies de todos, para que quien camina no los atraviese (WalkMap.moving). */
    feet() {
        return this.world.entities.filter((entity) => entity.group.visible).flatMap((entity) => entity.feet())
    }
}
