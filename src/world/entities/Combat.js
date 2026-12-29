import * as THREE from 'three'
import data from '../../config/interaction.js'
import fight from '../../config/fight.js'

const { smoothstep } = THREE.MathUtils

/**
 * Combat — el Jaeger avanza por la avenida, pelea con el Kaiju y vuelve a su sitio.
 *
 *   avance → Tanteo → Agarre → Desenlace → retirada
 *
 * `advance` va de 0 (en su sitio) a 1 (cuerpo a cuerpo): apagar a mitad de camino solo invierte el
 * sentido. Los pasos salen de la DISTANCIA recorrida, no del tiempo: por eso los pies no patinan.
 *
 * `clock` es el único reloj de la pelea: los dos personajes leen de él su clip y de él salen golpes,
 * pisadas y rugidos (config/fight.js). Congelarlo o frenarlo los congela o frena a los dos.
 *
 * Sin los modelos o sin sus clips, se inclinan por turnos como en el greybox.
 *
 * Eventos: 'stomp' ({ position, force }), 'hit' ({ position, force, sparks, bolt }), 'roar' ({ position, force }),
 *          'finish' (la pelea ha llegado al final), 'end' (cada uno en su sitio)
 */
export default class Combat extends THREE.EventDispatcher {
    constructor(world) {
        super()
        this.world = world
        this.active = false
        this.advance = 0
        this.round = 0
        this.fighters = Object.fromEntries(world.entities.map((entity) => [entity.name, { entity, phase: 0, blend: 0, clash: new THREE.Vector3(...data.combat.clash[entity.name]) }]))
        this.choreographed = world.entities.every((entity) => fight.states.every(({ clip }) => entity.actions?.[clip]))
        this.duration = fight.states.reduce((sum, { duration }) => sum + duration, 0)
        this.cues = ['hit', 'stomp', 'roar'].flatMap((type) => fight[`${type}s`].map((cue) => ({ ...cue, type }))).sort((a, b) => a.at - b.at)
        this.fighting = false
        this.finished = false
        this.clock = 0
        this.#equip()
    }

    toggle(on = !this.active) {
        this.active = on
        this.round = 0
        if (!on) return
        this.finished = false
        this.fighters.kaiju.entity.idleRate = 1
    }

    /** Cada uno a su sitio, sin retirada. */
    reset() {
        this.active = this.fighting = this.finished = false
        if (!this.#busy) return
        this.advance = 0
        for (const fighter of Object.values(this.fighters)) {
            fighter.blend = 0
            this.#move(fighter, 0, 0)
        }
        this.#equip()
    }

    /** Nombre del estado en curso, o null. */
    get state() {
        return this.fighting ? this.#clipAt(this.clock).state.name : null
    }

    get #busy() {
        return this.active || this.advance > 0 || Object.values(this.fighters).some(({ blend }) => blend > 0)
    }

    #home = new THREE.Vector3()
    #hold = 0 // s que faltan de congelado
    #slow = { rate: 1, time: 0 }

    update(delta) {
        if (!this.#busy) return
        const { approach, retreat } = data.combat
        const { jaeger, kaiju } = this.fighters
        // Si se cancela a medias, primero sale de la postura de pelea y luego se retira
        if (this.active) this.advance = Math.min(1, this.advance + delta / approach)
        else if (jaeger.blend === 0) this.advance = Math.max(0, this.advance - delta / retreat)

        let [punch, bite] = [0, 0]
        if (this.choreographed) this.#fight(delta)
        else if (this.active && this.advance === 1) [punch, bite] = this.#takeTurns(delta)

        this.#move(jaeger, punch, bite)
        this.#move(kaiju, bite, punch)
        if (!this.#busy) this.dispatchEvent({ type: 'end' })
    }

    #fight(delta) {
        const { jaeger, kaiju } = this.fighters
        if (this.active && this.advance === 1 && !this.fighting && jaeger.blend + kaiju.blend === 0) {
            this.fighting = true
            this.finished = false
            this.clock = this.#hold = this.#slow.time = 0
        }
        if (!this.active) this.fighting = false

        const fade = (fighter, seconds) => (fighter.blend = THREE.MathUtils.clamp(fighter.blend + delta / seconds, 0, 1))
        if (this.fighting) {
            fade(jaeger, fight.blendIn)
            fade(kaiju, fight.blendIn)
            this.#run(delta)
        } else {
            fade(jaeger, -fight.interrupt)
            fade(kaiju, this.finished ? -fight.recover : -fight.interrupt)
        }
        this.#equip()
    }

    /** Avanza el reloj y lanza lo que toque entre el instante anterior y este. */
    #run(delta) {
        if (this.#hold > 0) return void (this.#hold -= delta)
        const last = this.clock
        this.#slow.time -= delta
        this.clock = Math.min(this.duration, last + delta * (this.#slow.time > 0 ? this.#slow.rate : 1))
        for (const cue of this.cues) {
            if (cue.at <= last || cue.at > this.clock) continue
            const [name, bone] = cue.on ?? ['kaiju', 'Head']
            const position = this.fighters[name].entity.bonePosition(bone)
            if (cue.freeze) this.#hold = cue.freeze
            if (cue.slow) Object.assign(this.#slow, cue.slow)
            if (cue.sparks) this.world.sparks.burst(cue.sparks[0], position, cue.sparks[1])
            this.dispatchEvent({ ...cue, position })
        }
        if (this.clock < this.duration) return
        // El último fotograma del Jaeger es su postura de reposo: no hace falta mezclar
        this.active = this.fighting = false
        this.finished = true
        this.fighters.jaeger.blend = 0
        this.fighters.kaiju.entity.idleRate = fight.woundedRate
        this.dispatchEvent({ type: 'finish' })
    }

    /** Espada y reactor, que dependen del momento de la pelea. */
    #equip() {
        const { entity } = this.fighters.jaeger
        entity.setPart?.('sword', this.fighting && this.clock > fight.sword[0] && this.clock < fight.sword[1])
        const cut = this.cues.find((cue) => cue.cutsPower)
        const since = this.fighting && cut ? (this.clock - cut.at) / fight.powerCut : -1
        // Se apaga, parpadea y vuelve
        entity.power = since < 0 || since > 1 ? 1 : Math.min(1, since ** 2 + 0.05 + (Math.sin(this.clock * 47) * Math.sin(this.clock * 31) > 0.2 ? 0.5 * since : 0))
    }

    #clipAt(clock) {
        let start = 0
        for (const state of fight.states) {
            if (clock < start + state.duration || state === fight.states.at(-1)) return { state, time: clock - start }
            start += state.duration
        }
    }

    /** Un asalto del greybox: puñetazo del Jaeger, respuesta del Kaiju. */
    #takeTurns(delta) {
        const { jaeger, kaiju } = this.fighters
        const last = this.round
        this.round += delta / data.combat.round
        const t = this.round % 1
        for (const [at, { entity }] of [[0.22, kaiju], [0.7, jaeger]]) {
            if (last % 1 < at && t >= at) this.dispatchEvent({ type: 'hit', force: 1, position: entity.group.position.clone().setY(entity.params.height * 0.6) })
        }
        return [Combat.#blow(t, 0.22), Combat.#blow(t, 0.7)]
    }

    /** Golpe: carga lenta, impacto en `at` y recuperación. 0 → 1 → 0. */
    static #blow(t, at) {
        return t < at ? smoothstep(t, at - 0.13, at) ** 2 : 1 - smoothstep(t, at, at + 0.2)
    }

    #move(fighter, attack, hurt) {
        const { entity, clash } = fighter
        const { group, params, name } = entity
        const home = this.#home.set(...params.position)
        const k = smoothstep(this.advance, data.combat.start[name], 1)
        const steps = Math.round(home.distanceTo(clash) / entity.step) // 0: pelea sin moverse del sitio
        const last = fighter.phase
        fighter.phase = k * steps
        group.position.lerpVectors(home, clash, k)
        // Pisada: se ha cruzado un entero (avanzando, al llegar a él; retirándose, al dejarlo atrás)
        if (Math.floor(last) !== Math.floor(fighter.phase)) this.dispatchEvent({ type: 'stomp', position: group.position.clone(), force: name === 'jaeger' ? 1 : 0.7 })
        // El primer medio paso sale de la pose de reposo y el último vuelve a ella
        const gait = smoothstep(Math.min(fighter.phase, steps - fighter.phase), 0, 0.5)
        const { state, time } = this.#clipAt(this.clock)
        entity.setPose({ phase: fighter.phase, gait, attack, hurt, clip: { name: state.clip, time, weight: smoothstep(fighter.blend, 0, 1) } })
        // Los drones siguen iluminándolos: apuntan a donde están ahora
        entity.aimAt(this.world.environment.searchlights.targets[name]?.position)
    }

    /** Pies de todos, para que quien camina no los atraviese (WalkMap.moving). */
    feet() {
        return this.world.entities.filter((entity) => entity.group.visible).flatMap((entity) => entity.feet())
    }
}
