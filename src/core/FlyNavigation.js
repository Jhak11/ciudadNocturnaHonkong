import * as THREE from 'three'
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js'

/**
 * FlyNavigation — vuelo libre por la escena a VELOCIDAD CONSTANTE.
 *
 * Por qué no basta con OrbitControls: su zoom ("dolly") acerca la cámara a un punto objetivo
 * avanzando una FRACCIÓN de la distancia que queda. Cada paso es más corto que el anterior:
 * cuanto más te acercas, más lento vas, y nunca llegas a atravesar el objetivo.
 * Aquí la cámara avanza `velocidad × delta` metros por frame, esté donde esté.
 *
 *   Ratón (clic para capturarlo)  mirar · Esc lo libera
 *   W A S D / flechas             avanzar (hacia donde se mira), retroceder, lateral
 *   E / Espacio · Q / C           subir · bajar (vertical del mundo)
 *   Shift                         ×4 de velocidad mientras se mantiene
 *   Rueda                         cambiar la velocidad base (×1.25 por paso)
 *
 * PointerLockControls (Three.js) gestiona la captura del ratón (Pointer Lock API) y el giro
 * de la cámara (yaw/pitch, sin roll). El desplazamiento lo hace esta clase en update(delta).
 */
const KEYS = {
    forward: ['KeyW', 'ArrowUp'],
    back: ['KeyS', 'ArrowDown'],
    left: ['KeyA', 'ArrowLeft'],
    right: ['KeyD', 'ArrowRight'],
    up: ['KeyE', 'Space'],
    down: ['KeyQ', 'KeyC'],
    fast: ['ShiftLeft', 'ShiftRight']
}

export default class FlyNavigation extends THREE.EventDispatcher {
    constructor(camera, domElement) {
        super()
        this.camera = camera
        this.domElement = domElement
        this.speed = 40 // m/s
        this.minSpeed = 2
        this.maxSpeed = 1500
        this.enabled = false
        this.pressed = new Set()

        this.controls = new PointerLockControls(camera, domElement)
        this.controls.pointerSpeed = 0.8

        this.#forward = new THREE.Vector3()
        this.#right = new THREE.Vector3()
        this.#move = new THREE.Vector3()

        this.onKeyDown = (event) => {
            if (!this.enabled || FlyNavigation.#isTyping(event)) return
            this.pressed.add(event.code)
            if (event.code === 'Space') event.preventDefault() // que no haga scroll ni pulse botones
        }
        this.onKeyUp = (event) => this.pressed.delete(event.code)
        this.onBlur = () => this.pressed.clear() // al cambiar de ventana no queda una tecla "pegada"
        this.onWheel = (event) => {
            if (!this.enabled) return
            event.preventDefault()
            this.setSpeed(this.speed * (event.deltaY < 0 ? 1.25 : 0.8))
        }
        this.onClick = () => this.enabled && !this.controls.isLocked && this.controls.lock()

        window.addEventListener('keydown', this.onKeyDown)
        window.addEventListener('keyup', this.onKeyUp)
        window.addEventListener('blur', this.onBlur)
        domElement.addEventListener('wheel', this.onWheel, { passive: false })
        domElement.addEventListener('click', this.onClick)
    }

    #forward
    #right
    #move

    /** No mover la cámara mientras se escribe en un campo de la GUI. */
    static #isTyping(event) {
        const tag = event.target?.tagName
        return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'
    }

    setSpeed(speed) {
        this.speed = THREE.MathUtils.clamp(speed, this.minSpeed, this.maxSpeed)
        this.dispatchEvent({ type: 'speed', speed: this.speed })
    }

    enable() {
        this.enabled = true
    }

    disable() {
        this.enabled = false
        this.pressed.clear()
        if (this.controls.isLocked) this.controls.unlock()
    }

    #isDown(action) {
        return KEYS[action].some((code) => this.pressed.has(code))
    }

    update(delta) {
        if (!this.enabled) return
        const axis = (positive, negative) => (this.#isDown(positive) ? 1 : 0) - (this.#isDown(negative) ? 1 : 0)
        const forward = axis('forward', 'back')
        const strafe = axis('right', 'left')
        const vertical = axis('up', 'down')
        if (!forward && !strafe && !vertical) return

        // Avanzar: en la dirección de la mirada (incluida su inclinación) → se vuela de verdad.
        // Lateral: perpendicular a la mirada y horizontal. Vertical: el eje Y del mundo.
        this.camera.getWorldDirection(this.#forward)
        this.#right.crossVectors(this.#forward, this.camera.up).normalize()
        this.#move
            .set(0, 0, 0)
            .addScaledVector(this.#forward, forward)
            .addScaledVector(this.#right, strafe)
            .addScaledVector(this.camera.up, vertical)
            .normalize() // en diagonal no se va más rápido

        const speed = this.speed * (this.#isDown('fast') ? 4 : 1)
        this.camera.position.addScaledVector(this.#move, speed * delta)
        this.camera.position.y = Math.max(this.camera.position.y, 0.5) // no atravesar el suelo
    }

    dispose() {
        this.disable()
        window.removeEventListener('keydown', this.onKeyDown)
        window.removeEventListener('keyup', this.onKeyUp)
        window.removeEventListener('blur', this.onBlur)
        this.domElement.removeEventListener('wheel', this.onWheel)
        this.domElement.removeEventListener('click', this.onClick)
        this.controls.dispose()
    }
}
