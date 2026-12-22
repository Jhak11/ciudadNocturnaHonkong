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
        this.benchmarkResult = { cpu: '—', total: '—' }
        const folder = this.debug.folder('Render')
        if (!folder) return
        folder.add(this.stats, 'drawCalls').name('Draw calls').disable().listen()
        folder.add(this.stats, 'triangles').name('Triángulos').disable().listen()
        folder.add({ run: () => this.benchmark() }, 'run').name('Medir 200 frames')
        folder.add(this.benchmarkResult, 'cpu').name('CPU ms/frame').disable().listen()
        folder.add(this.benchmarkResult, 'total').name('Total ms/frame').disable().listen()
    }

    /**
     * Benchmark (Fase 3): renderiza `frames` veces seguidas, fuera del bucle normal,
     * para medir sin el límite de los 60 Hz del monitor.
     *
     *   cpu   → tiempo de las llamadas a render(): recorrer la escena, culling, y emitir
     *           cada draw call con su cambio de estado. Crece con el número de draw calls.
     *   total → además espera a que la GPU termine (gl.finish()). Si total ≫ cpu, el cuello
     *           de botella es la GPU (píxeles, triángulos); si se parecen, es la CPU.
     *
     * WebGL es asíncrono: render() solo encola comandos. Sin gl.finish() no sabríamos
     * cuándo ha terminado la GPU.
     */
    benchmark(frames = 200) {
        const gl = this.instance.getContext()
        const camera = this.camera.instance
        this.instance.render(this.scene, camera) // calentamiento: compila shaders y sube búferes
        gl.finish()

        const start = performance.now()
        for (let i = 0; i < frames; i++) this.instance.render(this.scene, camera)
        const cpuEnd = performance.now()
        gl.finish()
        const end = performance.now()

        const result = {
            cpu: (cpuEnd - start) / frames,
            total: (end - start) / frames,
            drawCalls: this.instance.info.render.calls,
            triangles: this.instance.info.render.triangles
        }
        this.benchmarkResult.cpu = result.cpu.toFixed(2)
        this.benchmarkResult.total = result.total.toFixed(2)
        console.table(result)
        return result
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
