import * as THREE from 'three'
import Lightning from './environment/Lightning.js'
import WetAsphaltMaterial from '../materials/WetAsphaltMaterial.js'
import data from '../config/interaction.js'

const BLACKOUT = { seconds: 4, reach: 1600, restore: 2.5 } // la onda recorre `reach` metros

/**
 * Atmosphere — cambia el tiempo y la red eléctrica con la escena en marcha.
 *
 * Un clima es un conjunto de números (config/interaction.js). Al cambiar, se interpola entre el
 * estado ACTUAL y el nuevo, así que se puede pulsar otro a mitad de camino. Todo se escribe en
 * uniforms y propiedades: `applyLook` recompilaría los materiales y daría un tirón.
 *
 * El apagón avanza como una onda desde la pelea: las ventanas lo calculan en el shader, con la
 * posición de cada edificio; farolas, escaparates y faroles se atenúan cuando la onda los alcanza.
 * Los letreros y los drones tienen su propia energía y siguen encendidos.
 *
 * Solo actúa en looks con cielo (en el greybox no hay ambiente que cambiar).
 *
 * Eventos: 'lightning' ({ distance }), 'settled' al terminar una transición
 */
export default class Atmosphere extends THREE.EventDispatcher {
    constructor(world) {
        super()
        this.world = world
        this.environment = world.environment
        this.lightning = new Lightning(world.scene, this.environment.sky, this.environment.lighting)
        this.weather = 'lluvia'
        this.current = { ...data.weather.lluvia.values }
        this.progress = 1
        this.blackout = false
        this.outage = 0 // 0 con luz · 1 apagón completo
        this.nextBolt = Infinity
        this.effects = { rain: true, fog: true } // «ver sin…»: se apagan sin perder el clima elegido
    }

    setEffect(name, on) {
        this.effects[name] = on
        if (this.active) this.#applyWeather()
    }

    get active() {
        return Boolean(this.world.looks[this.world.lookName].sky)
    }

    setWeather(name) {
        if (!data.weather[name]) return
        this.weather = name
        this.from = { ...this.current }
        this.to = data.weather[name].values
        this.progress = 0
        this.nextBolt = this.to.bolts ? 2.5 : Infinity
    }

    setBlackout(on) {
        this.blackout = on
    }

    strike() {
        if (!this.active) return
        const distance = this.lightning.strike(this.environment.camera.instance)
        if (distance) this.dispatchEvent({ type: 'lightning', distance })
    }

    update(delta) {
        if (!this.active) return
        this.lightning.update(delta)
        if (this.progress < 1) {
            this.progress = Math.min(1, this.progress + delta / data.transition)
            const k = THREE.MathUtils.smoothstep(this.progress, 0, 1)
            for (const key of Object.keys(this.to)) this.current[key] = THREE.MathUtils.lerp(this.from[key], this.to[key], k)
            this.#applyWeather()
            if (this.progress === 1) this.dispatchEvent({ type: 'settled' })
        }
        const goal = this.blackout ? 1 : 0
        if (this.outage !== goal) {
            const step = delta / (this.blackout ? BLACKOUT.seconds : BLACKOUT.restore)
            this.outage = this.blackout ? Math.min(1, this.outage + step) : Math.max(0, this.outage - step)
            this.#applyPower()
            if (this.outage === goal) this.dispatchEvent({ type: 'settled' })
        }
        if ((this.nextBolt -= delta) < 0) {
            this.strike()
            // Reparto exponencial: a veces dos seguidos, a veces una calma larga
            const mean = data.weather[this.weather].values.bolts
            this.nextBolt = mean ? 2 - Math.log(1 - Math.random()) * mean : Infinity
        }
    }

    /** Vuelve a escribirlo todo: un look nuevo o una ciudad reconstruida traen sus valores de fábrica. */
    apply() {
        this.lightning.cancel()
        if (!this.active) return
        this.#applyWeather()
        this.#applyPower()
    }

    #applyWeather() {
        const { effects } = this
        const c = { ...this.current, ...(effects.rain ? {} : { rain: 0, ripples: 0 }), ...(effects.fog ? {} : { fog: 0, haze: 0 }) }
        const { rain, sky, fog, sea } = this.environment
        rain.setWeather({ amount: c.rain, length: c.streak, opacity: c.drops, speed: c.fall, wind: [c.windX, c.windZ] })
        fog.density = c.fog
        const u = sky.uniforms
        u.uHaze.value = c.haze
        u.uHazeColor.value.copy(fog.color)
        if (this.world.looks[this.world.lookName].clouds) {
            u.uCloudCover.value = c.cover
            u.uCloudOpacity.value = c.clouds
        }
        sea.setWeather({ swell: c.swell, chop: c.chop, foam: c.foam, rain: c.ripples })
        WetAsphaltMaterial.shared.uWetness.value = c.wet
        WetAsphaltMaterial.shared.uRipples.value = c.ripples
    }

    #applyPower() {
        const radius = this.outage === 0 ? 0 : 20 + this.outage * BLACKOUT.reach
        // Lo que no es ventana se apaga cuando la onda cruza la zona central (~400 m)
        const power = 1 - THREE.MathUtils.smoothstep(this.outage, 0.02, 0.25)
        this.world.city.setPower(radius, power)
        this.environment.lighting.power = power
    }

    dispose() {
        this.lightning.dispose()
    }
}
