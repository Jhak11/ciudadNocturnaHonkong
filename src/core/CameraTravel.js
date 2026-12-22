import * as THREE from 'three'

/**
 * CameraTravel — viaje de la cámara de un encuadre a otro.
 *
 * Interpolar en línea recta atravesaría los edificios. En los viajes largos la cámara se eleva como
 * un helicóptero: sube primero, cruza por encima y baja al final. La orientación usa slerp entre
 * cuaterniones: gira por el camino más corto y a velocidad uniforme.
 */
const ease = (t) => t * t * t * (t * (6 * t - 15) + 10) // smootherstep: arranca y frena sin tirón
const between = (a, b, t) => ease(THREE.MathUtils.clamp((t - a) / (b - a), 0, 1))

export default class CameraTravel {
    constructor(camera) {
        this.camera = camera
        this.active = false
        this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    }

    /** @returns {Promise<boolean>}  true al llegar, false si se interrumpe */
    start({ position, target, fov }) {
        this.cancel()
        this.from = { position: this.camera.position.clone(), quaternion: this.camera.quaternion.clone(), fov: this.camera.fov }
        const look = new THREE.Matrix4().lookAt(position, target, this.camera.up)
        this.to = { position: position.clone(), target: target.clone(), quaternion: new THREE.Quaternion().setFromRotationMatrix(look), fov }
        const distance = this.from.position.distanceTo(position)
        const flat = Math.hypot(position.x - this.from.position.x, position.z - this.from.position.z)
        this.cruise = flat > 90 ? Math.max(this.from.position.y, position.y, Math.min(190, 60 + flat * 0.25)) : 0
        this.duration = this.reduced ? 0 : THREE.MathUtils.clamp(0.9 + distance / 280, 0.9, 3.6)
        this.time = 0
        this.active = true
        return new Promise((resolve) => (this.finish = resolve))
    }

    /** @returns {boolean} true mientras dura */
    update(delta) {
        if (!this.active) return false
        this.time += delta
        const t = this.duration ? Math.min(1, this.time / this.duration) : 1
        const { from, to, camera } = this
        camera.position.lerpVectors(from.position, to.position, this.cruise ? between(0.12, 0.88, t) : ease(t))
        if (this.cruise) {
            const up = between(0, 0.4, t)
            const down = between(0.6, 1, t)
            camera.position.y = THREE.MathUtils.lerp(THREE.MathUtils.lerp(from.position.y, this.cruise, up), to.position.y, down)
        }
        camera.quaternion.slerpQuaternions(from.quaternion, to.quaternion, ease(t))
        camera.fov = THREE.MathUtils.lerp(from.fov, to.fov, ease(t))
        camera.updateProjectionMatrix()
        if (t === 1) this.#end(true)
        return true
    }

    cancel() {
        if (this.active) this.#end(false)
    }

    #end(arrived) {
        this.active = false
        this.finish?.(arrived)
        this.finish = null
    }
}
