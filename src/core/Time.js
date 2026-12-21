import EventEmitter from '../utils/EventEmitter.js'

/**
 * Time — reloj de la aplicación.
 *
 * No crea su propio bucle: el Renderer le pasa el timestamp de cada frame
 * (renderer.setAnimationLoop), y Time calcula:
 *   delta   → segundos desde el frame anterior
 *   elapsed → segundos desde el inicio
 *
 * ¿Por qué delta? Si movemos "1 unidad por frame", a 144 Hz todo va
 * 2.4 veces más rápido que a 60 Hz. Con "velocidad * delta" el
 * movimiento depende del tiempo real, no de los FPS.
 *
 * Eventos: 'tick'
 */
export default class Time extends EventEmitter {
    /** Delta máximo: evita "saltos" al volver de otra pestaña. */
    static MAX_DELTA = 1 / 15

    constructor() {
        super()
        this.start = performance.now()
        this.current = this.start
        this.delta = 1 / 60
        this.elapsed = 0
    }

    /** @param {number} timestamp milisegundos (lo entrega setAnimationLoop) */
    tick(timestamp = performance.now()) {
        this.delta = Math.min(Math.max((timestamp - this.current) / 1000, 0), Time.MAX_DELTA)
        this.current = timestamp
        this.elapsed = (this.current - this.start) / 1000
        this.trigger('tick')
    }

    dispose() {
        this.removeAllListeners()
    }
}
