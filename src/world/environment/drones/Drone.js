import * as THREE from 'three'
import DroneModel from './DroneModel.js'
import BeamMaterial from '../../../materials/BeamMaterial.js'
import Layers from '../../Layers.js'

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
 * Luz: el cono (BeamMaterial, Fase 10) es la luz dispersada en la lluvia; un SpotLight con el mismo
 * eje ilumina de verdad lo que toca (la mancha que se mueve sobre el Jaeger y la calle).
 *
 * OCLUSIÓN (que la luz no atraviese los cuerpos):
 *   - haz:  un raycast desde la lente contra las entidades (y el plano del suelo) da la distancia al
 *           primer impacto; el cono, de largo 1, se escala UNIFORMEMENTE a esa distancia (la escala
 *           uniforme conserva la apertura). El shader mide el degradado en metros desde la fuente.
 *   - foco: proyecta sombra, pero su cámara de sombra solo ve la capa Layers.entityShadow: el shadow
 *           map dibuja solo al Jaeger y al Kaiju (barato) y la calle de detrás queda en sombra.
 *   - edificios (Obstacles): el haz se corta con un cálculo rayo–caja analítico; la sombra la hace un
 *           mesh simplificado de cajas en la misma capa (Searchlights).
 *
 * EVASIÓN: el dron no baja de (techo más alto bajo él y en los próximos 6 s de su órbita) +
 * clearance. La altitud se amortigua igual que la mira: sube con suavidad antes de llegar a la torre.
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
        // De largo 1: se escala cada frame a la distancia del primer impacto
        const b = params.beam
        const geometry = new THREE.ConeGeometry(Math.tan(b.spread * DEG), 1, 32, 1, true).rotateX(Math.PI).translate(0, 0.5, 0)
        this.beam = new THREE.Mesh(geometry, new BeamMaterial({ color: b.color, intensity: b.intensity, length: b.length }))
        this.beam.name = 'Haz del dron'
        this.beam.frustumCulled = false
        this.beam.renderOrder = 5
        this.group.add(this.beam)

        // Luz real con el mismo eje (sin sombras: el coste es solo la iluminación)
        const s = params.spot
        this.spot = new THREE.SpotLight(s.color, s.intensity, s.distance, s.angle * DEG, s.penumbra, 2)
        this.spot.name = 'Foco del dron'
        this.spot.castShadow = true
        this.spot.shadow.mapSize.set(1024, 1024) // el cono es estrecho: 1024 texels cubren ~20 m
        this.spot.shadow.camera.near = 1 // las azoteas que sobrevuela pueden estar a ~10 m de la lente
        this.spot.shadow.camera.far = s.distance
        this.spot.shadow.camera.layers.set(Layers.entityShadow) // solo las entidades proyectan
        this.spot.shadow.bias = -0.0004 // como la luz clave (Lighting.js)
        this.spot.shadow.normalBias = 0.4
        this.group.add(this.spot, this.spot.target)

        this.occluders = [] // lo que corta el haz (Searchlights.setOccluders)
        this.raycaster = new THREE.Raycaster()
        this.raycaster.layers.set(Layers.entityShadow)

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
        // 1 · Órbita, con altitud que evita los edificios
        const angle = phase + (this.spin * TAU * elapsed) / this.period
        const bob = 2 * Math.sin((TAU * elapsed) / 11 + phase)
        const x = center.x + this.radius * Math.cos(angle)
        const z = center.z + this.radius * Math.sin(angle)
        const wanted = this.#safeAltitude(center, elapsed)
        if (this.flightAltitude === undefined) this.flightAltitude = wanted
        // Sube con el doble de reacción que baja: llega a tiempo sobre la torre y desciende sin prisa
        const tau = this.params.smoothing * (wanted > this.flightAltitude ? 0.5 : 1)
        this.flightAltitude += (wanted - this.flightAltitude) * (1 - Math.exp(-delta / tau))
        this.body.position.set(x, this.flightAltitude + bob, z)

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

        // 5 · Haz y foco con ese eje. Largo: hasta el primer impacto (+2 m, el cono se mete un poco)
        const length = Math.min(this.#hitDistance() + 2, this.params.beam.length)
        this.beam.position.copy(this.#lens)
        this.beam.quaternion.setFromUnitVectors(UP, this.direction)
        this.beam.scale.setScalar(length)
        const u = this.beam.material.uniforms
        u.uSource.value.copy(this.#lens)
        u.uDirection.value.copy(this.direction)
        this.spot.position.copy(this.#lens)
        this.spot.target.position.copy(this.#lens).addScaledVector(this.direction, 200)

        // 6 · Hélices y luz blanca intermitente (un destello corto por segundo)
        for (const rotor of this.rotors) rotor.rotation.y += delta * 40
        this.strobe.visible = (elapsed + phase) % 1 < 0.08
    }

    /** Altitud mínima segura: techo más alto bajo el dron ahora y dentro de 2, 4 y 6 s, + clearance. */
    #safeAltitude(center, elapsed) {
        if (!this.obstacles) return this.altitude
        const radius = 9 // envergadura (3 m) + 6 m de margen
        let roof = 0
        for (const ahead of [0, 2, 4, 6]) {
            const a = this.def.phase + (this.spin * TAU * (elapsed + ahead)) / this.period
            roof = Math.max(roof, this.obstacles.heightAround(center.x + this.radius * Math.cos(a), center.z + this.radius * Math.sin(a), radius))
        }
        return Math.max(this.altitude, roof + (this.params.clearance ?? 12))
    }

    /** Distancia de la lente al primer obstáculo en la dirección del haz: entidades visibles o suelo. */
    #hitDistance() {
        let nearest = this.direction.y < -1e-3 ? this.#lens.y / -this.direction.y : Infinity // plano y = 0
        if (this.obstacles) nearest = this.obstacles.rayHit(this.#lens, this.direction, nearest) // edificios
        this.raycaster.set(this.#lens, this.direction)
        this.raycaster.far = Math.min(nearest, this.params.beam.length)
        const visible = (o) => {
            for (let p = o; p; p = p.parent) if (!p.visible) return false
            return true
        }
        const hit = this.raycaster.intersectObjects(this.occluders, true).find((h) => visible(h.object))
        if (hit) nearest = Math.min(nearest, hit.distance)
        return nearest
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
