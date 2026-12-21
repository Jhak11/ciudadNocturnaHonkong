import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import EventEmitter from '../utils/EventEmitter.js'

/**
 * Resources — carga centralizada de assets.
 *
 * Recorre `sources`, usa el loader adecuado a cada tipo y guarda
 * el resultado en `items[name]`. Cuando termina todo, emite 'ready'.
 * El World espera ese evento antes de construirse, así ningún objeto
 * intenta usar un modelo que todavía no llegó.
 *
 * Eventos: 'progress' (loaded, total, name), 'ready', 'error' (source, error)
 */
export default class Resources extends EventEmitter {
    constructor(sources) {
        super()
        this.sources = sources
        this.items = {}
        this.total = sources.length
        this.loaded = 0
        this.isReady = false

        this.#setLoaders()
        this.#startLoading()
    }

    #setLoaders() {
        const dracoLoader = new DRACOLoader()
        // El decodificador solo se descarga si un .glb usa compresión Draco.
        dracoLoader.setDecoderPath('/draco/')

        const gltfLoader = new GLTFLoader()
        gltfLoader.setDRACOLoader(dracoLoader)

        this.loaders = {
            texture: new THREE.TextureLoader(),
            gltf: gltfLoader
        }
    }

    #startLoading() {
        if (this.total === 0) {
            // Diferido: da tiempo a que los demás se suscriban a 'ready'.
            queueMicrotask(() => this.#finish())
            return
        }

        for (const source of this.sources) {
            const loader = this.loaders[source.type]
            if (!loader) {
                console.error(`Resources: tipo desconocido "${source.type}" en "${source.name}"`)
                this.#onLoaded(source, null)
                continue
            }

            loader.load(
                source.path,
                (file) => this.#onLoaded(source, file),
                undefined,
                (error) => {
                    console.error(`Resources: no se pudo cargar "${source.path}"`, error)
                    this.trigger('error', source, error)
                    this.#onLoaded(source, null)
                }
            )
        }
    }

    #onLoaded(source, file) {
        if (file?.isTexture && source.colorSpace !== 'linear') {
            // Las texturas de color se pintan en sRGB; las de datos (normal, roughness) son lineales.
            file.colorSpace = THREE.SRGBColorSpace
        }
        this.items[source.name] = file
        this.loaded++
        this.trigger('progress', this.loaded, this.total, source.name)
        if (this.loaded === this.total) this.#finish()
    }

    #finish() {
        this.isReady = true
        this.trigger('ready')
    }

    dispose() {
        for (const item of Object.values(this.items)) item?.dispose?.()
        this.loaders.gltf.dracoLoader?.dispose()
        this.removeAllListeners()
    }
}
