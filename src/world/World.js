import Engine from '../core/Engine.js'
import Environment from './environment/Environment.js'
import City from './city/City.js'
import EntityProxy from './entities/EntityProxy.js'
import ScaleReferences from './helpers/ScaleReferences.js'
import config from '../config/config.js'

/**
 * World — compone todo lo que vive en la escena.
 *
 * Espera a que Resources termine ('ready') antes de construir,
 * porque más adelante los objetos usarán modelos y texturas cargados.
 *
 * Fase 2 (greybox): entorno neutro + ciudad de cajas + proxies + referencias de escala.
 */
export default class World {
    constructor() {
        this.engine = new Engine()
        this.scene = this.engine.scene
        this.resources = this.engine.resources
        this.debug = this.engine.debug
        this.isBuilt = false

        this.resources.on('ready', () => this.#build())
    }

    #build() {
        this.environment = new Environment()
        this.city = new City()

        // Proxies de los modelos que llegarán desde Blender
        this.proxies = Object.entries(config.entities).map(([key, params]) => {
            const proxy = new EntityProxy(params, config.greybox[key])
            proxy.setDebug(this.debug.folder(params.label)?.close())
            this.scene.add(proxy.group)
            return proxy
        })

        this.scaleReferences = new ScaleReferences(this.scene, this.city.layout.bounds)
        this.scaleReferences.setDebug(this.debug.folder('Escala'))

        this.isBuilt = true
    }

    update(delta, elapsed) {
        if (!this.isBuilt) return
        this.environment.update(delta, elapsed)
    }

    dispose() {
        if (!this.isBuilt) return
        this.scaleReferences.dispose()
        this.proxies.forEach((p) => p.dispose())
        this.city.dispose()
        this.environment.dispose()
    }
}
