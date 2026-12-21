import Engine from '../../core/Engine.js'
import Lighting from './Lighting.js'

/**
 * Environment — orquesta todo lo atmosférico: luces, niebla, cielo, lluvia, reflectores.
 *
 * Fase 2: solo la iluminación neutra del greybox.
 * Próximas fases: niebla (4), Sky (10), Rain (9), Searchlights (10).
 */
export default class Environment {
    constructor() {
        this.engine = new Engine()
        this.scene = this.engine.scene
        this.debug = this.engine.debug

        this.lighting = new Lighting(this.scene)
        this.lighting.setDebug(this.debug.folder('Entorno'))
    }

    update() {}

    dispose() {
        this.lighting.dispose()
    }
}
