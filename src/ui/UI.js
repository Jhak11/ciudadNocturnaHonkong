import './ui.css'
import data from '../config/interaction.js'
import daytime from '../config/daytime.js'
import { levels } from '../config/quality.js'
import CullingMap from './CullingMap.js'

/** Crea un elemento: h('button', { class: 'x', onclick }, 'texto', hijo…) */
const h = (tag, props = {}, ...children) => {
    const node = document.createElement(tag)
    for (const [key, value] of Object.entries(props)) {
        if (key.startsWith('on')) node.addEventListener(key.slice(2), value)
        else if (value !== false && value != null) node.setAttribute(key, value === true ? '' : value)
    }
    node.append(...children.filter((c) => c != null))
    return node
}
const key = (text) => (text ? h('kbd', { 'aria-hidden': 'true' }, text) : null)

/**
 * UI — la interfaz sobre la escena (docs/PLAN_INTERACCION_UI.md, sección 3).
 *
 * No conoce Three.js: lee SceneState y avisa con `actions`. Cada zona se actualiza cuando cambia su
 * dato, no en cada frame; solo la etiqueta de un objeto se mueve con él.
 */
export default class UI {
    /** @param {SceneState} state  @param {{ travel, mode, bolt, hour, phase }} actions */
    constructor(state, actions) {
        this.state = state
        this.actions = actions
        this.locked = false
        this.root = h('div', { class: 'ui', 'data-loading': true }, this.#status(), this.#corner(), this.#panel(), this.#minimap(), this.#dock(), this.#curtain(), this.#toasts(), this.#label(), this.#help(), h('div', { class: 'ui-crosshair', 'aria-hidden': 'true' }))
        document.body.append(this.root)
        this.onChange = () => this.#render()
        state.addEventListener('change', this.onChange)
        // Un botón con el foco se pulsaría con Espacio, que a pie es saltar
        this.root.addEventListener('click', (e) => e.detail > 0 && e.target.closest('button')?.blur())
        // Tras 4 s sin mover el ratón, la interfaz se atenúa
        this.onActivity = () => {
            this.root.classList.remove('is-idle')
            clearTimeout(this.idle)
            this.idle = setTimeout(() => this.root.classList.add('is-idle'), 4000)
        }
        for (const type of ['pointermove', 'pointerdown', 'keydown']) window.addEventListener(type, this.onActivity, { passive: true })
        this.#render()
    }

    // ── Zonas ─────────────────────────────────────────────────────────

    #status() {
        this.weatherText = h('strong')
        this.timeText = h('span')
        this.detailText = h('span')
        return h('div', { class: 'ui-status', role: 'status' }, this.weatherText, this.timeText, this.detailText)
    }

    #corner() {
        const toggle = (name) => () => this.state.toggle(name)
        this.buttons = {
            sound: h('button', { onclick: toggle('sound') }, 'Sonido', key('M')),
            curtain: h('button', { onclick: toggle('curtain') }, 'Comparar', key('G')),
            panel: h('button', { onclick: toggle('panel'), 'aria-controls': 'ui-panel' }, 'Ambiente'),
            help: h('button', { onclick: toggle('help') }, 'Ayuda', key('?'))
        }
        return h('div', { class: 'ui-corner' }, ...Object.values(this.buttons))
    }

    #panel() {
        this.clock = h('output', { for: 'ui-hour', class: 'ui-clock' })
        this.hour = h('input', { type: 'range', min: 0, max: 23.95, step: 0.05, id: 'ui-hour', oninput: (e) => this.actions.hour(Number(e.target.value)) })
        this.cycleButton = h('button', { onclick: () => this.state.toggle('cycle') })
        this.nextPhaseButton = h('button', { onclick: () => this.actions.phase() }, 'Siguiente', key('O'))
        this.phaseButtons = daytime.shortcuts.map(({ id, label }) => h('button', { 'data-name': id, onclick: () => this.actions.phase(id) }, label))
        this.speedButtons = daytime.speeds.map((minutes) => h('button', { 'data-name': minutes, onclick: () => this.state.set('dayMinutes', minutes) }, `${minutes} min`))
        this.weatherButtons = Object.entries(data.weather).map(([name, { label }]) => h('button', { 'data-name': name, onclick: () => this.state.set('weather', name) }, label))
        this.qualityButtons = Object.entries(levels).map(([name, { label }]) => h('button', { 'data-name': name, onclick: () => this.state.set('quality', name) }, label))
        this.formButtons = [[false, 'Antes'], [true, 'Después']].map(([on, label]) => h('button', { onclick: () => this.state.set('forms', on) }, label, on ? key('T') : null))
        this.outlinesButton = h('button', { onclick: () => this.state.toggle('outlines') }, 'Luces de contorno')
        this.blackoutButton = h('button', { onclick: () => this.state.toggle('blackout') }, 'Apagón', key('B'))
        this.combatButton = h('button', { onclick: () => this.state.toggle('combat') }, 'Combate', key('K'))
        this.entranceButton = h('button', { onclick: () => this.state.toggle('entrance') }, 'Ver caminar', key('J'))
        this.idleButton = h('button', { onclick: () => this.state.toggle('idle') }, 'Animar Kaiju', key('I'))
        this.minimapButton = h('button', { onclick: () => this.state.toggle('minimap') }, 'Qué ve la cámara', key('V'))
        this.effectButtons = Object.entries(data.effects).map(([name, { label }]) => h('button', { 'data-name': name, onclick: () => this.state.toggle(`fx-${name}`) }, label))
        this.volume = h('input', { type: 'range', min: 0, max: 1, step: 0.05, id: 'ui-volume', oninput: (e) => this.#setVolume(Number(e.target.value)) })
        // No enciende el sonido: ajusta la música aunque aún no suene
        this.musicVolume = h('input', { type: 'range', min: 0, max: 1, step: 0.05, id: 'ui-music', oninput: (e) => this.state.set('musicVolume', Number(e.target.value)) })
        return h(
            'section',
            { class: 'ui-panel', id: 'ui-panel', 'aria-label': 'Ambiente' },
            h('h2', {}, h('label', { for: 'ui-hour' }, 'Hora del día')),
            this.clock,
            this.hour,
            h('div', { class: 'ui-grid' }, this.cycleButton, this.nextPhaseButton, ...this.phaseButtons),
            h('h2', { id: 'ui-speed' }, 'Un día dura'),
            h('div', { class: 'ui-grid is-three', role: 'group', 'aria-labelledby': 'ui-speed' }, ...this.speedButtons),
            h('h2', {}, 'Clima'),
            h('div', { class: 'ui-grid' }, ...this.weatherButtons),
            h('h2', {}, 'Edificios'),
            h('div', { class: 'ui-grid', role: 'group', 'aria-label': 'Forma de los edificios' }, ...this.formButtons),
            h('div', { class: 'ui-grid is-one' }, this.outlinesButton),
            h('h2', {}, 'Sucesos'),
            h('div', { class: 'ui-grid' }, h('button', { onclick: () => this.actions.bolt() }, 'Relámpago', key('R')), this.blackoutButton, this.combatButton, this.entranceButton, this.idleButton),
            h('h2', { id: 'ui-without' }, 'Ver sin…'),
            h('div', { class: 'ui-grid', role: 'group', 'aria-labelledby': 'ui-without' }, ...this.effectButtons),
            h('h2', {}, 'Cómo se dibuja'),
            h('div', { class: 'ui-grid is-one' }, this.minimapButton),
            h('h2', { id: 'ui-quality' }, 'Calidad gráfica'),
            h('div', { class: 'ui-grid is-three', role: 'group', 'aria-labelledby': 'ui-quality' }, ...this.qualityButtons),
            h('h2', {}, h('label', { for: 'ui-volume' }, 'Volumen de ambiente y efectos')),
            this.volume,
            h('h2', {}, h('label', { for: 'ui-music' }, 'Volumen de la música')),
            this.musicVolume
        )
    }

    /** Frustum culling en directo: planta de la ciudad, cono de la cámara y recuento. */
    #minimap() {
        const { colors } = data.cullingMap
        const canvas = h('canvas', { role: 'img', 'aria-label': 'Planta de la ciudad con el cono de visión de la cámara' })
        this.cullingMap = new CullingMap(canvas, data.cullingMap)
        this.cullingCounts = {}
        const row = (name, text) => h('div', { style: `--punto: ${colors[name]}` }, h('dt', {}, text), (this.cullingCounts[name] = h('dd')))
        this.cullingTotal = h('p')
        return (this.minimap = h(
            'section',
            { class: 'ui-minimap', 'aria-label': 'Qué ve la cámara', hidden: true },
            canvas,
            h('dl', {}, row('drawn', 'Se dibuja'), row('far', 'En el cono, pero lejos'), row('outside', 'Fuera del cono')),
            this.cullingTotal,
            h('p', {}, 'Un punto verde fuera del cono: se dibuja porque otra parte de su grupo sí se ve.')
        ))
    }

    /** @param {object} plan  CullingProbe.plan */
    setCullingPlan(plan) {
        this.cullingMap.setPlan(plan)
    }

    /** @param {object} view  CullingProbe.read() */
    updateCulling(view) {
        this.cullingMap.draw(view)
        const { stats } = view
        for (const [name, node] of Object.entries(this.cullingCounts)) node.textContent = stats[name].toLocaleString('es')
        const share = stats.totalTriangles ? Math.round((1 - stats.triangles / stats.totalTriangles) * 100) : 0
        this.cullingTotal.textContent = `Mobiliario: ${share} % de los triángulos ahorrado · ${stats.drawCalls} draw calls`
    }

    /** Mover el volumen con el sonido apagado lo enciende: es lo que se espera de un control de volumen. */
    #setVolume(value) {
        this.state.set('volume', value)
        if (value > 0) this.state.set('sound', true)
    }

    #dock() {
        this.helpText = h('p', { class: 'ui-hint' })
        this.viewButtons = data.views.map(({ preset, label }, i) => h('button', { 'data-name': preset, onclick: () => this.actions.travel(preset) }, label, key(i + 1)))
        this.modeButtons = Object.entries(data.modes).map(([name, { label, key: k }]) => h('button', { 'data-name': name, onclick: () => this.actions.mode(name) }, label, key(k)))
        return h(
            'div',
            { class: 'ui-dock' },
            this.helpText,
            h('nav', { class: 'ui-views', 'aria-label': 'Vistas' }, ...this.viewButtons),
            h('div', { class: 'ui-modes', role: 'group', 'aria-label': 'Modo de cámara' }, ...this.modeButtons)
        )
    }

    /** Línea que separa el greybox de la noche. Se arrastra, o se mueve con las flechas si tiene el foco. */
    #curtain() {
        const move = (value) => this.state.set('split', Math.min(0.98, Math.max(0.02, value)))
        this.handle = h('div', {
            class: 'ui-curtain-handle', role: 'slider', tabindex: 0, 'aria-label': 'Límite entre greybox y noche', 'aria-valuemin': 0, 'aria-valuemax': 100,
            onpointerdown: (e) => this.handle.setPointerCapture(e.pointerId),
            onpointermove: (e) => this.handle.hasPointerCapture(e.pointerId) && move(e.clientX / window.innerWidth),
            onkeydown: (e) => {
                const step = { ArrowLeft: -0.02, ArrowRight: 0.02 }[e.key]
                if (!step) return
                e.preventDefault()
                e.stopPropagation() // que no mueva también a la persona
                move(this.state.get('split') + step)
            }
        })
        return (this.curtain = h('div', { class: 'ui-curtain', hidden: true }, h('span', {}, 'Greybox'), this.handle, h('span', {}, 'Noche')))
    }

    #toasts() {
        return (this.toastArea = h('div', { class: 'ui-toasts', 'aria-live': 'polite' }))
    }

    #label() {
        this.labelTitle = h('strong')
        this.labelAction = h('span')
        return (this.label = h('div', { class: 'ui-label', hidden: true }, this.labelTitle, this.labelAction))
    }

    #help() {
        const rows = (list) => h('dl', {}, ...list.flatMap(([k, text]) => [h('dt', {}, key(k)), h('dd', {}, text)]))
        const modes = Object.values(data.modes).flatMap(({ label, help }) => [h('h3', {}, label), h('p', {}, help)])
        this.closeHelp = h('button', { onclick: () => this.state.set('help', false) }, 'Cerrar', key('Esc'))
        return (this.helpBox = h(
            'section',
            { class: 'ui-help', role: 'dialog', 'aria-label': 'Ayuda', hidden: true },
            h('h2', {}, 'Cómo explorar la ciudad'),
            h('div', { class: 'ui-columns' }, h('div', {}, ...modes), rows([['1–9', 'Viajar a una vista'], ['P', 'Bajar a caminar'], ['F', 'Vuelo libre'], ['C', 'Manejar al Jaeger'], ['N', 'Seguir al siguiente dron'], ['O', 'Siguiente fase del día'], ['R', 'Relámpago'], ['B', 'Apagón'], ['K', 'Combate'], ['J', 'Ver caminar al Jaeger'], ['I', 'Animar al Kaiju'], ['G', 'Comparar greybox y noche'], ['V', 'Ver qué dibuja la cámara'], ['T', 'Edificios: antes y después'], ['M', 'Sonido'], ['H', 'Ocultar la interfaz']])),
            this.closeHelp
        ))
    }

    // ── Actualización ─────────────────────────────────────────────────

    #render() {
        const s = this.state.values
        const press = (button, on) => button.setAttribute('aria-pressed', String(Boolean(on)))
        this.root.classList.toggle('is-hidden', s.hidden)
        this.root.dataset.mode = s.mode
        this.root.dataset.locked = this.locked
        this.root.classList.toggle('has-panel', s.panel)
        press(this.buttons.sound, s.sound)
        press(this.buttons.help, s.help)
        press(this.buttons.curtain, s.curtain)
        this.effectButtons.forEach((b) => press(b, !s[`fx-${b.dataset.name}`]))
        this.curtain.hidden = !s.curtain
        this.minimap.hidden = !s.minimap
        press(this.minimapButton, s.minimap)
        press(this.cycleButton, s.cycle)
        this.cycleButton.textContent = s.cycle ? 'Detener' : 'Avanzar'
        this.speedButtons.forEach((b) => press(b, Number(b.dataset.name) === s.dayMinutes))
        this.curtain.style.left = `${s.split * 100}%`
        this.handle.setAttribute('aria-valuenow', Math.round(s.split * 100))
        this.buttons.panel.setAttribute('aria-expanded', String(s.panel))
        this.weatherButtons.forEach((b) => press(b, b.dataset.name === s.weather))
        this.qualityButtons.forEach((b) => press(b, b.dataset.name === s.quality))
        this.viewButtons.forEach((b) => press(b, b.dataset.name === s.view))
        this.modeButtons.forEach((b) => press(b, b.dataset.name === s.mode))
        this.formButtons.forEach((b, i) => press(b, s.forms === Boolean(i)))
        press(this.outlinesButton, s.outlines)
        press(this.blackoutButton, s.blackout)
        press(this.combatButton, s.combat)
        press(this.entranceButton, s.entrance)
        press(this.idleButton, s.idle)
        this.volume.value = s.volume
        this.musicVolume.value = s.musicVolume

        const { windX, windZ } = data.weather[s.weather].values
        this.weatherText.textContent = data.weather[s.weather].label
        this.detailText.textContent = [`viento ${Math.round(Math.hypot(windX, windZ) * 3.6)} km/h`, s.blackout && 'sin luz', s.combat && 'combate en la avenida', s.entrance && 'el Jaeger se acerca', ...Object.entries(data.effects).map(([name, { label }]) => !s[`fx-${name}`] && `sin ${label.toLowerCase()}`)].filter(Boolean).join(' · ')

        const needsLock = !this.locked && (['vuelo', 'caminar', 'piloto'].includes(s.mode))
        const speed = s.mode === 'vuelo' && this.speed ? `${Math.round(this.speed)} m/s · ` : ''
        this.helpText.textContent = needsLock ? 'Haz clic en la escena para mirar con el ratón' : speed + data.modes[s.mode].help

        const wasOpen = !this.helpBox.hidden
        this.helpBox.hidden = !s.help
        if (s.help && !wasOpen) this.closeHelp.focus()
    }

    ready() {
        delete this.root.dataset.loading
        const cover = document.querySelector('.carga')
        cover?.classList.add('is-done')
        cover?.addEventListener('transitionend', () => cover.remove(), { once: true })
        this.onActivity()
    }

    /** Solo el reloj: con el día en marcha llega varias veces por segundo. */
    setTime(hour, phase) {
        const minutes = Math.round(hour * 60) % 1440
        const text = `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')} · ${phase.label}`
        if (this.clock.textContent === text) return
        this.clock.textContent = this.timeText.textContent = text
        this.hour.value = hour
        this.phaseButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.name === phase.id)))
    }

    setSpeed(speed) {
        this.speed = speed
        this.#render()
    }

    setLocked(locked) {
        this.locked = locked
        this.#render()
    }

    /** Aviso de lo que acaba de pasar. Como mucho dos a la vez. */
    toast(text, action = null, duration = action ? 6000 : 3000) {
        const node = h('div', { class: 'ui-toast' }, text, action && h('button', { onclick: () => (action.run(), node.remove()) }, action.label))
        while (this.toastArea.children.length > 1) this.toastArea.firstChild.remove()
        this.toastArea.append(node)
        setTimeout(() => node.remove(), duration)
    }

    setLabel(info) {
        this.label.hidden = !info
        if (!info) return
        this.labelTitle.textContent = info.title
        this.labelAction.textContent = info.action
    }

    moveLabel(point) {
        if (point) this.label.style.transform = `translate(${Math.round(point.x)}px, ${Math.round(point.y)}px)`
    }

    dispose() {
        clearTimeout(this.idle)
        for (const type of ['pointermove', 'pointerdown', 'keydown']) window.removeEventListener(type, this.onActivity)
        this.state.removeEventListener('change', this.onChange)
        this.root.remove()
    }
}
