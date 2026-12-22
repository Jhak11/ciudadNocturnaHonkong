import * as THREE from 'three'
import Engine from './Engine.js'
import config from '../config/config.js'
import PostProcessing from '../postprocessing/PostProcessing.js'

/**
 * Renderer — configura el WebGLRenderer y dibuja la escena.
 *
 * Aquí se concentran las decisiones globales de imagen:
 *   - espacio de color de salida (sRGB)
 *   - tone mapping y exposición (Fase 4)
 *   - sombras (Fase 4)
 *   - pixel ratio
 *   - post-procesado (Fase 8): si está activo, la imagen pasa por PostProcessing
 *
 * Flujo de color (linear workflow):
 *   colores hex (sRGB) → THREE.Color los pasa a LINEAL → los shaders suman luz en lineal (HDR, puede pasar de 1)
 *   → tone mapping comprime el rango a [0, 1] → se codifica a sRGB para el monitor.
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
        this.postProcessing = new PostProcessing(this.instance, this.scene, this.camera.instance, this.sizes)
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
        // PCF: filtra varias muestras del shadow map → bordes de sombra suaves.
        // (En r188 PCFSoftShadowMap se eliminó: PCFShadowMap ya hace el filtrado suave.)
        this.instance.shadowMap.type = THREE.PCFShadowMap
        this.resize()
    }

    /**
     * Aplica la parte del look que es del renderer.
     *   toneMapping 'ACESFilmic': curva de cine; satura poco los brillos y conserva el detalle en sombras
     *   exposure: multiplica la luz ANTES del tone mapping (como el diafragma de una cámara)
     * Cambiar el tone mapping o activar las sombras cambia el código de los shaders:
     * Three.js recompila los programas que lo necesiten.
     */
    setLook({ toneMapping, exposure, shadows, bloom = null }) {
        this.postProcessing.setLook(bloom)
        this.instance.toneMapping = THREE[`${toneMapping}ToneMapping`]
        this.instance.toneMappingExposure = exposure
        this.instance.shadowMap.enabled = shadows
        this.exposureController?.updateDisplay()
    }

    /** Arranca el bucle de render. El navegador llama `callback(timestamp)` en cada refresco. */
    setAnimationLoop(callback) {
        this.instance.setAnimationLoop(callback)
    }

    resize() {
        this.instance.setSize(this.sizes.width, this.sizes.height)
        this.instance.setPixelRatio(this.sizes.pixelRatio)
        this.postProcessing?.resize()
    }

    /** Un frame: con post-procesado (composer) o directo al canvas. */
    render() {
        if (this.postProcessing.enabled) this.postProcessing.render()
        else this.instance.render(this.scene, this.camera.instance)
        this.curtain?.render() // comparador greybox ↔ noche (lo asigna World)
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
        this.exposureController = folder.add(this.instance, 'toneMappingExposure', 0, 4, 0.01).name('Exposición')
        folder.add({ run: () => this.benchmark() }, 'run').name('Medir 200 frames')
        folder.add(this.benchmarkResult, 'cpu').name('CPU ms/frame').disable().listen()
        folder.add(this.benchmarkResult, 'total').name('Total ms/frame').disable().listen()
        this.postProcessing.setDebug(this.debug.folder('Post-procesado (Fase 8)'))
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
        this.render() // calentamiento: compila shaders y sube búferes
        gl.finish()

        // Con post-procesado, info.render se reinicia en cada pass: se cuenta el frame completo
        this.instance.info.autoReset = false
        this.instance.info.reset()
        this.render()
        const { calls: drawCalls, triangles } = this.instance.info.render
        this.instance.info.autoReset = true

        const start = performance.now()
        for (let i = 0; i < frames; i++) this.render()
        const cpuEnd = performance.now()
        gl.finish()
        const end = performance.now()

        const result = {
            cpu: (cpuEnd - start) / frames,
            total: (end - start) / frames,
            drawCalls,
            triangles
        }
        this.benchmarkResult.cpu = result.cpu.toFixed(2)
        this.benchmarkResult.total = result.total.toFixed(2)
        console.table(result)
        return result
    }

    update() {
        this.instance.info.autoReset = false
        this.instance.info.reset()
        this.render()
        this.stats.drawCalls = this.instance.info.render.calls
        this.stats.triangles = this.instance.info.render.triangles
    }

    dispose() {
        this.instance.setAnimationLoop(null)
        this.postProcessing.dispose()
        this.instance.dispose()
    }
}
