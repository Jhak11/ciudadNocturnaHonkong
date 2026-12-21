import * as THREE from 'three'
import Engine from './Engine.js'
import config from '../config/config.js'

/**
 * Renderer — configura el WebGLRenderer y dibuja la escena.
 *
 * Aquí se concentran las decisiones globales de imagen:
 *   - espacio de color de salida (sRGB)
 *   - tone mapping (Fase 4)
 *   - sombras (Fase 4)
 *   - pixel ratio
 */
export default class Renderer {
    constructor() {
        this.engine = new Engine()
        this.canvas = this.engine.canvas
        this.sizes = this.engine.sizes
        this.scene = this.engine.scene
        this.camera = this.engine.camera
        this.debug = this.engine.debug

        this.#setInstance()
        this.#setDebug()
    }

    #setInstance() {
        this.instance = new THREE.WebGLRenderer({
            canvas: this.canvas,
            antialias: config.renderer.antialias,
            powerPreference: 'high-performance'
        })
        // Los shaders trabajan en espacio lineal; al final se convierte a sRGB para el monitor.
        this.instance.outputColorSpace = THREE.SRGBColorSpace
        this.instance.setClearColor(config.renderer.clearColor)
        this.resize()
    }

    /** Arranca el bucle de render. El navegador llama `callback(timestamp)` en cada refresco. */
    setAnimationLoop(callback) {
        this.instance.setAnimationLoop(callback)
    }

    resize() {
        this.instance.setSize(this.sizes.width, this.sizes.height)
        this.instance.setPixelRatio(this.sizes.pixelRatio)
    }

    /**
     * Estadísticas de la GPU del último frame:
     *   drawCalls → cuántas veces la CPU pidió "dibuja esto" (cada mesh visible ≈ 1)
     *   triangles → triángulos enviados a la GPU
     */
    #setDebug() {
        this.stats = { drawCalls: 0, triangles: 0 }
        const folder = this.debug.folder('Render')
        if (!folder) return
        folder.add(this.stats, 'drawCalls').name('Draw calls').disable().listen()
        folder.add(this.stats, 'triangles').name('Triángulos').disable().listen()
    }

    update() {
        this.instance.render(this.scene, this.camera.instance)
        this.stats.drawCalls = this.instance.info.render.calls
        this.stats.triangles = this.instance.info.render.triangles
    }

    dispose() {
        this.instance.setAnimationLoop(null)
        this.instance.dispose()
    }
}
