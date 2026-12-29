import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'

/**
 * PostProcessing — cadena de passes sobre la imagen ya renderizada (Fase 8).
 *
 *   RenderPass       la escena → textura HDR (HalfFloat: guarda valores > 1, en espacio lineal)
 *   UnrealBloomPass  extrae lo que supera el umbral, lo desenfoca a varias escalas y lo suma
 *   OutputPass       tone mapping + exposición + conversión a sRGB (lo que antes hacía el renderer)
 *
 * Por qué el tone mapping va AL FINAL: el bloom necesita saber cuánta luz hay de verdad. Un letrero
 * de neón con valor 4 y una pared blanca con valor 1 son distintos en HDR; tras el tone mapping los
 * dos quedarían cerca de 1 y el umbral no los separaría. Por eso RenderPass escribe en una textura
 * lineal sin tone mapping (Three.js no lo aplica al renderizar a un render target) y OutputPass lo
 * aplica una sola vez, al final.
 *
 * Coste: la escena se dibuja igual que antes; el bloom añade ~10 pasadas de pantalla completa a
 * resoluciones decrecientes (½, ¼, … ⅛₂) → barato comparado con la escena, y no depende de la vista.
 */
export default class PostProcessing {
    constructor(renderer, scene, camera, sizes) {
        this.renderer = renderer
        this.sizes = sizes
        this.enabled = true

        // Render target propio: HalfFloat (HDR) y 4 muestras de MSAA. El antialias del canvas no
        // se aplica cuando se renderiza a una textura, así que se pide aquí.
        const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 })
        this.composer = new EffectComposer(renderer, target)

        this.renderPass = new RenderPass(scene, camera)
        this.bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.6, 0.5, 1)
        this.outputPass = new OutputPass()
        this.composer.addPass(this.renderPass)
        this.composer.addPass(this.bloomPass)
        this.composer.addPass(this.outputPass)
        this.resize()
    }

    /**
     * @param {{ strength: number, radius: number, threshold: number } | null} bloom
     *   null → sin post-procesado: render directo al canvas (look greybox, idéntico a fases previas)
     */
    setLook(bloom) {
        this.enabled = Boolean(bloom)
        if (!bloom) return
        this.bloomPass.strength = bloom.strength
        this.bloomPass.radius = bloom.radius
        this.bloomPass.threshold = bloom.threshold
        this.controllers?.forEach((c) => c.updateDisplay())
    }

    resize() {
        this.composer.setPixelRatio(this.sizes.pixelRatio)
        this.composer.setSize(this.sizes.width, this.sizes.height)
    }

    /** Muestras de MSAA. Los targets se liberan: Three.js los vuelve a crear con el valor nuevo. */
    setSamples(samples) {
        for (const target of [this.composer.renderTarget1, this.composer.renderTarget2]) {
            if (target.samples === samples) continue
            target.samples = samples
            target.dispose()
        }
    }

    render() {
        this.composer.render()
    }

    setDebug(folder) {
        if (!folder) return
        folder.add(this, 'enabled').name('Post-procesado').listen()
        this.controllers = [
            folder.add(this.bloomPass, 'strength', 0, 3, 0.01).name('Bloom · intensidad'),
            folder.add(this.bloomPass, 'radius', 0, 1, 0.01).name('Bloom · radio'),
            folder.add(this.bloomPass, 'threshold', 0, 4, 0.01).name('Bloom · umbral (lineal)')
        ]
    }

    dispose() {
        this.composer.renderTarget1.dispose()
        this.composer.renderTarget2.dispose()
        this.bloomPass.dispose()
        this.outputPass.dispose()
    }
}
