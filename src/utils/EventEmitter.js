/**
 * EventEmitter — implementación mínima del patrón Observador.
 *
 * Permite que una clase "avise" que algo pasó (trigger) sin saber
 * quién la escucha (on). Así Time, Sizes y Resources no dependen del Engine.
 *
 *   const off = sizes.on('resize', () => {...})
 *   sizes.trigger('resize')
 *   off()                      // deja de escuchar
 */
export default class EventEmitter {
    /** @type {Map<string, Set<Function>>} */
    #callbacks = new Map()

    /**
     * Registra un callback para un evento.
     * @returns {Function} función que elimina este callback
     */
    on(name, callback) {
        if (!this.#callbacks.has(name)) this.#callbacks.set(name, new Set())
        this.#callbacks.get(name).add(callback)
        return () => this.off(name, callback)
    }

    /** Elimina un callback, o todos los del evento si no se pasa callback. */
    off(name, callback) {
        if (callback) this.#callbacks.get(name)?.delete(callback)
        else this.#callbacks.delete(name)
    }

    /** Ejecuta todos los callbacks del evento con los argumentos dados. */
    trigger(name, ...args) {
        this.#callbacks.get(name)?.forEach((callback) => callback(...args))
    }

    /** Elimina todos los callbacks de todos los eventos. */
    removeAllListeners() {
        this.#callbacks.clear()
    }
}
