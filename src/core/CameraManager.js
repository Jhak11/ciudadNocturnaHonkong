import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import Engine from './Engine.js'
import FlyNavigation from './FlyNavigation.js'
import config from '../config/config.js'

/**
 * CameraManager — cámara en perspectiva + dos modos de navegación.
 *
 *   'orbita' → OrbitControls: girar alrededor de un punto (encuadres y presets)
 *   'vuelo'  → FlyNavigation: recorrer toda la escena a velocidad constante (WASD + ratón)
 * Se cambia con la tecla F, desde la GUI o con `?nav=vuelo`.
 *
 * PerspectiveCamera(fov, aspect, near, far) define un "frustum"
 * (pirámide truncada): solo lo que está dentro se dibuja.
 *   fov    → apertura vertical; menor fov = efecto teleobjetivo
 *   aspect → ancho / alto del canvas; si no coincide, la imagen se deforma
 *   near/far → planos de recorte; su relación define la precisión de profundidad
 */
export default class CameraManager {
    constructor() {
        this.engine = new Engine()
        this.sizes = this.engine.sizes
        this.scene = this.engine.scene
        this.canvas = this.engine.canvas
        this.debug = this.engine.debug

        this.#setInstance()
        this.#setControls()
        this.#setFly()
        // ?preset=aerea en la URL permite abrir directamente otro encuadre
        this.initialPreset = new URLSearchParams(window.location.search).get('preset') ?? config.camera.defaultPreset
        this.applyPreset(this.initialPreset)
        this.#setDebug()
        if (new URLSearchParams(window.location.search).get('nav') === 'vuelo') this.setMode('vuelo')
    }

    #setFly() {
        this.mode = 'orbita'
        this.fly = new FlyNavigation(this.instance, this.canvas)
        this.fly.addEventListener('speed', () => this.#updateHud())
        this.fly.controls.addEventListener('lock', () => this.#updateHud())
        this.fly.controls.addEventListener('unlock', () => this.#updateHud())

        this.onKeyDown = (event) => {
            const tag = event.target?.tagName
            if (event.code !== 'KeyF' || tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return
            this.setMode(this.mode === 'vuelo' ? 'orbita' : 'vuelo')
        }
        window.addEventListener('keydown', this.onKeyDown)

        // Ayuda en pantalla del modo vuelo
        this.hud = document.createElement('div')
        Object.assign(this.hud.style, {
            position: 'fixed', left: '12px', bottom: '12px', padding: '8px 12px', display: 'none',
            font: '12px/1.5 system-ui, sans-serif', color: '#e8e8f0', background: 'rgba(10, 12, 20, 0.7)',
            borderRadius: '6px', pointerEvents: 'none', whiteSpace: 'pre'
        })
        document.body.appendChild(this.hud)
    }

    #updateHud() {
        this.hud.style.display = this.mode === 'vuelo' ? 'block' : 'none'
        const locked = this.fly.controls.isLocked
        this.hud.textContent =
            `Vuelo libre · ${Math.round(this.fly.speed)} m/s   (F: volver a órbita)\n` +
            (locked
                ? 'Ratón: mirar · WASD: moverse · E/Espacio: subir · Q/C: bajar · Shift: ×4 · Rueda: velocidad · Esc: soltar ratón'
                : 'Haz clic en la escena para capturar el ratón')
        this.modeController?.updateDisplay()
    }

    /**
     * Cambia de modo. Al volver a órbita, el nuevo punto objetivo se pone 100 m delante de
     * la cámara: así la vista no salta al target antiguo.
     */
    setMode(mode) {
        if (mode === this.mode) return
        this.mode = mode
        if (mode === 'vuelo') {
            this.controls.enabled = false
            this.fly.enable()
        } else {
            this.fly.disable()
            const forward = this.instance.getWorldDirection(new THREE.Vector3())
            this.controls.target.copy(this.instance.position).addScaledVector(forward, 100)
            this.controls.enabled = true
            this.controls.update()
        }
        this.#updateHud()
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
    }

    #setDebug() {
        const folder = this.debug.folder('Cámara')
        if (!folder) return

        this.modeController = folder
            .add(this, 'mode', { 'Órbita': 'orbita', 'Vuelo libre (F)': 'vuelo' })
            .name('Navegación')
            .onChange((mode) => {
                this.mode = mode === 'vuelo' ? 'orbita' : 'vuelo' // setMode compara con el modo actual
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
        const target = this.mode === 'vuelo'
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
        if (this.mode === 'vuelo') this.fly.update(delta)
        else this.controls.update()
    }

    dispose() {
        window.removeEventListener('keydown', this.onKeyDown)
        this.hud.remove()
        this.fly.dispose()
        this.controls.dispose()
    }
}
