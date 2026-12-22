import * as THREE from 'three'

const CLICK = 5 // px: más movimiento es un arrastre
const DRONE_REACH = 30 // px alrededor del dron

/**
 * Picker — qué hay bajo el puntero.
 *
 * Drones: miden 3 m y vuelan a más de 100, así que acertarles con un rayo sería difícil. Se proyectan
 * a la pantalla y se elige el que esté a menos de DRONE_REACH píxeles y no quede tras un edificio.
 * El resto (doble clic): un Raycaster contra la ciudad, solo en ese momento.
 *
 * Eventos: 'hover' ({ drone }), 'drone' ({ drone }) al hacer clic, 'focus' ({ point, size })
 */
export default class Picker extends THREE.EventDispatcher {
    constructor(engine) {
        super()
        this.engine = engine
        this.canvas = engine.canvas
        this.enabled = () => ['orbita', 'dron'].includes(engine.camera.mode)
        this.raycaster = new THREE.Raycaster()
        this.pointer = { x: 0, y: 0, down: null }
        this.hovered = null

        this.onMove = (e) => Object.assign(this.pointer, { x: e.clientX, y: e.clientY, inside: e.pointerType === 'mouse' })
        this.onLeave = () => (this.pointer.inside = false)
        this.onDown = (e) => (this.pointer.down = e.button === 0 ? { x: e.clientX, y: e.clientY } : null)
        this.onUp = (e) => {
            const { down } = this.pointer
            this.pointer.down = null
            if (!down || !this.enabled() || Math.hypot(e.clientX - down.x, e.clientY - down.y) > CLICK) return
            const drone = this.#droneAt(e.clientX, e.clientY)
            if (drone) this.dispatchEvent({ type: 'drone', drone })
        }
        this.onDouble = (e) => {
            if (this.enabled() && !this.#droneAt(e.clientX, e.clientY)) this.#focusAt(e.clientX, e.clientY)
        }
        this.canvas.addEventListener('pointermove', this.onMove)
        this.canvas.addEventListener('pointerleave', this.onLeave)
        this.canvas.addEventListener('pointerdown', this.onDown)
        this.canvas.addEventListener('pointerup', this.onUp)
        this.canvas.addEventListener('dblclick', this.onDouble)
    }

    #v = new THREE.Vector3()
    #direction = new THREE.Vector3()

    /** Posición en pantalla (px), o null si está detrás de la cámara o fuera. */
    project(position) {
        const { width, height } = this.engine.sizes
        this.#v.copy(position).project(this.engine.camera.instance)
        if (this.#v.z > 1 || Math.abs(this.#v.x) > 1 || Math.abs(this.#v.y) > 1) return null
        return { x: ((this.#v.x + 1) / 2) * width, y: ((1 - this.#v.y) / 2) * height }
    }

    #droneAt(x, y) {
        const { searchlights } = this.engine.world.environment
        if (!searchlights.group.visible) return null
        const eye = this.engine.camera.instance.position
        let best = null
        let reach = DRONE_REACH
        for (const drone of searchlights.drones) {
            const p = this.project(drone.body.position)
            const d = p ? Math.hypot(p.x - x, p.y - y) : Infinity
            if (d >= reach || drone === this.engine.camera.drone) continue
            const distance = this.#direction.subVectors(drone.body.position, eye).length()
            this.#direction.divideScalar(distance)
            if (searchlights.obstacles?.rayHit(eye, this.#direction, distance) < distance) continue
            best = drone
            reach = d
        }
        return best
    }

    #focusAt(x, y) {
        const { world, sizes, camera } = this.engine
        this.raycaster.setFromCamera({ x: (x / sizes.width) * 2 - 1, y: 1 - (y / sizes.height) * 2 }, camera.instance)
        const { city, entities } = world
        const bodies = entities.filter((e) => e.group.visible).map((e) => e.proxy.body)
        const solids = [city.instances?.mesh, city.street.group, city.avenue.group, city.waterfront.group, city.streetscape.layers.volumes].filter(Boolean)
        const [hit] = this.raycaster.intersectObjects([...bodies, ...solids], true)
        if (!hit) return
        const body = entities.find((e) => e.proxy.body.getObjectById(hit.object.id))
        // A un personaje se le encuadra entero; a lo demás, el punto tocado
        if (body) this.dispatchEvent({ type: 'focus', point: body.group.position.clone().setY(body.params.height * 0.55), size: body.params.height })
        else this.dispatchEvent({ type: 'focus', point: hit.point, size: 0 })
    }

    /** El hover se mira ~15 veces por segundo y nunca mientras se arrastra. */
    update(elapsed) {
        if (elapsed - (this.checked ?? 0) < 0.066) return
        this.checked = elapsed
        const busy = !this.pointer.inside || this.pointer.down || !this.enabled() || this.engine.camera.travel.active
        const drone = busy ? null : this.#droneAt(this.pointer.x, this.pointer.y)
        if (drone === this.hovered) return
        this.hovered = drone
        this.canvas.style.cursor = drone ? 'pointer' : ''
        this.dispatchEvent({ type: 'hover', drone })
    }

    dispose() {
        this.canvas.removeEventListener('pointermove', this.onMove)
        this.canvas.removeEventListener('pointerleave', this.onLeave)
        this.canvas.removeEventListener('pointerdown', this.onDown)
        this.canvas.removeEventListener('pointerup', this.onUp)
        this.canvas.removeEventListener('dblclick', this.onDouble)
    }
}
