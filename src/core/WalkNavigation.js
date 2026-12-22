import * as THREE from 'three'
import FlyNavigation from './FlyNavigation.js'

const KEYS = {
    forward: ['KeyW', 'ArrowUp'], back: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
    sprint: ['ShiftLeft', 'ShiftRight'], crouch: ['KeyC'] // no Ctrl: Ctrl+W cerraría la pestaña
}
const EYE = 1.68 // m, ojos de una persona de 1.75–1.80
const CROUCH = 1.0
const SPEED = { walk: 4.4, sprint: 8, crouch: 1.9 } // m/s; correr va algo exagerado: el escenario mide 2 km
const GRAVITY = 13
const JUMP = 5.5 // ≈ 1.15 m: justo para pasar una barandilla
const RADIUS = 0.42

/**
 * WalkNavigation — recorrer la ciudad a pie, en primera persona.
 *
 * Diferencias con el vuelo: la mirada no inclina el movimiento, hay gravedad y salto, y WalkMap
 * impide atravesar paredes o caer al mar. La cámara va a la altura de los ojos, con el balanceo de
 * los pasos, y lleva una linterna.
 *
 * La captura del ratón es la de FlyNavigation (`pointer`): dos PointerLockControls sobre el mismo
 * canvas se activarían a la vez y girarían la cámara el doble.
 *
 * Eventos: 'step' ({ sprint }), 'land', 'flashlight' ({ on })
 */
export default class WalkNavigation extends THREE.EventDispatcher {
    constructor(camera, domElement, pointer, scene) {
        super()
        this.camera = camera
        this.domElement = domElement
        this.pointer = pointer
        this.enabled = false
        this.map = null // WalkMap; lo asigna World
        this.pressed = new Set()
        this.feet = new THREE.Vector3()
        this.velocity = new THREE.Vector3()
        this.eye = EYE
        this.bob = !window.matchMedia('(prefers-reduced-motion: reduce)').matches

        // Siempre en la escena, apagada con intensidad 0: añadir una luz recompilaría todos los materiales
        this.flashlight = new THREE.SpotLight('#fff1d6', 0, 70, 0.4, 0.55, 2)
        this.flashlight.name = 'Linterna'
        this.flashlightOn = true
        scene.add(this.flashlight, this.flashlight.target)

        this.onKeyDown = (event) => {
            if (!this.enabled || FlyNavigation.isTyping(event)) return
            this.pressed.add(event.code)
            if (event.code === 'Space') {
                event.preventDefault()
                if (this.grounded) this.velocity.y = JUMP
            }
            if (event.code.startsWith('Arrow')) event.preventDefault()
        }
        this.onKeyUp = (event) => this.pressed.delete(event.code)
        this.onBlur = () => this.pressed.clear()
        this.onClick = () => this.enabled && this.lock()
        window.addEventListener('keydown', this.onKeyDown)
        window.addEventListener('keyup', this.onKeyUp)
        window.addEventListener('blur', this.onBlur)
        domElement.addEventListener('click', this.onClick)
    }

    /** Captura el ratón. El navegador la niega sin un gesto previo o justo después de Esc: no es un error. */
    lock() {
        if (this.pointer.isLocked) return
        this.domElement.requestPointerLock()?.catch?.(() => {})
    }

    /** Baja la cámara al suelo libre más cercano y conserva el rumbo. Devuelve false si no hay dónde. */
    enable() {
        const { x, z } = this.camera.position
        const spot = this.map?.nearestFree(x, z) ?? this.map?.nearestFree(0, 0)
        if (!spot) return false
        const euler = new THREE.Euler().setFromQuaternion(this.camera.quaternion, 'YXZ')
        this.feet.set(spot[0], this.map.groundAt(...spot, 0.3), spot[1])
        this.camera.quaternion.setFromEuler(euler.set(0.04, this.#openHeading(euler.y), 0))
        this.velocity.set(0, 0, 0)
        this.height = this.feet.y
        this.phase = 0
        this.grounded = true
        this.enabled = true
        this.#place(0)
        this.flashlight.target.position.copy(this.camera.position).addScaledVector(this.#forward.set(0, 0, -1).applyQuaternion(this.camera.quaternion), 20)
        this.lock()
        return true
    }

    /** El rumbo actual o, si da contra una pared, el más despejado: no se empieza mirando un muro. */
    #openHeading(yaw) {
        const eyes = this.feet.clone().setY(this.feet.y + EYE)
        const clear = (a) => this.map.distanceAhead(eyes, this.#forward.set(-Math.sin(a), 0, -Math.cos(a)), 40)
        if (clear(yaw) > 8) return yaw
        const options = Array.from({ length: 16 }, (_, i) => yaw + ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI) / 8)
        return options.reduce((best, a) => (clear(a) > clear(best) + 1 ? a : best))
    }

    disable() {
        this.enabled = false
        this.pressed.clear()
        this.flashlight.intensity = 0
        if (this.pointer.isLocked) this.pointer.unlock()
    }

    toggleFlashlight() {
        this.flashlightOn = !this.flashlightOn
        this.dispatchEvent({ type: 'flashlight', on: this.flashlightOn })
    }

    #forward = new THREE.Vector3()
    #wish = new THREE.Vector3()

    #isDown(action) {
        return KEYS[action].some((code) => this.pressed.has(code))
    }

    update(delta) {
        if (!this.enabled || !this.map) return
        const axis = (a, b) => (this.#isDown(a) ? 1 : 0) - (this.#isDown(b) ? 1 : 0)
        const crouch = this.#isDown('crouch')
        const sprint = !crouch && this.#isDown('sprint')
        const speed = crouch ? SPEED.crouch : sprint ? SPEED.sprint : SPEED.walk

        // Dirección en el plano del suelo, sin la inclinación de la mirada
        this.#forward.set(0, 0, -1).applyQuaternion(this.camera.quaternion).setY(0).normalize()
        const [f, s] = [axis('forward', 'back'), axis('right', 'left')]
        this.#wish.set(this.#forward.x * f - this.#forward.z * s, 0, this.#forward.z * f + this.#forward.x * s)
        if (this.#wish.lengthSq() > 0) this.#wish.normalize().multiplyScalar(speed)
        const grip = 1 - Math.exp(-(this.grounded ? 11 : 2.5) * delta) // en el aire casi no se corrige
        this.velocity.x += (this.#wish.x - this.velocity.x) * grip
        this.velocity.z += (this.#wish.z - this.velocity.z) * grip

        // Pasos de 0.2 m como mucho: a la carrera y con pocos FPS no se atraviesa una barandilla
        const [fromX, fromZ] = [this.feet.x, this.feet.z]
        const steps = Math.max(1, Math.ceil((Math.hypot(this.velocity.x, this.velocity.z) * delta) / 0.2))
        for (let i = 0; i < steps; i++) this.#move(delta / steps)

        const moved = Math.hypot(this.feet.x - fromX, this.feet.z - fromZ)
        this.eye += ((crouch ? CROUCH : EYE) - this.eye) * (1 - Math.exp(-12 * delta))
        this.#place(moved, sprint, delta)
    }

    #move(dt) {
        const x = this.feet.x + this.velocity.x * dt
        const z = this.feet.z + this.velocity.z * dt
        // Al borde del mar se resbala: primero el movimiento entero, luego cada eje por separado
        for (const [tx, tz] of [[x, z], [x, this.feet.z], [this.feet.x, z]]) {
            const [px, pz] = this.map.resolve(tx, tz, this.feet.y, RADIUS)
            if (!this.map.canStand(px, pz)) continue
            this.feet.x = px
            this.feet.z = pz
            break
        }
        this.velocity.y -= GRAVITY * dt
        this.feet.y += this.velocity.y * dt
        const ground = this.map.groundAt(this.feet.x, this.feet.z, this.feet.y)
        const wasGrounded = this.grounded
        // Pegado al suelo al bajar un bordillo; en el aire solo si ya se ha llegado
        this.grounded = this.velocity.y <= 0 && this.feet.y <= ground + (wasGrounded ? 0.3 : 0)
        if (!this.grounded) return
        if (!wasGrounded && this.velocity.y < -3) this.dispatchEvent({ type: 'land' })
        this.feet.y = ground
        this.velocity.y = 0
    }

    #place(moved, sprint = false, delta = 0) {
        // Balanceo: un ciclo vertical por paso y uno lateral cada dos
        if (this.grounded && moved > 0) {
            const before = Math.floor(this.phase)
            this.phase += moved / (sprint ? 1.35 : 0.85)
            if (Math.floor(this.phase) !== before) this.dispatchEvent({ type: 'step', sprint })
        }
        const active = this.bob && moved > 0.001 ? 1 : 0
        this.sway = (this.sway ?? 0) + (active - (this.sway ?? 0)) * (1 - Math.exp(-8 * delta))
        const vertical = -Math.abs(Math.sin(this.phase * Math.PI)) * (sprint ? 0.07 : 0.04) * this.sway
        // Los escalones se suavizan; el salto no
        this.height = this.grounded ? this.height + (this.feet.y - this.height) * (1 - Math.exp(-16 * delta)) : this.feet.y
        this.camera.position.set(this.feet.x, this.height + this.eye + vertical, this.feet.z)

        // Linterna: en la mano derecha, y la mira llega un poco después que la vista
        this.#forward.set(0.28, -0.32, 0).applyQuaternion(this.camera.quaternion)
        this.flashlight.position.copy(this.camera.position).add(this.#forward)
        this.#forward.set(0, 0, -1).applyQuaternion(this.camera.quaternion)
        // La luz cae con 1/d²: a un metro de una pared la quemaría. El ojo se adapta; aquí baja la linterna
        const gap = this.map.distanceAhead(this.camera.position, this.#forward)
        const goal = this.flashlightOn ? 420 * Math.min(1, (gap / 8) ** 2) : 0
        this.flashlight.intensity += (goal - this.flashlight.intensity) * (1 - Math.exp(-12 * delta))
        this.flashlight.target.position.lerp(this.#forward.multiplyScalar(20).add(this.camera.position), 1 - Math.exp(-14 * delta))
    }

    dispose() {
        window.removeEventListener('keydown', this.onKeyDown)
        window.removeEventListener('keyup', this.onKeyUp)
        window.removeEventListener('blur', this.onBlur)
        this.domElement.removeEventListener('click', this.onClick)
        this.flashlight.target.removeFromParent()
        this.flashlight.removeFromParent()
        this.flashlight.dispose()
    }
}
