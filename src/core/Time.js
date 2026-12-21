import { EventDispatcher, Timer } from 'three'

/**
 * Time — reloj de la aplicación, basado en THREE.Timer.
 *
 * El Renderer le pasa el timestamp de cada frame (renderer.setAnimationLoop)
 * y THREE.Timer calcula delta y tiempo transcurrido. Timer, además, se pausa
 * solo cuando la pestaña está oculta (connect(document)), así no hay "saltos".
 *
 * ¿Por qué delta? Si movemos "1 unidad por frame", a 144 Hz todo va 2.4 veces
 * más rápido que a 60 Hz. Con "velocidad · delta" depende del tiempo real.
 *
 * Eventos: 'tick'
 */
export default class Time extends EventDispatcher {
    /** Delta máximo: evita saltos tras un frame muy lento. */
    static MAX_DELTA = 1 / 15

    constructor() {
        super()
        this.timer = new Timer()
        this.timer.connect(document)
        this.delta = 1 / 60
        this.elapsed = 0
    }

    /** @param {number} timestamp milisegundos (lo entrega setAnimationLoop) */
    tick(timestamp) {
        this.timer.update(timestamp)
        this.delta = Math.min(this.timer.getDelta(), Time.MAX_DELTA)
        this.elapsed = this.timer.getElapsed()
        this.dispatchEvent({ type: 'tick' })
    }

    dispose() {
        this.timer.dispose()
    }
}
