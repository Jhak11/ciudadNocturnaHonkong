import * as THREE from 'three'
import Engine from '../../core/Engine.js'
import Random from '../../utils/Random.js'
import CityLayout from './CityLayout.js'
import Street from './Street.js'
import Skyscraper from './Skyscraper.js'
import config from '../../config/config.js'

/**
 * City — orquesta la ciudad.
 *
 *   1. CityLayout calcula los datos (dónde y de qué tamaño)
 *   2. Street crea el suelo y las aceras
 *   3. Un Skyscraper por cada edificio del layout
 *
 * Todo cuelga de `this.group`: para regenerar basta con destruir el
 * grupo y volver a construir. Los parámetros se copian de config para
 * que la GUI pueda modificarlos sin alterar los valores originales.
 */
export default class City {
    constructor() {
        this.engine = new Engine()
        this.scene = this.engine.scene
        this.debug = this.engine.debug

        this.params = structuredClone(config.city)
        this.#createMaterials()
        this.build()
        this.#setDebug()
    }

    /** Materiales compartidos: pocos materiales = menos cambios de estado en la GPU. */
    #createMaterials() {
        const c = config.greybox
        const standard = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0 })

        this.materials = {
            ground: standard(c.ground),
            sidewalk: standard(c.sidewalk),
            roadLine: new THREE.MeshBasicMaterial({ color: c.roadLine }),
            landmark: standard(c.landmark),
            // Varios tonos de gris: así se distinguen edificios vecinos de la misma altura
            buildings: c.buildings.map(standard)
        }
    }

    build() {
        const random = new Random(this.params.seed)

        // Los proxies de los modelos futuros reservan su espacio en la ciudad.
        const clearings = Object.values(config.entities).map((e) => ({
            x: e.position[0],
            z: e.position[2],
            radius: e.clearance
        }))

        this.layout = new CityLayout(this.params, random, clearings).generate()

        this.group = new THREE.Group()
        this.group.name = 'Ciudad'

        this.street = new Street(this.layout, this.params, this.materials)
        this.group.add(this.street.group)

        this.buildings = this.layout.buildings.map((data) => {
            const material = data.landmark ? this.materials.landmark : random.pick(this.materials.buildings)
            const building = new Skyscraper(data, material)
            this.group.add(building.mesh)
            return building
        })

        this.scene.add(this.group)
        // Se actualiza el mismo objeto (no se reemplaza) para que la GUI con .listen() lo siga viendo.
        this.stats ??= {}
        this.stats.edificios = this.buildings.length
        this.stats.manzanas = this.layout.blocks.length
    }

    /** Destruye la ciudad actual y genera otra con los parámetros actuales. */
    rebuild() {
        this.#clear()
        this.build()
    }

    #clear() {
        this.street?.dispose()
        this.group?.removeFromParent()
        this.buildings = []
    }

    #setDebug() {
        const folder = this.debug.folder('Ciudad')
        if (!folder) return

        const p = this.params
        const rebuild = () => this.rebuild()

        const seedController = folder.add(p, 'seed', 0, 99999, 1).name('Semilla').onFinishChange(rebuild)
        const randomSeed = () => {
            p.seed = Math.floor(Math.random() * 99999)
            seedController.updateDisplay()
            rebuild()
        }
        folder.add({ randomSeed }, 'randomSeed').name('Semilla aleatoria')
        folder.add(p, 'blocksX', 1, 8, 1).name('Manzanas a cada lado').onFinishChange(rebuild)
        folder.add(p, 'blocksZ', 1, 24, 1).name('Manzanas en avenida').onFinishChange(rebuild)
        folder.add(p.avenue, 'width', 12, 60, 1).name('Ancho avenida (m)').onFinishChange(rebuild)
        folder.add(p.street, 'width', 6, 30, 1).name('Ancho calles (m)').onFinishChange(rebuild)

        const heights = folder.addFolder('Alturas').close()
        heights.add(p.height, 'min', 5, 100, 1).name('Mínima (m)').onFinishChange(rebuild)
        heights.add(p.height, 'max', 30, 400, 1).name('Máxima (m)').onFinishChange(rebuild)
        heights.add(p.height, 'falloff', 0, 1, 0.01).name('Caída hacia afuera').onFinishChange(rebuild)
        heights.add(p.height, 'variation', 0, 1, 0.01).name('Variación').onFinishChange(rebuild)
        heights.add(p.height, 'towerChance', 0, 1, 0.01).name('Prob. torre').onFinishChange(rebuild)

        const lots = folder.addFolder('Lotes').close()
        lots.add(p.lot, 'minSize', 8, 60, 1).name('Tamaño mínimo (m)').onFinishChange(rebuild)
        lots.add(p.lot, 'gap', 0, 10, 0.5).name('Separación (m)').onFinishChange(rebuild)
        lots.add(p.lot, 'fill', 0.3, 1, 0.01).name('Ocupación').onFinishChange(rebuild)

        folder.add(this.stats, 'edificios').name('Edificios').disable().listen()
    }

    dispose() {
        this.#clear()
        Skyscraper.disposeShared()
        Object.values(this.materials)
            .flat()
            .forEach((m) => m.dispose())
    }
}
