import * as THREE from 'three'
import Layers from '../Layers.js'

/**
 * EntityProxy — volumen provisional ("placeholder") de un modelo que aún no existe.
 *
 * En el greybox sirve para decidir, ANTES de modelar en Blender:
 *   - qué tan grande se ve el robot/criatura junto a los edificios
 *   - dónde se para cada uno y cómo los encuadra la cámara
 *   - cuánto espacio de la ciudad hay que despejar (clearance)
 *
 * Se arma con primitivas y luego se ESCALA para que su altura total sea
 * exactamente `params.height`, sin importar las proporciones elegidas.
 * Con el .glb cargado (ver Entity) deja de verse, pero sigue ahí: es el volumen barato para los haces
 * de los drones y los clics, y lo que enseña el lado greybox del comparador.
 */
export default class EntityProxy {
    /**
     * @param {object} params  un elemento de config.entities
     * @param {string} color
     */
    constructor(params, color) {
        this.params = params
        this.geometries = []
        this.material = new THREE.MeshStandardMaterial({ color, roughness: 0.7 })

        this.group = new THREE.Group()
        this.group.name = params.label

        // Se construye con altura "unitaria" (≈1) y después se escala.
        const build = { beast: () => this.#buildBeast(), quadruped: () => this.#buildQuadruped() }[params.shape]
        const body = build?.() ?? this.#buildHumanoid()
        this.group.add(body)
        this.#fitHeight(body, params.height)
        this.body = body
        this.baseY = body.position.y
        this.rest = body.children.map((part) => part.position.clone())

        this.group.position.set(...params.position)
        this.group.rotation.y = THREE.MathUtils.degToRad(params.rotationY ?? 0)

        this.#addFootprint(params.clearance)
    }

    /** Mostrarlo o dejarlo solo como volumen: el raycaster lo sigue encontrando aunque no se dibuje. */
    setVisible(on) {
        this.material.visible = this.footprintMaterial.visible = on
    }

    /**
     * @param {object} pose  phase: pasos dados (entero = pie en el suelo); attack y hurt: 0…1
     */
    setPose({ phase, attack, hurt }, tilt = this.params.model?.tilt ?? 1) {
        const { body, rest } = this
        const s = body.scale.y
        const swing = Math.abs(Math.sin(phase * Math.PI))
        const foot = Math.floor(phase) % 2 ? 1 : -1
        body.position.y = this.baseY + swing * 1.6
        EntityProxy.lean(body, attack, hurt, tilt)
        body.rotation.z += swing * foot * 0.035

        // Piernas (piezas 0 y 1): se adelanta y se levanta la que da el paso
        for (const i of [0, 1]) {
            const mine = (i === 0 ? -1 : 1) === foot
            body.children[i].position.copy(rest[i])
            if (!mine) continue
            body.children[i].position.y += (swing * 4) / s
            body.children[i].position.z += (swing * 7) / s
        }
        const beast = this.params.shape !== 'humanoid'
        const arm = beast ? 3 : 4 // cabeza de la criatura, brazo derecho del robot
        body.children[arm].position.copy(rest[arm])
        body.children[arm].position.z += (attack * 14) / s
        if (!beast) body.children[arm].position.y += (attack * 12) / s
    }

    /** Todo el cuerpo se vence hacia delante al golpear y hacia atrás al recibir. */
    static lean(object, attack, hurt, tilt = 1) {
        object.position.z = attack * 7 - hurt * 4
        object.rotation.z = hurt * 0.05 * tilt
        object.rotation.x = (attack * 0.1 - hurt * 0.09) * tilt
    }

    /** Pies como círculos { x, z, r } (WalkMap.moving). r = 0: está en el aire. */
    feet() {
        const p = new THREE.Vector3()
        return [0, 1].map((i) => {
            this.body.children[i].getWorldPosition(p)
            return { x: p.x, z: p.z, r: p.y > 3 ? 0 : 6 }
        })
    }

    /** Pieza de caja con su pivote en la base. */
    #box(w, h, d, x, y, z) {
        const geometry = new THREE.BoxGeometry(w, h, d)
        geometry.translate(0, h / 2, 0)
        this.geometries.push(geometry)
        const mesh = new THREE.Mesh(geometry, this.material)
        mesh.position.set(x, y, z)
        mesh.layers.enable(Layers.entityShadow) // proyecta sombra con los focos de los drones
        // y la RECIBE: sin esto el foco ilumina el cuerpo aunque un edificio lo tape
        mesh.receiveShadow = true
        return mesh
    }

    /** Figura humanoide de proporciones robustas (piernas, torso, brazos, cabeza). */
    #buildHumanoid() {
        const g = new THREE.Group()
        g.add(this.#box(0.13, 0.46, 0.14, -0.1, 0, 0)) // pierna izq.
        g.add(this.#box(0.13, 0.46, 0.14, 0.1, 0, 0)) // pierna der.
        g.add(this.#box(0.4, 0.36, 0.22, 0, 0.46, 0)) // torso
        g.add(this.#box(0.1, 0.44, 0.12, -0.25, 0.38, 0)) // brazo izq.
        g.add(this.#box(0.1, 0.44, 0.12, 0.25, 0.38, 0)) // brazo der.
        const head = this.#box(0.12, 0.12, 0.12, 0, 0.84, 0.02) // cabeza
        head.name = 'head'
        g.add(head)
        return g
    }

    /** Criatura encorvada: cuerpo inclinado hacia adelante (+Z), patas y cabeza baja. */
    #buildBeast() {
        const g = new THREE.Group()
        g.add(this.#box(0.16, 0.4, 0.18, -0.16, 0, -0.1)) // pata izq.
        g.add(this.#box(0.16, 0.4, 0.18, 0.16, 0, -0.1)) // pata der.

        const torso = this.#box(0.5, 0.7, 0.4, 0, 0.3, -0.1)
        torso.rotation.x = THREE.MathUtils.degToRad(40) // inclinado hacia adelante
        g.add(torso)

        const head = this.#box(0.32, 0.26, 0.34, 0, 0.58, 0.42) // cabeza ancha con cresta
        head.name = 'head' // tools/project.mjs lo usa para encuadrar
        g.add(head)

        const tail = this.#box(0.14, 0.14, 0.7, 0, 0.25, -0.75)
        g.add(tail)
        return g
    }

    /** Cuadrúpedo agazapado (Otachi): brazos muy abiertos por delante y cola larga. Origen entre las patas. */
    #buildQuadruped() {
        const g = new THREE.Group()
        g.add(this.#box(0.14, 0.5, 0.3, -0.14, 0, 0)) // pata izq.
        g.add(this.#box(0.14, 0.5, 0.3, 0.14, 0, 0)) // pata der.
        g.add(this.#box(0.4, 0.45, 0.85, 0, 0.55, 0.35)) // tronco
        const head = this.#box(0.2, 0.28, 0.32, 0, 0.62, 0.92)
        head.name = 'head'
        g.add(head)
        g.add(this.#box(0.16, 0.2, 1.4, 0, 0.3, -0.75)) // cola
        for (const x of [-1, 1]) {
            g.add(this.#box(0.35, 0.16, 0.2, 0.37 * x, 0.6, 0.5)) // hombro
            g.add(this.#box(0.13, 0.65, 0.2, 0.48 * x, 0, 0.72)) // brazo
        }
        return g
    }

    /** Escala el cuerpo para que su altura real sea `height` y lo apoya en y = 0. */
    #fitHeight(body, height) {
        const box = new THREE.Box3().setFromObject(body)
        const size = box.getSize(new THREE.Vector3())
        const s = height / size.y
        body.scale.setScalar(s)
        body.position.y = -box.min.y * s
    }

    /** Círculo en el suelo que marca el área reservada (clearance). */
    #addFootprint(radius) {
        const geometry = new THREE.RingGeometry(radius - 0.6, radius, 64)
        this.geometries.push(geometry)
        this.footprintMaterial = new THREE.MeshBasicMaterial({ color: this.material.color, side: THREE.DoubleSide })
        const ring = new THREE.Mesh(geometry, this.footprintMaterial)
        ring.rotation.x = -Math.PI / 2
        ring.position.y = 0.2 // por encima de las aceras (0.15 m)
        this.group.add(ring)
    }

    /**
     * @param {GUI} folder
     * @param {(position: number[]) => void} onMove  se llama al soltar un control de posición
     */
    setDebug(folder, onMove) {
        if (!folder) return
        const moved = () => onMove?.(this.group.position.toArray())
        folder.add(this.group, 'visible').name('Visible')
        folder.add(this.group.position, 'x', -300, 300, 1).name('Posición X').onFinishChange(moved)
        folder.add(this.group.position, 'z', -1000, 300, 1).name('Posición Z').onFinishChange(moved)
        folder
            .add({ rot: this.params.rotationY ?? 0 }, 'rot', -180, 180, 1)
            .name('Rotación Y (°)')
            .onChange((v) => (this.group.rotation.y = THREE.MathUtils.degToRad(v)))
    }

    dispose() {
        this.group.removeFromParent()
        this.geometries.forEach((g) => g.dispose())
        this.material.dispose()
        this.footprintMaterial.dispose()
    }
}
