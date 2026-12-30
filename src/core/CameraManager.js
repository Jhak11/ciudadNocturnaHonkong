import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import Engine from './Engine.js'
import FlyNavigation from './FlyNavigation.js'
import WalkNavigation from './WalkNavigation.js'
import ChaseNavigation from './ChaseNavigation.js'
import CameraTravel from './CameraTravel.js'
import config from '../config/config.js'

/**
 * CameraManager — cámara en perspectiva + modos de navegación.
 *
 *   'orbita'  → OrbitControls: girar alrededor de un punto (encuadres y presets)
 *   'vuelo'   → FlyNavigation: recorrer toda la escena a velocidad constante (WASD + ratón)
 *   'caminar' → WalkNavigation: a pie, a la altura de los ojos y con colisiones
 *   'piloto'  → ChaseNavigation: detrás del personaje que maneja la persona
 *   'dron'    → la cámara sigue a un dron y mira hacia donde apunta su foco
 * `?nav=vuelo` o `?nav=caminar` elige el modo inicial. Las teclas están en interaction/Shortcuts.
 *
 * Los viajes entre encuadres (travelTo) y la sacudida (addTrauma) valen para todos los modos.
 *
 * PerspectiveCamera(fov, aspect, near, far) define un "frustum"
 * (pirámide truncada): solo lo que está dentro se dibuja.
 *   fov    → apertura vertical; menor fov = efecto teleobjetivo
 *   aspect → ancho / alto del canvas; si no coincide, la imagen se deforma
 *   near/far → planos de recorte; su relación define la precisión de profundidad
 *
 * Eventos: 'mode' ({ mode }), 'view' ({ name }; null al salir del encuadre), 'speed', 'lock'
 */
const WALK_FOV = 70
const WALK_NEAR = 0.2 // con 0.5 se vería el interior de las paredes al arrimarse

export default class CameraManager extends THREE.EventDispatcher {
    constructor() {
        super()
        this.engine = new Engine()
        this.sizes = this.engine.sizes
        this.scene = this.engine.scene
        this.canvas = this.engine.canvas
        this.debug = this.engine.debug

        this.#setInstance()
        this.#setControls()
        this.#setNavigation()
        // ?preset=aerea en la URL permite abrir directamente otro encuadre
        this.initialPreset = new URLSearchParams(window.location.search).get('preset') ?? config.camera.defaultPreset
        this.applyPreset(this.initialPreset)
        this.#setDebug()
        const nav = new URLSearchParams(window.location.search).get('nav')
        if (nav === 'vuelo') this.setMode('vuelo')
        this.pendingWalk = nav === 'caminar' // espera a que exista la ciudad (setWalkMap)
    }

    #setNavigation() {
        this.mode = 'orbita'
        this.fly = new FlyNavigation(this.instance, this.canvas)
        this.walk = new WalkNavigation(this.instance, this.canvas, this.fly.controls, this.scene)
        this.pilot = new ChaseNavigation(this.instance, this.canvas, this.fly.controls)
        this.travel = new CameraTravel(this.instance)
        this.fly.addEventListener('speed', ({ speed }) => this.dispatchEvent({ type: 'speed', speed }))
        for (const type of ['lock', 'unlock']) this.fly.controls.addEventListener(type, () => this.dispatchEvent({ type: 'lock', locked: type === 'lock' }))
        // Tocar la escena durante un viaje lo interrumpe: manda la persona
        this.onInterrupt = () => this.travel.active && this.#endTravel()
        this.canvas.addEventListener('pointerdown', this.onInterrupt)
        this.canvas.addEventListener('wheel', this.onInterrupt, { passive: true })
        // Al empezar a mover la órbita ya no se está en el encuadre guardado
        this.controls.addEventListener('start', () => this.#setView(null))

        this.trauma = 0
        this.shakeTime = 0
        this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    }

    /** @param {WalkMap} map  se vuelve a llamar cuando la ciudad se reconstruye */
    setWalkMap(map) {
        this.walk.map = map
        if (this.pendingWalk) this.setMode('caminar')
        this.pendingWalk = false
    }

    #setView(name) {
        if (name === this.view) return
        this.view = name
        this.dispatchEvent({ type: 'view', name })
    }

    /** @returns {boolean} false si no se pudo cambiar (sin suelo donde caminar) */
    setMode(mode) {
        if (mode === this.mode) return true
        if (this.travel.active) this.travel.cancel()
        const previous = this.mode
        this.#leave(previous)
        this.mode = mode

        if (mode === 'vuelo') this.fly.enable()
        if (mode === 'caminar') {
            if (!this.walk.enable()) {
                this.mode = 'orbita'
                this.#enterOrbit()
                return false
            }
            this.orbitFov = this.instance.fov
            this.#setLens(WALK_FOV, WALK_NEAR)
        }
        if (mode === 'piloto' && !this.pilot.enable()) {
            this.mode = 'orbita'
            this.#enterOrbit()
            return false
        }
        if (mode === 'orbita') this.#enterOrbit()
        if (mode !== 'orbita') this.#setView(null)
        this.modeController?.updateDisplay()
        this.dispatchEvent({ type: 'mode', mode, previous })
        return true
    }

    #leave(mode) {
        this.controls.enabled = false
        if (mode === 'vuelo') this.fly.disable()
        if (mode === 'caminar') {
            this.walk.disable()
            this.#setLens(this.orbitFov ?? config.camera.fov, config.camera.near)
        }
        if (mode === 'piloto') this.pilot.disable()
        if (mode === 'dron') this.drone = null
    }

    /**
     * Al volver a órbita, el nuevo punto objetivo se pone delante de la cámara: así la vista no
     * salta al target antiguo.
     */
    #enterOrbit(distance = 100) {
        const forward = this.instance.getWorldDirection(new THREE.Vector3())
        this.controls.target.copy(this.instance.position).addScaledVector(forward, distance)
        this.controls.enabled = true
        this.controls.update()
    }

    #setLens(fov, near = this.instance.near) {
        this.instance.fov = fov
        this.instance.near = near
        this.instance.updateProjectionMatrix()
        this.fovController?.updateDisplay()
    }

    // ── Viajes ────────────────────────────────────────────────────────

    /** Viaja a un preset de config.camera.presets. */
    travelTo(name) {
        const preset = config.camera.presets[name]
        if (!preset) return Promise.resolve(false)
        return this.travelToFrame(new THREE.Vector3(...preset.position), new THREE.Vector3(...preset.target), preset.fov, name)
    }

    /** Viaja a un encuadre cualquiera; al llegar queda en órbita alrededor de `target`. */
    async travelToFrame(position, target, fov = this.instance.fov, view = null) {
        if (this.mode !== 'orbita') this.setMode('orbita')
        this.travel.cancel()
        this.controls.enabled = false
        this.#setView(view)
        const arrived = await this.travel.start({ position, target, fov })
        if (!arrived) return false
        this.controls.target.copy(target)
        this.controls.enabled = true
        this.controls.update()
        this.fovController?.updateDisplay()
        return true
    }

    #endTravel() {
        this.travel.cancel()
        this.#setView(null)
        this.#enterOrbit()
    }

    /** Acerca la cámara a un punto conservando la dirección de la mirada (doble clic). */
    focus(point, size = 0) {
        const offset = this.instance.position.clone().sub(point)
        const distance = size ? size * 1.7 : THREE.MathUtils.clamp(offset.length() * 0.4, 14, 220)
        offset.setLength(Math.min(distance, Math.max(offset.length(), 14)))
        const position = point.clone().add(offset)
        position.y = Math.max(position.y, 2.5)
        return this.travelToFrame(position, point)
    }

    // ── Seguir a un dron ──────────────────────────────────────────────

    /** @param {Drone} drone */
    follow(drone) {
        if (this.mode !== 'dron') this.setMode('dron')
        this.drone = drone
        this.chase = null
    }

    #desired = new THREE.Vector3()
    #aim = new THREE.Vector3()

    /** Detrás del dron en la línea de su foco (él queda algo por debajo del centro), mirando por donde apunta su foco, con el mismo amortiguado que él. */
    #updateDrone(delta) {
        const drone = this.drone
        if (!drone?.direction || !drone.group.parent) return this.setMode('orbita') // el look lo ha recreado
        const body = drone.body.position
        this.#desired.copy(body).addScaledVector(drone.direction, -9)
        this.#desired.y += 3
        this.#aim.copy(body).addScaledVector(drone.direction, 45)
        const k = this.chase ? 1 - Math.exp(-delta / 0.5) : 1
        this.chase ??= { position: new THREE.Vector3(), aim: new THREE.Vector3() }
        this.chase.position.lerp(this.#desired, k)
        this.chase.aim.lerp(this.#aim, k)
        this.instance.position.copy(this.chase.position)
        this.instance.lookAt(this.chase.aim)
    }

    // ── Sacudida ──────────────────────────────────────────────────────

    /**
     * Golpe que hace temblar la cámara. Se acumula "trauma" (0–1) y la sacudida usa su CUADRADO:
     * los golpes leves casi no se notan y los fuertes mucho.
     */
    addTrauma(amount) {
        if (!this.reducedMotion) this.trauma = Math.min(1, this.trauma + amount)
    }

    #applyShake(delta) {
        this.clearShake()
        this.trauma = Math.max(0, this.trauma - delta * 0.9)
        if (this.trauma <= 0) return
        this.shakeTime += delta
        const [t, k] = [this.shakeTime, this.trauma ** 2]
        const wave = (a, b) => 0.6 * Math.sin(t * a) + 0.4 * Math.sin(t * b + 1.7)
        this.steady = { position: this.instance.position.clone(), quaternion: this.instance.quaternion.clone() }
        this.instance.position.x += wave(31, 47) * 0.25 * k
        this.instance.position.y += wave(37, 53) * 0.35 * k
        this.instance.rotateZ(wave(23, 41) * 0.03 * k)
        this.instance.rotateX(wave(29, 43) * 0.022 * k)
    }

    /**
     * Quita la sacudida. Hay que llamarlo DESPUÉS de dibujar: el movimiento del ratón parte de la
     * orientación actual de la cámara, y sin esto cada golpe la dejaría un poco torcida.
     */
    clearShake() {
        if (!this.steady) return
        this.instance.position.copy(this.steady.position)
        this.instance.quaternion.copy(this.steady.quaternion)
        this.steady = null
    }

    #setInstance() {
        const { fov, near, far } = config.camera
        this.instance = new THREE.PerspectiveCamera(fov, this.sizes.aspect, near, far)
        this.scene.add(this.instance)
    }

    #setControls() {
        this.controls = new OrbitControls(this.instance, this.canvas)
        this.controls.enableDamping = true // inercia suave; exige controls.update() cada frame
        this.controls.dampingFactor = 0.08
        // Ángulo polar = ángulo entre "arriba" y la dirección target → cámara.
        // > 90° significa que la cámara está MÁS BAJA que su target (mira hacia arriba),
        // como en el encuadre hero. Limitarlo a 90° "corregiría" la cámara sin avisar.
        this.controls.maxPolarAngle = Math.PI * 0.62
        this.controls.minDistance = 1
        this.controls.maxDistance = config.camera.far * 0.5
    }

    /** Coloca la cámara en un preset definido en config.camera.presets. */
    applyPreset(name) {
        const preset = config.camera.presets[name]
        if (!preset) return console.warn(`CameraManager: preset "${name}" no existe`)
        this.instance.position.set(...preset.position)
        this.controls.target.set(...preset.target)
        this.instance.lookAt(this.controls.target) // también orienta la cámara en modo vuelo
        this.instance.fov = preset.fov ?? config.camera.fov
        this.instance.updateProjectionMatrix()
        this.controls.update()
        this.fovController?.updateDisplay()
        this.#setView(name)
    }

    #setDebug() {
        const folder = this.debug.folder('Cámara')
        if (!folder) return

        this.modeController = folder
            .add(this, 'mode', { 'Órbita': 'orbita', 'Vuelo libre (F)': 'vuelo', 'A pie (P)': 'caminar' })
            .name('Navegación')
            .onChange((mode) => {
                const from = this.lastMode ?? 'orbita' // la GUI ya ha escrito `mode`: se repone para que setMode compare
                this.mode = from
                this.setMode(mode)
            })
        folder.add(this.fly, 'speed', 2, 1500, 1).name('Velocidad de vuelo (m/s)').listen()

        const params = { preset: this.initialPreset }
        this.presetController = folder
            .add(params, 'preset', Object.keys(config.camera.presets))
            .name('Preset')
            .onChange((name) => this.applyPreset(name))
        this.fovController = folder
            .add(this.instance, 'fov', 10, 100, 1)
            .name('FOV')
            .onChange(() => this.instance.updateProjectionMatrix())
        folder.add({ log: () => this.logPosition() }, 'log').name('Imprimir posición')
    }

    /** Imprime en consola la posición actual, lista para pegar como preset. */
    logPosition() {
        const r = (v) => v.toArray().map((n) => +n.toFixed(1))
        const target = this.mode !== 'orbita'
            ? this.instance.position.clone().add(this.instance.getWorldDirection(new THREE.Vector3()).multiplyScalar(100))
            : this.controls.target
        console.log(`{ position: [${r(this.instance.position)}], target: [${r(target)}] }`)
    }

    resize() {
        this.instance.aspect = this.sizes.aspect
        // Cambiar fov, aspect, near o far no tiene efecto hasta recalcular la matriz de proyección.
        this.instance.updateProjectionMatrix()
    }

    update(delta) {
        this.lastMode = this.mode
        this.clearShake()
        if (!this.travel.update(delta)) {
            if (this.mode === 'vuelo') this.fly.update(delta)
            else if (this.mode === 'caminar') this.walk.update(delta)
            else if (this.mode === 'piloto') this.pilot.update(delta)
            else if (this.mode === 'dron') this.#updateDrone(delta)
            else this.controls.update()
        }
        this.#applyShake(delta)
    }

    dispose() {
        this.canvas.removeEventListener('pointerdown', this.onInterrupt)
        this.canvas.removeEventListener('wheel', this.onInterrupt)
        this.walk.dispose()
        this.pilot.dispose()
        this.fly.dispose()
        this.controls.dispose()
    }
}
