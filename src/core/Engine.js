import * as THREE from 'three'
import Debug from '../utils/Debug.js'
import ReferenceOverlay from '../utils/ReferenceOverlay.js'
import Sizes from './Sizes.js'
import Time from './Time.js'
import Resources from './Resources.js'
import CameraManager from './CameraManager.js'
import Renderer from './Renderer.js'
import World from '../world/World.js'
import sources from '../config/sources.js'

let instance = null

/**
 * Engine — orquestador central (patrón Singleton).
 *
 * La primera vez `new Engine(canvas)` crea todo. Las siguientes,
 * `new Engine()` devuelve la MISMA instancia: así cualquier clase
 * accede a scene, time, resources… sin pasar parámetros por cinco niveles.
 *
 * Orden de creación (importa: cada pieza usa las anteriores):
 *   Debug → Sizes → Time → Scene → Resources → Camera → Renderer → World
 *
 * Bucle: Renderer.setAnimationLoop → Time.tick → 'tick' → Engine.update
 */
export default class Engine {
    constructor(canvas) {
        if (instance) return instance
        instance = this

        if (!canvas) throw new Error('Engine: la primera llamada necesita un <canvas>')

        // Acceso desde la consola del navegador: engine.scene, engine.camera…
        window.engine = this

        this.canvas = canvas
        this.debug = new Debug()
        this.sizes = new Sizes()
        this.time = new Time()
        this.scene = new THREE.Scene()
        this.resources = new Resources(sources)
        this.camera = new CameraManager()
        this.renderer = new Renderer()
        this.world = new World()
        this.reference = new ReferenceOverlay()

        this.sizes.addEventListener('resize', () => this.resize())
        this.time.addEventListener('tick', () => this.update())
        this.renderer.setAnimationLoop((timestamp) => this.time.tick(timestamp))

        // ?bench → mide el render al cargar y deja el resultado en <html data-bench="…">
        // (para leerlo desde herramientas automáticas, p. ej. Chrome headless con --dump-dom)
        if (new URLSearchParams(window.location.search).has('bench')) {
            this.resources.addEventListener('ready', () => {
                setTimeout(() => {
                    document.documentElement.dataset.bench = JSON.stringify(this.renderer.benchmark())
                }, 500)
            })
        }
    }

    resize() {
        this.camera.resize()
        this.renderer.resize()
    }

    update() {
        this.debug.begin()
        this.camera.update(this.time.delta)
        this.world.update(this.time.delta, this.time.elapsed)
        this.renderer.update()
        this.debug.end()
    }

    /** Libera todo (útil con recarga en caliente o al salir de la escena). */
    destroy() {
        this.renderer.dispose() // detiene el bucle primero
        this.world.dispose()
        this.reference.dispose()
        this.camera.dispose()
        this.resources.dispose()
        this.time.dispose()
        this.sizes.dispose()
        this.debug.dispose()
        instance = null
        delete window.engine
    }
}
