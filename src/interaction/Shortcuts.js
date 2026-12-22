import FlyNavigation from '../core/FlyNavigation.js'

/** Shortcuts — todas las teclas de la interfaz. Las de movimiento son de cada modo de navegación. */
export default class Shortcuts {
    /** @param {Object<string, () => void>} actions  KeyboardEvent.code → acción ('?' va por carácter) */
    constructor(actions) {
        this.onKeyDown = (event) => {
            if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || FlyNavigation.isTyping(event)) return
            const action = event.key === '?' ? actions['?'] : actions[event.code]
            action?.()
        }
        window.addEventListener('keydown', this.onKeyDown)
    }

    dispose() {
        window.removeEventListener('keydown', this.onKeyDown)
    }
}
