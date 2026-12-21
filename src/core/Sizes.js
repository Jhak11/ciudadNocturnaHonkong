import { EventDispatcher } from 'three'

/**
 * Sizes — dimensiones del viewport.
 *
 * Extiende THREE.EventDispatcher (el mismo sistema de eventos que usan
 * los objetos de Three.js): addEventListener / removeEventListener / dispatchEvent.
 *
 * pixelRatio: en pantallas "retina" un píxel CSS = 2 o 3 píxeles físicos.
 * Renderizar a 3x cuesta 9 veces más fragmentos que a 1x, por eso se limita a 2.
 *
 * Eventos: 'resize'
 */
export default class Sizes extends EventDispatcher {
    constructor() {
        super()
        this.#measure()

        this.onResize = () => {
            this.#measure()
            this.dispatchEvent({ type: 'resize' })
        }
        window.addEventListener('resize', this.onResize)
    }

    #measure() {
        this.width = window.innerWidth
        this.height = window.innerHeight
        this.aspect = this.width / this.height
        this.pixelRatio = Math.min(window.devicePixelRatio, 2)
    }

    dispose() {
        window.removeEventListener('resize', this.onResize)
    }
}
