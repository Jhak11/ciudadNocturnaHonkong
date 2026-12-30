import * as THREE from 'three'
import Lightning from './environment/Lightning.js'
import WetAsphaltMaterial from '../materials/WetAsphaltMaterial.js'
import data from '../config/interaction.js'
import daytime from '../config/daytime.js'
import DayCycle from './DayCycle.js'

const BLACKOUT = { seconds: 4, reach: 1600, restore: 2.5 } // la onda recorre `reach` metros

/**
 * Atmosphere — cambia la hora, el tiempo y la red eléctrica con la escena en marcha.
 *
 * Es el ÚNICO que escribe cielo, niebla, luces y energía. La hora pone los colores y las luces
 * (DayCycle, lógica pura); el clima, la lluvia, las nubes, la densidad de la niebla y el mar.
 *
 * Un clima es un conjunto de números (config/interaction.js). Al cambiar, se interpola entre el
 * estado ACTUAL y el nuevo, así que se puede pulsar otro a mitad de camino. Todo se escribe en
 * uniforms y propiedades: `applyLook` recompilaría los materiales y daría un tirón.
 *
 * El apagón avanza como una onda desde la pelea: las ventanas lo calculan en el shader, con la
 * posición de cada edificio; farolas, escaparates y faroles se atenúan cuando la onda los alcanza.
 * Los letreros y los drones tienen su propia energía y siguen encendidos.
 *
 * El reloj vive aquí: `hour` (0–24), en marcha con `playing`. ?hora=17.5 abre la escena a esa hora.
 *
 * Solo actúa en looks con cielo (en el greybox no hay ambiente que cambiar).
 *
 * Eventos: 'lightning' ({ distance }), 'settled' al terminar una transición,
 *          'time' ({ hour, phase }) como mucho 10 veces por segundo
 */
export default class Atmosphere extends THREE.EventDispatcher {
    constructor(world) {
        super()
        this.world = world
        this.environment = world.environment
        this.lightning = new Lightning(world.scene, this.environment.sky, this.environment.lighting)
        this.day = new DayCycle(daytime)
        const asked = parseFloat(new URLSearchParams(window.location.search).get('hora'))
        this.hour = DayCycle.wrap(Number.isFinite(asked) ? asked : daytime.start)
        this.playing = false
        this.dayMinutes = daytime.speeds[1] // minutos reales que dura un día
        this.trip = null // viaje a otra hora: { from, by, progress }
        this.sinceTime = 0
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
        if (this.active) this.#write()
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

    get phase() {
        return this.day.phaseAt(this.hour)
    }

    /** Salta a una hora (control deslizante). */
    setHour(hour) {
        this.trip = null
        this.#setClock(hour)
        this.#announce()
    }

    /** Va a una fase en unos segundos, por el camino más corto. @param {string} [id]  sin él, la siguiente */
    travelTo(id) {
        // Pulsada a mitad de un viaje, la siguiente se cuenta desde el destino
        const from = this.trip ? DayCycle.wrap(this.trip.from + this.trip.by) : this.hour
        const phase = id ? this.day.phases.find((p) => p.id === id) : this.day.next(from)
        if (!phase) return
        const by = DayCycle.wrap(phase.hour - this.hour + 12) - 12
        this.trip = { from: this.hour, by, progress: 0 }
        return phase
    }

    #setClock(hour) {
        this.hour = DayCycle.wrap(hour)
        if (this.active) this.#write()
    }

    #announce() {
        this.sinceTime = 0
        this.dispatchEvent({ type: 'time', hour: this.hour, phase: this.phase })
    }

    #updateClock(delta) {
        if (!this.trip && !this.playing) return
        this.sinceTime += delta
        let arrived = false
        if (this.trip) {
            const { trip } = this
            trip.progress = Math.min(1, trip.progress + delta / daytime.travel)
            arrived = trip.progress === 1
            if (arrived) this.trip = null
            this.#setClock(trip.from + trip.by * THREE.MathUtils.smoothstep(trip.progress, 0, 1))
        } else this.#setClock(this.hour + (delta * 24) / (this.dayMinutes * 60))
        if (arrived || this.sinceTime > 0.1) this.#announce()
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
        this.#updateClock(delta)
        if (this.progress < 1) {
            this.progress = Math.min(1, this.progress + delta / data.transition)
            const k = THREE.MathUtils.smoothstep(this.progress, 0, 1)
            for (const key of Object.keys(this.to)) this.current[key] = THREE.MathUtils.lerp(this.from[key], this.to[key], k)
            this.#write()
            if (this.progress === 1) this.dispatchEvent({ type: 'settled' })
        }
        const goal = this.blackout ? 1 : 0
        if (this.outage !== goal) {
            const step = delta / (this.blackout ? BLACKOUT.seconds : BLACKOUT.restore)
            this.outage = this.blackout ? Math.min(1, this.outage + step) : Math.max(0, this.outage - step)
            this.#write()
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
        this.#write()
    }

    /** Hora × clima × apagón → escena. Nada de esto recompila. */
    #write() {
        const { effects } = this
        const c = { ...this.current, ...(effects.rain ? {} : { rain: 0, ripples: 0 }), ...(effects.fog ? {} : { fog: 0, haze: 0 }) }
        const { rain, sky, fog, sea } = this.environment
        const { clouds } = this.world.looks[this.world.lookName]
        const light = this.day.light(this.hour, clouds ? c.cover : 0)
        this.environment.setLight(light)
        this.world.engine.renderer.instance.toneMappingExposure = light.exposure
        rain.setWeather({ amount: c.rain, length: c.streak, opacity: c.drops, speed: c.fall, wind: [c.windX, c.windZ] })
        fog.density = c.fog
        const u = sky.uniforms
        u.uHaze.value = c.haze
        u.uHazeColor.value.copy(fog.color)
        if (clouds) {
            u.uCloudCover.value = c.cover
            u.uCloudOpacity.value = c.clouds
        }
        sea.setWeather({ swell: c.swell, chop: c.chop, foam: c.foam, rain: c.ripples })
        WetAsphaltMaterial.shared.uWetness.value = c.wet
        WetAsphaltMaterial.shared.uRipples.value = c.ripples

        const radius = this.outage === 0 ? 0 : 20 + this.outage * BLACKOUT.reach
        // Lo que no es ventana se apaga cuando la onda cruza la zona central (~400 m)
        const power = 1 - THREE.MathUtils.smoothstep(this.outage, 0.02, 0.25)
        this.world.city.setLight(light, radius, power)
        this.environment.lighting.power = light.lamps * power
    }

    /** Hora y valores de cada fase. Lo que quede bien se copia a config/daytime.js. */
    setDebug(parent) {
        const folder = parent?.addFolder('Hora del día').close()
        if (!folder) return
        const self = this
        const clock = {
            get hour() { return self.hour },
            set hour(v) { self.setHour(v) },
            phase: this.phase.label
        }
        folder.add(clock, 'hour', 0, 23.99, 0.01).name('Hora').listen()
        folder.add(this, 'playing').name('En marcha').listen()
        let values = null
        const edit = () => {
            values?.destroy()
            const phase = this.day.phases.find((p) => p.label === clock.phase)
            values = folder.addFolder('Valores de la fase')
            const write = () => this.active && this.#write()
            for (const [key, value] of Object.entries(phase.values)) {
                if (Array.isArray(value)) values.addColor(phase.values, key).onChange(write)
                else values.add(phase.values, key, 0, Math.max(1, value * 3), 0.01).onChange(write)
            }
            this.setHour(phase.hour)
        }
        folder.add(clock, 'phase', this.day.phases.map((p) => p.label)).name('Editar fase').onChange(edit)
    }

    dispose() {
        this.lightning.dispose()
    }
}
