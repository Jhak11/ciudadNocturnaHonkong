import SceneState from '../state/SceneState.js'
import Picker from './Picker.js'
import Shortcuts from './Shortcuts.js'
import Soundscape from '../audio/Soundscape.js'
import UI from '../ui/UI.js'
import data from '../config/interaction.js'
import daytime from '../config/daytime.js'
import { levels, saveQuality, savedQuality } from '../config/quality.js'

/**
 * Experience — conecta a la persona con la escena.
 *
 *   botón · tecla · clic  →  SceneState  →  escena (aquí) e interfaz (UI)
 *
 * Es la única pieza que conoce los dos lados. Se crea desde main.js: el motor funciona sin ella.
 */
export default class Experience {
    constructor(engine) {
        this.engine = engine
        this.camera = engine.camera
        this.state = new SceneState({ mode: 'orbita', view: this.camera.view, weather: 'lluvia', quality: savedQuality(), outlines: true, forms: true, blackout: false, combat: false, entrance: false, idle: false, sound: false, volume: 0.7, musicVolume: data.music.level, panel: false, help: false, hidden: false, curtain: false, minimap: false, cycle: false, dayMinutes: daytime.speeds[1], split: 0.5, ...Object.fromEntries(Object.keys(data.effects).map((name) => [`fx-${name}`, true])) })
        this.ui = new UI(this.state, {
            travel: (preset) => this.camera.travelTo(preset),
            mode: (mode) => this.#setMode(mode),
            bolt: () => this.engine.world.atmosphere.strike(),
            hour: (hour) => this.started && this.engine.world.atmosphere.setHour(hour),
            phase: (id) => this.#goToPhase(id)
        })
        this.onTick = () => this.#update()
        engine.time.addEventListener('tick', this.onTick) // después de Engine.update: la escena ya está dibujada
    }

    /** La ciudad se construye tras cargar los recursos: el resto se conecta entonces. */
    #start() {
        const { engine, state, camera, ui } = this
        const { atmosphere, combat, entrance, pilot } = engine.world
        this.started = true
        this.sound = new Soundscape(engine.world, camera.instance)
        this.picker = new Picker(engine)

        // ── Estado → escena ──
        const apply = {
            weather: (name) => {
                atmosphere.setWeather(name)
                ui.toast(`Clima: ${data.weather[name].label}`)
            },
            cycle: (on) => {
                atmosphere.playing = on
                ui.toast(on ? `El día avanza: 24 horas en ${state.get('dayMinutes')} minutos` : 'La hora se detiene')
            },
            dayMinutes: (minutes) => (atmosphere.dayMinutes = minutes),
            quality: (name) => {
                engine.world.setQuality(levels[name])
                saveQuality(name)
                ui.toast(`Calidad gráfica: ${levels[name].label.toLowerCase()}`)
            },
            forms: (on) => {
                engine.world.setForms(on)
                ui.toast(on ? 'Después: edificios con formas propias' : 'Antes: edificios de dos o tres cajas')
            },
            outlines: (on) => {
                engine.world.city.setOutlines(on)
                ui.toast(on ? 'Luces de contorno encendidas' : 'Luces de contorno apagadas')
            },
            blackout: (on) => {
                atmosphere.setBlackout(on)
                ui.toast(on ? 'Apagón en la ciudad' : 'Vuelve la luz')
            },
            combat: (on) => {
                if (on) {
                    state.set('entrance', false) // antes, que llegue a su sitio
                    this.#release()
                }
                combat.toggle(on)
                if (on) state.set('idle', true)
                this.sound.setSiren(on)
                ui.toast(on ? 'Gipsy Danger ataca: evacúen la avenida' : combat.finished ? 'El Kaiju queda herido: Gipsy Danger vuelve a su puesto' : 'Gipsy Danger se retira', on ? { label: 'Ver', run: () => camera.travelTo('combate') } : null)
            },
            idle: (on) => engine.world.setIdle(on),
            entrance: (on) => {
                if (!on) return entrance.stop()
                if (state.get('combat')) state.set('combat', false)
                combat.reset()
                this.#release()
                entrance.start()
                state.set('idle', true) // el Kaiju despierta al verlo llegar
                state.set('sound', true)
                this.sound.playMusic()
                if (camera.mode !== 'caminar') camera.travelTo('llegada') // a pie se le ve llegar desde donde se esté
                ui.toast('Gipsy Danger llega por la avenida')
            },
            sound: async (on) => {
                await this.sound.setEnabled(on)
                if (on) this.sound.setSiren(state.get('combat'))
            },
            volume: (v) => this.sound.setVolume(v),
            musicVolume: (v) => this.sound.setMusicVolume(v),
            curtain: (on) => {
                const { world } = engine
                if (on && world.lookName !== 'noche') world.applyLook('noche') // ?look=greybox: las dos mitades serían iguales
                world.curtain.enabled = on
                if (on) ui.toast('Arrastra la línea: a la izquierda, el greybox de la fase 2')
            },
            split: (v) => (engine.world.curtain.split = v),
            minimap: () => (this.nextCulling = 0) // que aparezca ya dibujado
        }
        for (const [name, { label, how }] of Object.entries(data.effects)) {
            apply[`fx-${name}`] = (on) => {
                engine.world.setEffect(name, on)
                ui.toast(on ? `${label}: de vuelta` : `Sin ${label.toLowerCase()}. ${how}`, null, on ? 3000 : 6500)
            }
        }
        state.addEventListener('change', ({ key, value }) => apply[key]?.(value))

        // ── Escena → estado e interfaz ──
        camera.addEventListener('mode', ({ mode, previous }) => {
            state.set('mode', mode)
            if (previous === 'piloto') pilot.stop() // se queda donde esté
        })
        camera.addEventListener('view', ({ name }) => state.set('view', name))
        camera.addEventListener('speed', ({ speed }) => ui.setSpeed(speed))
        camera.addEventListener('lock', ({ locked }) => ui.setLocked(locked))
        camera.walk.addEventListener('step', ({ sprint }) => this.sound.footstep(sprint))
        camera.walk.addEventListener('land', () => this.sound.footstep(true))
        camera.walk.addEventListener('flashlight', ({ on }) => ui.toast(on ? 'Linterna encendida' : 'Linterna apagada'))
        atmosphere.addEventListener('time', ({ hour, phase }) => ui.setTime(hour, phase))
        ui.setTime(atmosphere.hour, atmosphere.phase)
        atmosphere.addEventListener('lightning', ({ distance }) => this.sound.thunder(distance))
        const stomp = ({ position, force }) => {
            camera.addTrauma(this.#felt(position, 0.42 * force))
            this.sound.stomp(position, force)
        }
        combat.addEventListener('stomp', stomp)
        entrance.addEventListener('stomp', stomp)
        pilot.addEventListener('stomp', stomp)
        pilot.addEventListener('edge', () => ui.toast('El Kaiju corta el paso', { label: 'Combate', run: () => state.set('combat', true) }))
        entrance.addEventListener('end', ({ arrived }) => {
            state.set('entrance', false)
            if (arrived) ui.toast('Gipsy Danger, en posición', { label: 'Parar música', run: () => this.sound.stopMusic() })
            else this.sound.stopMusic()
        })
        combat.addEventListener('hit', ({ position, force, bolt }) => {
            camera.addTrauma(this.#felt(position, 0.85 * force))
            this.sound.hit(position, force)
            if (bolt) atmosphere.strike()
        })
        combat.addEventListener('roar', ({ position, force }) => this.sound.roar(position, force))
        combat.addEventListener('finish', () => state.set('combat', false))
        this.picker.addEventListener('hover', ({ drone }) => ui.setLabel(drone && { title: drone.group.name, action: 'Clic para seguirlo' }))
        this.picker.addEventListener('drone', ({ drone }) => this.#follow(drone))
        this.picker.addEventListener('focus', ({ point, size }) => camera.focus(point, size))

        this.shortcuts = new Shortcuts({
            ...Object.fromEntries(data.views.map(({ preset }, i) => [`Digit${i + 1}`, () => camera.travelTo(preset)])),
            KeyF: () => this.#toggleMode('vuelo'),
            KeyP: () => this.#toggleMode('caminar'),
            // En vuelo y a pie, C es bajar y agacharse
            KeyC: () => !['vuelo', 'caminar'].includes(camera.mode) && this.#toggleMode('piloto'),
            KeyN: () => this.#followNext(),
            KeyL: () => camera.mode === 'caminar' && camera.walk.toggleFlashlight(),
            KeyR: () => atmosphere.strike(),
            KeyO: () => this.#goToPhase(),
            KeyB: () => state.toggle('blackout'),
            KeyK: () => state.toggle('combat'),
            KeyJ: () => state.toggle('entrance'),
            KeyI: () => state.toggle('idle'),
            KeyG: () => state.toggle('curtain'),
            KeyT: () => state.toggle('forms'),
            KeyV: () => state.toggle('minimap'),
            KeyM: () => state.toggle('sound'),
            KeyH: () => state.toggle('hidden'),
            '?': () => state.toggle('help'),
            Escape: () => {
                if (state.get('help')) state.set('help', false)
                else if (camera.mode === 'dron') camera.setMode('orbita')
                else if (state.get('panel')) state.set('panel', false)
            }
        })
        if (state.get('quality') !== 'alta') engine.world.setQuality(levels[state.get('quality')])
        this.#warmUp()
        state.set('mode', camera.mode)
        state.set('view', camera.view)
        ui.ready()
    }

    /**
     * Dibuja un frame mirando al mar bajo la pantalla de carga. WebGL compila cada shader la primera vez
     * que se ve: sin esto, el del mar (y su reflejo) pararía la escena ~1.5 s a mitad del primer viaje.
     */
    #warmUp() {
        const { camera, world, renderer, time, sizes } = this.engine
        const { position, quaternion } = camera.instance
        const saved = [position.clone(), quaternion.clone()]
        position.set(0, 40, 420)
        camera.instance.lookAt(0, 0, 1000)
        world.environment.sea.update(camera.instance, time.elapsed, sizes)
        world.curtain.enabled = true
        renderer.render()
        world.curtain.enabled = false
        position.copy(saved[0])
        quaternion.copy(saved[1])
    }

    /** @param {string} [id]  sin él, la fase siguiente */
    #goToPhase(id) {
        if (!this.started) return
        const { atmosphere } = this.engine.world
        if (!atmosphere.active) return this.ui.toast('El greybox no tiene hora del día')
        const phase = atmosphere.travelTo(id)
        if (phase) this.ui.toast(phase.label)
    }

    /** Un golpe se nota menos cuanto más lejos: a la mitad a 150 m. */
    #felt(position, amount) {
        return amount / (1 + (position.distanceTo(this.camera.instance.position) / 150) ** 2)
    }

    #setMode(mode) {
        if (!this.started) return
        if (mode === 'dron') return this.#followNext()
        if (mode === 'piloto' && this.camera.mode !== mode) this.#takeControl()
        if (!this.camera.setMode(mode)) this.ui.toast('No hay suelo cerca donde caminar')
        this.engine.canvas.focus?.()
    }

    /** El Jaeger deja lo que esté haciendo y pasa a la persona. */
    #takeControl() {
        const { state, ui } = this
        const { combat, pilot } = this.engine.world
        state.set('entrance', false)
        state.set('combat', false)
        combat.reset()
        pilot.start()
        state.set('idle', true)
        ui.toast('Tienes el control de Gipsy Danger')
    }

    /** Vuelve a su sitio: de allí parten el combate y la llegada. */
    #release() {
        if (this.camera.mode === 'piloto') this.camera.setMode('orbita')
        this.engine.world.pilot.home()
    }

    #toggleMode(mode) {
        this.#setMode(this.camera.mode === mode ? 'orbita' : mode)
    }

    #follow(drone) {
        this.camera.follow(drone)
        this.ui.toast(`Siguiendo al ${drone.group.name.toLowerCase()}`)
    }

    #followNext() {
        const { drones } = this.engine.world.environment.searchlights
        if (!drones.length) return this.ui.toast('No hay drones en este modo')
        this.#follow(drones[(drones.indexOf(this.camera.drone) + 1) % drones.length])
    }

    #update() {
        this.camera.clearShake() // el ratón parte de la cámara sin sacudir
        const { world, time } = this.engine
        if (!world.isBuilt) return
        if (!this.started) return this.#start()
        this.picker.update(time.elapsed)
        this.sound.update()
        const { hovered } = this.picker
        if (hovered) this.ui.moveLabel(this.picker.project(hovered.body.position))
        this.#updateMinimap(time.elapsed)
    }

    /** Unas pocas veces por segundo: el ojo no necesita más y contar cuesta CPU. */
    #updateMinimap(elapsed) {
        if (!this.state.get('minimap') || this.state.get('hidden') || elapsed < this.nextCulling) return
        this.nextCulling = elapsed + 1 / data.cullingMap.rate
        const { city, culling } = this.engine.world
        if (this.cullingLayout !== city.layout) this.ui.setCullingPlan(culling.plan) // ciudad nueva o primera vez
        this.cullingLayout = city.layout
        this.ui.updateCulling(culling.read(this.camera.instance))
    }

    dispose() {
        this.engine.time.removeEventListener('tick', this.onTick)
        this.shortcuts?.dispose()
        this.picker?.dispose()
        this.sound?.dispose()
        this.ui.dispose()
    }
}
