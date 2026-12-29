import * as THREE from 'three'
import m from '../config/measurements.js'
import data from '../config/interaction.js'

const SPEED_OF_SOUND = 343

/**
 * Soundscape — sonido ambiental generado por código (Web Audio). Lo único grabado es la música.
 *
 * Casi todo sale de RUIDO filtrado: la lluvia es ruido agudo, el mar y el trueno ruido grave, el
 * viento una banda estrecha que sube y baja. La ciudad añade un zumbido eléctrico.
 *
 *   ambiente     bucles continuos; su volumen depende del clima y de dónde está la cámara
 *   posicionales PannerNode (HRTF): drones, pisadas y golpes se oyen desde su sitio
 *   música       la llegada del Jaeger; se reproduce mientras se descarga, sin decodificarla entera
 *   puntuales    trueno (llega distancia / 343 s después del destello), pasos y sirena
 *
 * El navegador no deja sonar nada sin un gesto: el AudioContext se crea al activar el sonido.
 */
export default class Soundscape {
    constructor(world, camera) {
        this.world = world
        this.camera = camera
        this.enabled = false
        this.volume = 0.7
        this.musicVolume = data.music.level
    }

    async setEnabled(on) {
        this.enabled = on
        if (on && !this.context) this.#build()
        if (!this.context) return
        if (on) await this.context.resume()
        this.master.gain.setTargetAtTime(on ? this.volume : 0, this.context.currentTime, 0.25)
        if (!on) {
            this.setSiren(false)
            this.stopMusic()
        }
    }

    setVolume(value) {
        this.volume = value
        if (this.enabled) this.master.gain.setTargetAtTime(value, this.context.currentTime, 0.05)
    }

    // ── Construcción ──────────────────────────────────────────────────

    #build() {
        const ctx = (this.context = new AudioContext())
        this.master = ctx.createGain()
        this.master.gain.value = 0
        const limiter = ctx.createDynamicsCompressor() // truenos y golpes no saturan
        this.master.connect(limiter).connect(ctx.destination)
        this.output = limiter

        this.white = this.#noise(4, 0)
        this.brown = this.#noise(6, 0.985)

        this.rain = this.#loop(this.white, [['highpass', 1100], ['lowpass', 7500]])
        this.rainLow = this.#loop(this.brown, [['bandpass', 420]])
        this.wind = this.#loop(this.brown, [['bandpass', 380, 2.5]])
        this.sea = this.#loop(this.brown, [['lowpass', 520]])
        this.city = this.#loop(this.brown, [['lowpass', 130]])
        for (const [frequency, level] of [[50, 0.1], [100, 0.05], [150, 0.02]]) this.#oscillator('sine', frequency, level, this.city)
        // Oleaje: el volumen del mar respira cada ~8 s
        this.#lfo(0.12, 0.35, this.sea.shape.gain)
        this.#lfo(0.07, 0.45, this.wind.shape.gain)

        this.drones = this.world.environment.searchlights.drones.map(() => {
            const panner = this.#panner(14)
            const level = this.#gain(0.05, panner)
            const filter = ctx.createBiquadFilter()
            filter.frequency.value = 900
            filter.connect(level)
            for (const f of [88, 91, 176]) this.#oscillator('sawtooth', f + Math.random() * 4, 0.35, filter)
            return panner
        })
    }

    /** Ruido en bucle. `memory` 0 = blanco; cerca de 1 = marrón (cada muestra recuerda la anterior). */
    #noise(seconds, memory) {
        const buffer = this.context.createBuffer(1, this.context.sampleRate * seconds, this.context.sampleRate)
        const data = buffer.getChannelData(0)
        let last = 0
        let peak = 0
        for (let i = 0; i < data.length; i++) {
            last = last * memory + (Math.random() * 2 - 1) * (1 - memory)
            data[i] = last
            peak = Math.max(peak, Math.abs(last))
        }
        // Final fundido con el principio: el bucle no hace clic
        const fade = 2000
        const n = data.length
        for (let i = 0; i < fade; i++) data[n - fade + i] = data[n - fade + i] * (1 - i / fade) + data[i] * (i / fade)
        for (let i = 0; i < n; i++) data[i] /= peak
        return buffer
    }

    #gain(value, output = this.master) {
        const node = this.context.createGain()
        node.gain.value = value
        node.connect(output)
        return node
    }

    #filters(source, chain) {
        return chain.reduce((node, [type, frequency, q = 0.7]) => {
            const filter = this.context.createBiquadFilter()
            Object.assign(filter, { type })
            filter.frequency.value = frequency
            filter.Q.value = q
            return node.connect(filter)
        }, source)
    }

    /** Bucle de ruido filtrado. `gain`: volumen; `shape`: modulación por un LFO. */
    #loop(buffer, chain) {
        const source = this.context.createBufferSource()
        source.buffer = buffer
        source.loop = true
        const gain = this.#gain(0)
        const shape = this.#gain(1, gain)
        this.#filters(source, chain).connect(shape)
        source.start(0, Math.random() * buffer.duration)
        return Object.assign(gain, { shape })
    }

    #oscillator(type, frequency, level, output) {
        const osc = this.context.createOscillator()
        osc.type = type
        osc.frequency.value = frequency
        osc.connect(this.#gain(level, output))
        osc.start()
        return osc
    }

    #lfo(frequency, depth, param) {
        const osc = this.context.createOscillator()
        osc.frequency.value = frequency
        const gain = this.context.createGain()
        gain.gain.value = depth
        osc.connect(gain).connect(param)
        osc.start()
    }

    #panner(reference, position) {
        const panner = this.context.createPanner()
        Object.assign(panner, { panningModel: 'HRTF', distanceModel: 'inverse', refDistance: reference, rolloffFactor: 1 })
        panner.connect(this.master)
        if (position) this.#move(panner, position)
        return panner
    }

    #move(panner, { x, y, z }) {
        panner.positionX.value = x
        panner.positionY.value = y
        panner.positionZ.value = z
    }

    // ── Sonidos puntuales ─────────────────────────────────────────────

    /** Golpe de ruido con caída exponencial. */
    #burst({ buffer = this.brown, chain, level, attack = 0.005, decay, delay = 0, output = this.master }) {
        const t = this.context.currentTime + delay
        const source = this.context.createBufferSource()
        source.buffer = buffer
        source.loop = true
        const gain = this.#gain(0, output)
        gain.gain.setValueAtTime(0.0001, t)
        gain.gain.exponentialRampToValueAtTime(level, t + attack)
        gain.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay)
        this.#filters(source, chain).connect(gain)
        source.start(t, Math.random() * buffer.duration)
        source.stop(t + attack + decay + 0.1)
        source.onended = () => gain.disconnect()
    }

    thunder(distance) {
        if (!this.enabled) return
        const delay = distance / SPEED_OF_SOUND
        const near = 1 - THREE.MathUtils.clamp((distance - 700) / 1300, 0, 1)
        // El aire absorbe los agudos: cerca cruje, lejos retumba
        if (near > 0.3) this.#burst({ buffer: this.white, chain: [['lowpass', 2600]], level: 0.35 * near, decay: 0.5, delay })
        this.#burst({ chain: [['lowpass', 160 + 260 * near]], level: 1 + near, attack: 0.08, decay: 3.5 + Math.random() * 2, delay })
        this.#burst({ chain: [['lowpass', 110]], level: 0.7, attack: 0.5, decay: 4, delay: delay + 0.9 })
    }

    footstep(strong = false) {
        if (!this.enabled) return
        const wet = this.world.atmosphere.current.wet
        this.#burst({ chain: [['lowpass', 260 + Math.random() * 120]], level: strong ? 0.5 : 0.3, decay: 0.09 })
        this.#burst({ buffer: this.white, chain: [['bandpass', 1900 + Math.random() * 900, 1]], level: 0.02 + 0.07 * wet, attack: 0.012, decay: 0.1 })
    }

    /** Pisada de un gigante: golpe grave cuya nota cae, y escombros. */
    stomp(position, force = 1) {
        if (!this.enabled) return
        this.#thump(position, 52, 24, 1.6 * force, 0.7)
        this.#burst({ chain: [['lowpass', 420]], level: 0.7 * force, decay: 0.6, output: this.#temporary(position, 45, 2) })
    }

    hit(position, force = 1) {
        if (!this.enabled) return
        this.#thump(position, 90, 22, 2 * force, 1)
        const metal = this.#temporary(position, 60, 3)
        this.#burst({ buffer: this.white, chain: [['bandpass', 700, 6]], level: 1.4 * force, decay: 0.9, output: metal })
        this.#burst({ buffer: this.white, chain: [['bandpass', 1730, 12]], level: 0.9 * force, decay: 1.3, output: metal })
    }

    /** Rugido: dos sierras graves desafinadas cuya nota sube y cae, con temblor, y aire. */
    roar(position, force = 1) {
        if (!this.enabled) return
        const t = this.context.currentTime
        const length = 1.1 + 0.5 * force
        const output = this.#temporary(position, 55, length + 1)
        const gain = this.#gain(0, output)
        gain.gain.setValueAtTime(0.0001, t)
        gain.gain.exponentialRampToValueAtTime(0.55 * force, t + 0.18)
        gain.gain.exponentialRampToValueAtTime(0.0001, t + length)
        const filter = this.context.createBiquadFilter()
        filter.type = 'lowpass'
        filter.Q.value = 4
        filter.frequency.setValueAtTime(260, t)
        filter.frequency.exponentialRampToValueAtTime(900, t + 0.3)
        filter.frequency.exponentialRampToValueAtTime(180, t + length)
        filter.connect(gain)
        const throat = this.context.createOscillator() // garganta: modula la nota
        throat.frequency.value = 23
        const depth = this.context.createGain()
        depth.gain.value = 14
        throat.connect(depth)
        const voices = [62, 93.5].map((note) => {
            const osc = this.context.createOscillator()
            osc.type = 'sawtooth'
            osc.frequency.setValueAtTime(note * 0.8, t)
            osc.frequency.exponentialRampToValueAtTime(note * 1.5, t + 0.25)
            osc.frequency.exponentialRampToValueAtTime(note * 0.6, t + length)
            depth.connect(osc.frequency)
            osc.connect(filter)
            return osc
        })
        for (const osc of [throat, ...voices]) {
            osc.start(t)
            osc.stop(t + length)
        }
        this.#burst({ buffer: this.white, chain: [['bandpass', 520, 1.2]], level: 0.3 * force, attack: 0.15, decay: length, output })
    }

    #temporary(position, reference, seconds) {
        const panner = this.#panner(reference, position)
        setTimeout(() => panner.disconnect(), seconds * 1000)
        return panner
    }

    #thump(position, from, to, level, decay) {
        const t = this.context.currentTime
        const osc = this.context.createOscillator()
        osc.frequency.setValueAtTime(from, t)
        osc.frequency.exponentialRampToValueAtTime(to, t + decay * 0.6)
        const gain = this.#gain(0, this.#temporary(position, 50, decay + 1))
        gain.gain.setValueAtTime(level, t)
        gain.gain.exponentialRampToValueAtTime(0.0001, t + decay)
        osc.connect(gain)
        osc.start(t)
        osc.stop(t + decay)
    }

    /** Sirena de evacuación: una nota que sube y baja despacio. */
    setSiren(on) {
        if (!this.context) return
        const t = this.context.currentTime
        if (!on) {
            this.siren?.gain.gain.setTargetAtTime(0, t, 0.6)
            this.siren?.nodes.forEach((n) => n.stop(t + 3))
            this.siren = null
            return
        }
        if (this.siren || !this.enabled) return
        const gain = this.#gain(0, this.#panner(160, { x: -60, y: 70, z: 60 }))
        gain.gain.setTargetAtTime(0.16, t, 1)
        const filter = this.context.createBiquadFilter()
        filter.frequency.value = 1100
        filter.connect(gain)
        const osc = this.context.createOscillator()
        osc.type = 'sawtooth'
        osc.frequency.value = 430
        const lfo = this.context.createOscillator()
        lfo.frequency.value = 0.14
        const depth = this.context.createGain()
        depth.gain.value = 130
        lfo.connect(depth).connect(osc.frequency)
        osc.connect(filter)
        osc.start()
        lfo.start()
        this.siren = { gain, nodes: [osc, lfo] }
    }

    // ── Música ────────────────────────────────────────────────────────

    /** Desde el principio. No pasa por el volumen general, tiene el suyo; la tecla M también la calla. */
    async playMusic() {
        if (!this.context) return
        if (!this.music) {
            const element = new Audio(data.music.path)
            const gain = this.#gain(0, this.output)
            this.context.createMediaElementSource(element).connect(gain)
            this.music = { element, gain }
        }
        const { element, gain } = this.music
        clearTimeout(this.music.pausing)
        this.music.pausing = null
        element.currentTime = 0
        gain.gain.cancelScheduledValues(this.context.currentTime)
        gain.gain.setValueAtTime(this.musicVolume, this.context.currentTime)
        await element.play().catch((error) => console.warn('Soundscape: no se pudo reproducir la música', error))
    }

    setMusicVolume(value) {
        this.musicVolume = value
        if (this.music && !this.music.pausing) this.music.gain.gain.setTargetAtTime(value, this.context.currentTime, 0.05)
    }

    /** Se desvanece en ~1.5 s. */
    stopMusic() {
        if (!this.music || this.music.element.paused) return
        const { element, gain } = this.music
        gain.gain.setTargetAtTime(0, this.context.currentTime, 0.4)
        clearTimeout(this.music.pausing)
        this.music.pausing = setTimeout(() => element.pause(), 1500)
    }

    // ── Cada frame ────────────────────────────────────────────────────

    #forward = new THREE.Vector3()

    update() {
        if (!this.enabled || !this.context) return
        const t = this.context.currentTime
        const { position } = this.camera
        this.camera.getWorldDirection(this.#forward)
        const listener = this.context.listener
        if (listener.positionX) {
            listener.positionX.value = position.x
            listener.positionY.value = position.y
            listener.positionZ.value = position.z
            listener.forwardX.value = this.#forward.x
            listener.forwardY.value = this.#forward.y
            listener.forwardZ.value = this.#forward.z
        } else {
            listener.setPosition(position.x, position.y, position.z) // Firefox
            listener.setOrientation(this.#forward.x, this.#forward.y, this.#forward.z, 0, 1, 0)
        }

        const { current: c, outage, active } = this.world.atmosphere
        const set = (node, value) => node.gain.setTargetAtTime(active ? value : value * 0.4, t, 0.3)
        const height = Math.max(0, position.y)
        const inland = Math.max(0, 262 - position.z) // distancia a la orilla (la costa está en z ≈ 262)
        const gale = Math.hypot(c.windX, c.windZ) / 6.7
        const rain = Math.min(1, c.rain * c.drops)
        set(this.rain, 0.1 * rain)
        set(this.rainLow, 0.35 * rain)
        set(this.wind, 0.1 + 0.6 * gale + Math.min(0.4, height / 500))
        set(this.sea, (0.35 + 0.35 * c.swell) / (1 + (inland / 70) ** 2 + (Math.max(0, height - m.human) / 120) ** 2))
        set(this.city, (0.5 * (1 - 0.85 * outage)) / (1 + height / 150 + Math.max(0, position.z - 262) / 120))
        this.world.environment.searchlights.drones.forEach((drone, i) => this.drones[i] && this.#move(this.drones[i], drone.body.position))
    }

    dispose() {
        clearTimeout(this.music?.pausing)
        this.music?.element.pause()
        this.context?.close()
    }
}
