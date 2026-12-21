import GUI from 'lil-gui'
import Stats from 'three/addons/libs/stats.module.js'

/**
 * Debug — herramientas de ajuste en vivo.
 *
 * Solo se activa si la URL termina en #debug, así la versión final
 * queda limpia sin tocar el código.
 *
 *   if (debug.active) debug.ui.addFolder('Ciudad')
 */
export default class Debug {
    constructor() {
        this.active = window.location.hash === '#debug'

        if (this.active) {
            this.ui = new GUI({ title: 'Debug', width: 300 })

            this.stats = new Stats()
            this.stats.showPanel(0) // 0: FPS, 1: ms por frame, 2: memoria
            document.body.appendChild(this.stats.dom)
        }
    }

    /** Crea (o devuelve) una carpeta de la GUI. Devuelve null si debug está inactivo. */
    folder(name) {
        if (!this.active) return null
        return this.ui.folders.find((f) => f._title === name) ?? this.ui.addFolder(name)
    }

    begin() {
        this.stats?.begin()
    }

    end() {
        this.stats?.end()
    }

    dispose() {
        this.ui?.destroy()
        this.stats?.dom.remove()
    }
}
