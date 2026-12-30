import * as THREE from 'three'
import FlyNavigation from './FlyNavigation.js'

const KEYS = { forward: ['KeyW', 'ArrowUp'], back: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], run: ['ShiftLeft', 'ShiftRight'] }
const DISTANCE = { start: 95, min: 60, max: 170 } // m hasta el personaje
const PITCH = [-0.95, 0.3] // rad: desde arriba … desde el suelo
const SENSITIVITY = 0.002 // rad por píxel
const ENTER = 1.2 // s hasta colocarse detrás

/**
 * ChaseNavigation — tercera persona: la cámara sigue a un personaje y las teclas dicen hacia dónde va.
 *
 * No sabe a quién sigue. `subject` (World) da el punto que mirar, su rumbo y qué hay libre, y recibe en
 * `input` la dirección pedida, relativa a la cámara: W es «hacia donde miro».
 *
 * El ratón gira la cámara alrededor del personaje. Si un edificio se interpone, la cámara se acerca y sube:
 * con solo acercarse acabaría metida en el cuerpo.
 *
 * La captura del ratón es la de FlyNavigation (`pointer`), como en WalkNavigation.
 */
export default class ChaseNavigation {
    constructor(camera, domElement, pointer) {
        this.camera = camera
        this.domElement = domElement
        this.pointer = pointer
        this.enabled = false
        this.subject = null // Pilot; lo asigna World
        this.pressed = new Set()
        this.distance = DISTANCE.start

        this.onKeyDown = (event) => {
            if (!this.enabled || FlyNavigation.isTyping(event)) return
            this.pressed.add(event.code)
            if (event.code.startsWith('Arrow')) event.preventDefault()
        }
        this.onKeyUp = (event) => this.pressed.delete(event.code)
        this.onBlur = () => this.pressed.clear()
        this.onClick = () => this.enabled && this.lock()
        this.onMouseMove = ({ movementX, movementY }) => {
            if (!this.enabled || !this.pointer.isLocked) return
            this.yaw -= movementX * SENSITIVITY
            this.pitch = THREE.MathUtils.clamp(this.pitch - movementY * SENSITIVITY, ...PITCH)
        }
        this.onWheel = (event) => {
            if (!this.enabled) return
            event.preventDefault()
            this.distance = THREE.MathUtils.clamp(this.distance * (event.deltaY < 0 ? 0.9 : 1.11), DISTANCE.min, DISTANCE.max)
        }
        window.addEventListener('keydown', this.onKeyDown)
        window.addEventListener('keyup', this.onKeyUp)
        window.addEventListener('blur', this.onBlur)
        document.addEventListener('mousemove', this.onMouseMove)
        domElement.addEventListener('click', this.onClick)
        domElement.addEventListener('wheel', this.onWheel, { passive: false })
    }

    /** El navegador niega la captura sin un gesto previo o justo después de Esc: no es un error. */
    lock() {
        if (!this.pointer.isLocked) this.domElement.requestPointerLock()?.catch?.(() => {})
    }

    enable() {
        if (!this.subject) return false
        this.yaw = this.subject.heading
        this.pitch = -0.2
        this.reach = this.distance
        this.from = this.camera.position.clone()
        this.entering = 0
        this.enabled = true
        this.lock()
        return true
    }

    disable() {
        this.enabled = false
        this.pressed.clear()
        if (this.pointer.isLocked) this.pointer.unlock()
    }

    #focus = new THREE.Vector3()
    #back = new THREE.Vector3()

    #isDown(action) {
        return KEYS[action].some((code) => this.pressed.has(code))
    }

    update(delta) {
        if (!this.enabled) return
        const axis = (a, b) => (this.#isDown(a) ? 1 : 0) - (this.#isDown(b) ? 1 : 0)
        const [f, s] = [axis('forward', 'back'), axis('right', 'left')]
        const [sin, cos] = [Math.sin(this.yaw), Math.cos(this.yaw)]
        Object.assign(this.subject.input, { x: sin * f - cos * s, z: cos * f + sin * s, run: this.#isDown('run') })

        const focus = this.subject.focus(this.#focus)
        const back = this.#back.set(-sin * Math.cos(this.pitch), -Math.sin(this.pitch), -cos * Math.cos(this.pitch))
        const free = this.#freeDistance(focus, back)
        this.reach = free < this.reach ? free : this.reach + (free - this.reach) * (1 - Math.exp(-delta / 0.5)) // acercarse, ya; alejarse, despacio
        const { position } = this.camera
        position.copy(focus).addScaledVector(back, this.reach)
        position.y = Math.max(3, position.y + (this.distance - this.reach) * 0.6)
        if (this.entering < 1) {
            this.entering = Math.min(1, this.entering + delta / ENTER)
            position.lerpVectors(this.from, position, THREE.MathUtils.smoothstep(this.entering, 0, 1))
        }
        this.camera.lookAt(focus)
    }

    /** Metros que la cámara puede retroceder sin entrar en un edificio. */
    #freeDistance({ x, y, z }, back) {
        for (let d = 4; d < this.distance; d += 2) if (!this.subject.isOpen(x + back.x * d, Math.max(3, y + back.y * d), z + back.z * d)) return d - 2
        return this.distance
    }

    dispose() {
        window.removeEventListener('keydown', this.onKeyDown)
        window.removeEventListener('keyup', this.onKeyUp)
        window.removeEventListener('blur', this.onBlur)
        document.removeEventListener('mousemove', this.onMouseMove)
        this.domElement.removeEventListener('click', this.onClick)
        this.domElement.removeEventListener('wheel', this.onWheel)
    }
}
