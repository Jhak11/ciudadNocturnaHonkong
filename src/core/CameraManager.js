import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import Engine from './Engine.js'
import config from '../config/config.js'

/**
 * CameraManager — cámara en perspectiva + controles orbitales.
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
        // ?preset=aerea en la URL permite abrir directamente otro encuadre
        this.initialPreset = new URLSearchParams(window.location.search).get('preset') ?? config.camera.defaultPreset
        this.applyPreset(this.initialPreset)
        this.#setDebug()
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
        this.instance.fov = preset.fov ?? config.camera.fov
        this.instance.updateProjectionMatrix()
        this.controls.update()
        this.fovController?.updateDisplay()
    }

    #setDebug() {
        const folder = this.debug.folder('Cámara')
        if (!folder) return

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
        console.log(`{ position: [${r(this.instance.position)}], target: [${r(this.controls.target)}] }`)
    }

    resize() {
        this.instance.aspect = this.sizes.aspect
        // Cambiar fov, aspect, near o far no tiene efecto hasta recalcular la matriz de proyección.
        this.instance.updateProjectionMatrix()
    }

    update() {
        this.controls.update()
    }

    dispose() {
        this.controls.dispose()
    }
}
