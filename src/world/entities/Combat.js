import * as THREE from 'three'
import data from '../../config/interaction.js'

/**
 * Combat — el Jaeger y el Kaiju avanzan por la avenida, se golpean y, al terminar, vuelven a su sitio.
 *
 * Anima los proxies por código: posición, balanceo del cuerpo y pasos alternos. Los modelos de
 * Blender traerán sus clips (AnimationMixer); entonces bastará con cambiar #pose: el recorrido, los
 * tiempos y los eventos (pisadas, golpes) son los mismos.
 *
 * `advance` va de 0 (en su sitio) a 1 (cuerpo a cuerpo): apagar a mitad de camino solo invierte el
 * sentido.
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
        const entities = world.city.params.entities
        this.fighters = Object.fromEntries(
            Object.keys(entities).map((name, i) => {
                const { group } = world.proxies[i]
                const body = group.children[0]
                return [name, { name, group, body, params: entities[name], baseY: body.position.y, rest: body.children.map((part) => part.position.clone()), phase: 0, lunge: 0 }]
            })
        )
        this.clash = Object.fromEntries(Object.entries(data.combat.clash).map(([name, p]) => [name, new THREE.Vector3(...p)]))
    }

    toggle(on = !this.active) {
        this.active = on
        this.round = 0
    }

    #home = new THREE.Vector3()

    update(delta) {
        if (!this.active && this.advance === 0) return
        const { approach, retreat, round } = data.combat
        const before = this.advance
        this.advance = this.active ? Math.min(1, before + delta / approach) : Math.max(0, before - delta / retreat)
        const walking = this.advance !== before

        // Un asalto: puñetazo del Jaeger, respuesta del Kaiju
        const { jaeger, kaiju } = this.fighters
        let [punch, bite] = [0, 0]
        if (this.active && this.advance === 1) {
            const last = this.round
            this.round += delta / round
            const t = this.round % 1
            punch = Combat.#blow(t, 0.22)
            bite = Combat.#blow(t, 0.7)
            for (const [at, victim] of [[0.22, kaiju], [0.7, jaeger]]) {
                if (last % 1 < at && t >= at) this.dispatchEvent({ type: 'hit', position: victim.group.position.clone().setY(victim.params.height * 0.6) })
            }
        }
        for (const f of [jaeger, kaiju]) {
            const k = THREE.MathUtils.smoothstep(this.advance, 0, 1)
            f.group.position.lerpVectors(this.#home.set(...f.params.position), this.clash[f.name], k)
            this.#pose(f, delta, walking, f === jaeger ? punch : bite, f === jaeger ? bite : punch)
            // Los drones siguen iluminándolos: apuntan a donde están ahora
            this.world.environment.searchlights.targets[f.name]?.position.copy(f.group.position)
        }
        if (this.advance === 0) this.dispatchEvent({ type: 'end' })
    }

    /** Golpe: carga lenta, impacto en `at` y recuperación. 0 → 1 → 0. */
    static #blow(t, at) {
        return t < at ? THREE.MathUtils.smoothstep(t, at - 0.13, at) ** 2 : 1 - THREE.MathUtils.smoothstep(t, at, at + 0.2)
    }

    #pose(f, delta, walking, attack, hurt) {
        const last = Math.floor(f.phase)
        if (walking) f.phase += delta / data.combat.stride[f.name]
        else f.phase = Math.round(f.phase) // acaba con los dos pies en el suelo
        if (Math.floor(f.phase) !== last) this.dispatchEvent({ type: 'stomp', position: f.group.position.clone(), force: f.name === 'jaeger' ? 1 : 0.7 })

        const s = f.body.scale.y
        const swing = walking ? Math.sin(f.phase * Math.PI) : 0
        const foot = Math.floor(f.phase) % 2 ? 1 : -1
        f.body.position.y = f.baseY + Math.abs(swing) * 1.6
        f.body.position.z = attack * 7 - hurt * 4
        f.body.rotation.z = swing * foot * 0.035 + hurt * 0.05
        f.body.rotation.x = attack * 0.1 - hurt * 0.09

        // Piernas (piezas 0 y 1): se adelanta y se levanta la que da el paso
        for (const i of [0, 1]) {
            const mine = (i === 0 ? -1 : 1) === foot
            f.body.children[i].position.copy(f.rest[i])
            if (mine) f.body.children[i].position.add(this.#home.set(0, (Math.abs(swing) * 4) / s, (Math.abs(swing) * 7) / s))
        }
        const arm = f.name === 'jaeger' ? 4 : 3 // brazo derecho del Jaeger, cabeza del Kaiju
        f.body.children[arm].position.copy(f.rest[arm])
        f.body.children[arm].position.z += (attack * 14) / s
        if (f.name === 'jaeger') f.body.children[arm].position.y += (attack * 12) / s
    }

    /** Pies como círculos, para que quien camina no los atraviese (WalkMap.moving). */
    feet() {
        const p = new THREE.Vector3()
        return Object.values(this.fighters).filter((f) => f.group.visible).flatMap((f) =>
            [0, 1].map((i) => {
                f.body.children[i].getWorldPosition(p)
                return { x: p.x, z: p.z, r: p.y > 3 ? 0 : f.name === 'jaeger' ? 6.5 : 6 }
            })
        )
    }
}
