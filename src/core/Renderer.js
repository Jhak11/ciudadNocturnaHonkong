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

        this.#setInstance()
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

    update() {
        this.instance.render(this.scene, this.camera.instance)
    }

    dispose() {
        this.instance.setAnimationLoop(null)
        this.instance.dispose()
    }
}
