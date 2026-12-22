import * as THREE from 'three'
import DroneModel from './DroneModel.js'
import BeamMaterial from '../../../materials/BeamMaterial.js'

const UP = new THREE.Vector3(0, 1, 0)
const TAU = Math.PI * 2
const DEG = Math.PI / 180

/**
 * Drone — un dron que orbita la pelea e ilumina a una entidad con su reflector.
 *
 *   órbita   círculo horizontal alrededor del centro de la escena + vaivén vertical lento
 *   actitud  rumbo tangente a la órbita, ligera inclinación hacia delante y hacia el centro
 *   mira     punto de la entidad (a 0.6 de su altura) + deriva lenta (dos senos de periodos
 *            inconmensurables: nunca se repite igual, pero no salta)
 *
 * ESTABILIDAD: la dirección del haz no salta al objetivo, se acerca con un amortiguado exponencial
 *   dir ← lerp(dir, deseada, 1 − e^(−Δt/τ))
 * Es independiente de los FPS (a 30 o 144 fps converge igual) y filtra cualquier cambio brusco: el
 * cambio de objetivo se convierte en un paneo de unos 3τ segundos. La actitud del dron se suaviza
 * igual con slerp.
 *
 * Luz: el cono (BeamMaterial, Fase 10) es la luz dispersada en la lluvia; un SpotLight sin sombras
 * con el mismo eje ilumina de verdad lo que toca (la mancha que se mueve sobre el Jaeger y la calle).
 */
export default class Drone {
    /**
     * @param {object} def     { target: 'jaeger' | 'kaiju' | 'swap', phase }
     * @param {object} params  look.searchlights (orbit, wander, smoothing, beam, spot)
     * @param {number} index   para repartir radio, altitud y periodo entre los drones
     * @param {number} count
     */
    constructor(def, params, index, count) {
        this.def = def
        this.params = params
        const k = count > 1 ? index / (count - 1) : 0.5
        const lerp = ([a, b], t) => a + (b - a) * t
        const o = params.orbit
        this.radius = lerp(o.radius, k)
        this.altitude = lerp(o.altitude, (k + 0.5) % 1) // altitudes desordenadas respecto al radio
        this.period = lerp(o.period, 1 - k)
        this.spin = index % 2 ? -1 : 1 // sentidos alternos: no se persiguen en fila

        this.group = new THREE.Group()
        this.group.name = `Dron ${index + 1}`
        const model = DroneModel.create()
        this.body = model.group
        this.rotors = model.rotors
        this.strobe = model.strobe
        this.group.add(this.body)

        // Haz: cono abierto con el vértice (la lente) en el origen y el eje en +Y
        const b = params.beam
        const radius = Math.tan(b.spread * DEG) * b.length
        const geometry = new THREE.ConeGeometry(radius, b.length, 32, 1, true).rotateX(Math.PI).translate(0, b.length / 2, 0)
        this.beam = new THREE.Mesh(geometry, new BeamMaterial({ color: b.color, intensity: b.intensity, length: b.length }))
        this.beam.name = 'Haz del dron'
        this.beam.frustumCulled = false
        this.beam.renderOrder = 5
        this.group.add(this.beam)

        // Luz real con el mismo eje (sin sombras: el coste es solo la iluminación)
        const s = params.spot
        this.spot = new THREE.SpotLight(s.color, s.intensity, s.distance, s.angle * DEG, s.penumbra, 2)
        this.spot.name = 'Foco del dron'
        this.group.add(this.spot, this.spot.target)

        this.direction = null // eje actual del haz (se inicializa en el primer update)
        this.attitude = new THREE.Quaternion()
        this.#lens = new THREE.Vector3()
    }

    #lens
    #aim = new THREE.Vector3()
    #desired = new THREE.Vector3()
    #euler = new THREE.Euler(0, 0, 0, 'YXZ')
    #q = new THREE.Quaternion()

    /** Entidad a la que mira ahora: fija, o alternando cada `swapPeriod` s. */
    #targetOf(targets, elapsed) {
        const names = Object.keys(targets)
        if (this.def.target !== 'swap') return targets[this.def.target] ?? targets[names[0]]
        const turn = Math.floor((elapsed + this.def.phase * 10) / (this.params.swapPeriod ?? 40))
        return targets[names[turn % names.length]]
    }

    /**
     * @param {number} delta, elapsed  segundos
     * @param {THREE.Vector3} center   centro de la órbita
     * @param {object} targets         { nombre: { position: Vector3, height } }
     */
    update(delta, elapsed, center, targets) {
        const phase = this.def.phase
        // 1 · Órbita
        const angle = phase + (this.spin * TAU * elapsed) / this.period
        const bob = 2 * Math.sin((TAU * elapsed) / 11 + phase)
        this.body.position.set(center.x + this.radius * Math.cos(angle), this.altitude + bob, center.z + this.radius * Math.sin(angle))

        // 2 · Actitud: rumbo tangente, morro abajo 4°, inclinado 8° hacia el centro de la curva
        const vx = -Math.sin(angle) * this.spin
        const vz = Math.cos(angle) * this.spin
        const yaw = Math.atan2(vx, vz)
        // dot(hacia el centro, +X local). Con el frente en +Z, +X local es la IZQUIERDA del dron;
        // un giro positivo en Z baja el ala derecha: se inclina hacia el centro con −signo(dot)
        const left = Math.cos(yaw) * -Math.cos(angle) + -Math.sin(yaw) * -Math.sin(angle)
        this.#euler.set(4 * DEG, yaw, -Math.sign(left) * 8 * DEG)
        this.#q.setFromEuler(this.#euler)
        const smooth = 1 - Math.exp(-delta / this.params.smoothing)
        if (!this.direction) this.attitude.copy(this.#q)
        this.attitude.slerp(this.#q, smooth)
        this.body.quaternion.copy(this.attitude)
        this.body.updateMatrixWorld()

        // 3 · Mira: punto de la entidad + deriva lenta
        const target = this.#targetOf(targets, elapsed)
        if (!target) return
        const w = this.params.wander
        const t = (TAU * elapsed) / w.period
        this.#aim
            .copy(target.position)
            .add(this.#desired.set(w.amplitude * Math.sin(t + phase), target.height * 0.6 + 0.5 * w.amplitude * Math.sin(t * 0.73 + 2 * phase), w.amplitude * Math.cos(t * 1.19 + phase)))
        // La lente cuelga bajo el cuerpo: posición de mundo del punto (0, −0.68, 0) del dron
        this.#lens.set(0, -0.68, 0).applyMatrix4(this.body.matrixWorld)
        this.#desired.subVectors(this.#aim, this.#lens).normalize()

        // 4 · Amortiguado exponencial del eje: estable, sin saltos
        if (!this.direction) this.direction = this.#desired.clone()
        else this.direction.lerp(this.#desired, smooth).normalize()

        // 5 · Haz y foco con ese eje
        this.beam.position.copy(this.#lens)
        this.beam.quaternion.setFromUnitVectors(UP, this.direction)
        const u = this.beam.material.uniforms
        u.uSource.value.copy(this.#lens)
        u.uDirection.value.copy(this.direction)
        this.spot.position.copy(this.#lens)
        this.spot.target.position.copy(this.#lens).addScaledVector(this.direction, 200)

        // 6 · Hélices y luz blanca intermitente (un destello corto por segundo)
        for (const rotor of this.rotors) rotor.rotation.y += delta * 40
        this.strobe.visible = (elapsed + phase) % 1 < 0.08
    }

    setIntensity(beam, spot) {
        this.beam.material.uniforms.uIntensity.value = beam
        this.spot.intensity = spot
    }

    dispose() {
        this.beam.geometry.dispose()
        this.beam.material.dispose()
        this.spot.dispose()
        this.group.removeFromParent()
    }
}
