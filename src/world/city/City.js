import * as THREE from 'three'
import Engine from '../../core/Engine.js'
import CityPlanner from './layout/CityPlanner.js'
import Street from './Street.js'
import Avenue from './Avenue.js'
import Building from './Building.js'
import BuildingInstances from './BuildingInstances.js'
import config from '../../config/config.js'
import cityPlan from '../../config/cityPlan.js'

/**
 * City — convierte el plan de datos (CityPlanner) en objetos 3D.
 *
 *   1. CityPlanner genera los datos de las 3 zonas (hero, media, horizonte)
 *   2. Camera-first: THREE.Frustum descarta lo que la cámara hero no ve
 *   3. Street (suelo y aceras) + Avenue (sección transversal) + edificios visibles
 *
 * Edificios (Fase 3): por defecto, todas las masas en UN InstancedMesh (BuildingInstances).
 * Con `?instancing=0` o desde la GUI se vuelve a un mesh por masa (Building), para comparar.
 *
 * Los parámetros se copian de cityPlan para que la GUI los cambie sin
 * tocar los originales; `rebuild()` regenera todo.
 */
export default class City {
    constructor() {
        this.engine = new Engine()
        this.scene = this.engine.scene
        this.debug = this.engine.debug

        this.params = structuredClone(cityPlan)
        this.colorMode = 'masas'
        const url = new URLSearchParams(window.location.search)
        this.instanced = url.get('instancing') !== '0'
        if (url.get('culling') === '0') this.params.cameraCulling.enabled = false // ciudad completa (pruebas de carga)
        this.stats = { hero: 0, mid: 0, skyline: 0, masas: 0, descartados: 0 }

        this.#createMaterials()
        this.build()
        this.#setDebug()
    }

    /** Pocos materiales compartidos: menos cambios de estado en la GPU. */
    #createMaterials() {
        const c = config.greybox
        const standard = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.9 })
        const mapOf = (colors) => Object.fromEntries(Object.entries(colors).map(([k, v]) => [k, standard(v)]))

        this.materials = {
            ground: standard(c.ground),
            sidewalk: standard(c.sidewalk),
            median: standard(c.median),
            tramLane: standard(c.tramLane),
            trackBed: standard(c.trackBed),
            railing: standard(c.railing),
            rail: new THREE.MeshStandardMaterial({ color: c.rail, roughness: 0.4, metalness: 0.8 }),
            tramStop: standard(c.tramStop),
            roadLine: new THREE.MeshBasicMaterial({ color: c.roadLine }),
            roles: mapOf(c.roles),
            zones: mapOf(c.zones)
        }

        // Para el modo instanciado: un color por instancia en vez de un material por rol/zona.
        // THREE.Color convierte el hex (sRGB) al espacio lineal en el que calculan los shaders.
        const colorsOf = (colors) => Object.fromEntries(Object.entries(colors).map(([k, v]) => [k, new THREE.Color(v)]))
        this.colors = { roles: colorsOf(c.roles), zones: colorsOf(c.zones) }
    }

    #materialFor = (mass, spec) =>
        this.colorMode === 'masas' ? this.materials.roles[mass.role] : this.materials.zones[spec.zone]

    #colorFor = (mass, spec) => (this.colorMode === 'masas' ? this.colors.roles[mass.role] : this.colors.zones[spec.zone])

    /** Cámara hero (la del camera match) como datos para el planner. */
    #heroCamera() {
        const preset = config.camera.presets.hero
        return { position: preset.position, target: preset.target, fov: preset.fov, aspect: 16 / 9 }
    }

    /**
     * Frustum de la cámara hero, ampliado por fovScale.
     * THREE.Frustum = los 6 planos de la pirámide de visión; intersectsBox()
     * dice si una caja queda (aunque sea en parte) dentro.
     */
    #heroFrustum() {
        const hero = this.#heroCamera()
        const s = this.params.cameraCulling.fovScale
        const camera = new THREE.PerspectiveCamera(hero.fov * s, hero.aspect * s, 0.5, config.camera.far)
        camera.position.set(...hero.position)
        camera.lookAt(...hero.target)
        camera.updateMatrixWorld()
        const matrix = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
        return new THREE.Frustum().setFromProjectionMatrix(matrix)
    }

    build() {
        this.layout = new CityPlanner(this.params, this.#heroCamera()).generate()

        const culling = this.params.cameraCulling.enabled
        const frustum = this.#heroFrustum()
        const box = new THREE.Box3()
        const isVisible = (spec) => !culling || frustum.intersectsBox(Building.boundsOf(spec, box))
        const blockVisible = (block) =>
            !culling || frustum.intersectsBox(box.set(new THREE.Vector3(block.rect[0], 0, block.rect[1]), new THREE.Vector3(block.rect[2], 1, block.rect[3])))

        this.group = new THREE.Group()
        this.group.name = 'Ciudad'

        this.street = new Street(this.layout, this.materials, blockVisible, this.instanced)
        this.group.add(this.street.group)

        this.avenue = new Avenue(this.layout, this.materials)
        this.group.add(this.avenue.group)

        const visible = this.layout.buildings.filter(isVisible)
        if (this.instanced) {
            this.instances = new BuildingInstances(visible, this.#colorFor)
            this.group.add(this.instances.mesh)
        } else {
            this.buildings = visible.map((spec) => {
                const building = new Building(spec, this.#materialFor)
                this.group.add(building.group)
                return building
            })
        }

        this.scene.add(this.group)

        // Se actualiza el mismo objeto (no se reemplaza) para que la GUI con .listen() lo siga viendo
        for (const zone of ['hero', 'mid', 'skyline']) this.stats[zone] = visible.filter((b) => b.zone === zone).length
        this.stats.masas = visible.reduce((n, b) => n + b.masses.length, 0)
        this.stats.descartados = this.layout.buildings.length - visible.length
    }

    rebuild() {
        this.#clear()
        this.build()
    }

    /** Cambia el material de cada masa según el modo ('masas' o 'zonas'). */
    setColorMode(mode) {
        this.colorMode = mode
        this.instances?.setColors(this.#colorFor)
        for (const building of this.buildings) {
            building.group.children.forEach((mesh, i) => {
                mesh.material = this.#materialFor(building.spec.masses[i], building.spec)
            })
        }
    }

    #clear() {
        this.street?.dispose()
        this.avenue?.dispose()
        this.instances?.dispose()
        this.group?.removeFromParent()
        this.instances = null
        this.buildings = []
    }

    #setDebug() {
        const folder = this.debug.folder('Ciudad')
        if (!folder) return
        const p = this.params
        const rebuild = () => this.rebuild()

        const seed = folder.add(p, 'seed', 0, 9999, 1).name('Semilla').onFinishChange(rebuild)
        const randomSeed = () => {
            p.seed = Math.floor(Math.random() * 9999)
            seed.updateDisplay()
            rebuild()
        }
        folder.add({ randomSeed }, 'randomSeed').name('Semilla aleatoria')
        folder
            .add(this, 'colorMode', ['masas', 'zonas'])
            .name('Colorear por')
            .onChange((mode) => this.setColorMode(mode))
        folder.add(this, 'instanced').name('Instanciado (Fase 3)').onChange(rebuild)
        folder.add(p.cameraCulling, 'enabled').name('Solo lo que ve la cámara hero').onChange(rebuild)
        folder.add(p.cameraCulling, 'fovScale', 1, 2, 0.05).name('Margen del encuadre').onFinishChange(rebuild)

        const mid = folder.addFolder('Zona media').close()
        p.midground.heightBands.forEach((band, i) => {
            mid.add(band, '1', 10, 300, 1).name(`Altura máx. anillo ${i}`).onFinishChange(rebuild)
        })
        mid.add(p.midground, 'towerChance', 0, 1, 0.01).name('Prob. torre').onFinishChange(rebuild)

        const sky = folder.addFolder('Horizonte').close()
        sky.add(p.skyline, 'count', 0, 150, 1).name('Cantidad').onFinishChange(rebuild)
        sky.add(p.skyline.height, '1', 100, 600, 1).name('Altura máx.').onFinishChange(rebuild)

        const info = folder.addFolder('Conteo')
        for (const key of Object.keys(this.stats)) info.add(this.stats, key).disable().listen()
    }

    dispose() {
        this.#clear()
        Building.disposeShared()
        const { roles, zones, ...rest } = this.materials
        ;[...Object.values(rest), ...Object.values(roles), ...Object.values(zones)].forEach((m) => m.dispose())
    }
}
