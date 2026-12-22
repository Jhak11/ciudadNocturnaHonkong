import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'

/**
 * Resources — carga centralizada de assets con THREE.LoadingManager.
 *
 * Todos los loaders comparten un LoadingManager, que lleva la cuenta de
 * lo pendiente y avisa (onProgress / onLoad). Cuando todo terminó, Resources
 * emite 'ready' y el World se construye sabiendo que los modelos ya existen.
 *
 * Eventos: 'progress' ({ loaded, total, url }), 'ready', 'error' ({ url })
 */
export default class Resources extends THREE.EventDispatcher {
    constructor(sources) {
        super()
        this.sources = sources
        this.items = {}
        this.isReady = false

        this.#setLoaders()
        this.#startLoading()
    }

    #setLoaders() {
        this.manager = new THREE.LoadingManager(
            () => this.#finish(),
            (url, loaded, total) => this.dispatchEvent({ type: 'progress', url, loaded, total }),
            (url) => {
                console.error(`Resources: no se pudo cargar "${url}"`)
                this.dispatchEvent({ type: 'error', url })
            }
        )

        const dracoLoader = new DRACOLoader(this.manager)
        dracoLoader.setDecoderPath('/draco/') // solo se descarga si un .glb usa Draco

        const gltfLoader = new GLTFLoader(this.manager)
        gltfLoader.setDRACOLoader(dracoLoader)

        this.loaders = {
            texture: new THREE.TextureLoader(this.manager),
            gltf: gltfLoader
        }
    }

    #startLoading() {
        if (this.sources.length === 0) {
            // Diferido: da tiempo a que el World se suscriba a 'ready'.
            queueMicrotask(() => this.#finish())
            return
        }

        for (const source of this.sources) this.#load(source)
    }

    /**
     * Un recurso `optional` puede no estar: se pregunta antes de pedirlo. Vite contesta a lo que no
     * existe con el index.html (200), por eso se mira también el tipo.
     */
    async #load(source) {
        if (source.optional) {
            this.manager.itemStart(source.name) // que el gestor no dé la carga por terminada
            const reply = await fetch(source.path, { method: 'HEAD' }).catch(() => null)
            const found = reply?.ok && !reply.headers.get('content-type')?.includes('text/html')
            if (found) this.#request(source)
            else console.info(`Resources: falta ${source.path}; se usa su alternativa`)
            this.manager.itemEnd(source.name)
        } else this.#request(source)
    }

    #request(source) {
        this.loaders[source.type].load(source.path, (file) => {
            // Texturas de color en sRGB; las de datos (normal, roughness) quedan lineales.
            if (file.isTexture && source.colorSpace !== 'linear') file.colorSpace = THREE.SRGBColorSpace
            this.items[source.name] = file
        })
    }

    #finish() {
        this.isReady = true
        this.dispatchEvent({ type: 'ready' })
    }

    dispose() {
        for (const item of Object.values(this.items)) item?.dispose?.()
        this.loaders.gltf.dracoLoader?.dispose()
    }
}
