import { EventDispatcher } from 'three'

/**
 * SceneState — lo que la persona ha elegido, en un solo sitio.
 *
 * Botones, teclas y clics solo llaman a `set`; la escena y la interfaz escuchan 'change'. Así un
 * atajo de teclado y su botón nunca se contradicen, y la interfaz no toca Three.js.
 *
 * Evento: 'change' ({ key, value, previous })
 */
export default class SceneState extends EventDispatcher {
    constructor(initial) {
        super()
        this.values = { ...initial }
    }

    get(key) {
        return this.values[key]
    }

    set(key, value) {
        const previous = this.values[key]
        if (previous === value) return
        this.values[key] = value
        this.dispatchEvent({ type: 'change', key, value, previous })
    }

    toggle(key) {
        this.set(key, !this.values[key])
    }
}
