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
 * En la Fase 12 se reemplaza por una Entity con el .glb real.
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
        const body = params.shape === 'beast' ? this.#buildBeast() : this.#buildHumanoid()
        this.group.add(body)
        this.#fitHeight(body, params.height)

        this.group.position.set(...params.position)
        this.group.rotation.y = THREE.MathUtils.degToRad(params.rotationY ?? 0)

        this.#addFootprint(params.clearance)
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
