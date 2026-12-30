import Engine from '../core/Engine.js'
import Environment from './environment/Environment.js'
import City from './city/City.js'
import Entity from './entities/Entity.js'
import ScaleReferences from './helpers/ScaleReferences.js'
import CullingProbe from './helpers/CullingProbe.js'
import Reflections from './environment/Reflections.js'
import Atmosphere from './Atmosphere.js'
import WalkMap from './WalkMap.js'
import fight from '../config/fight.js'
import Sparks from './effects/Sparks.js'
import Combat from './entities/Combat.js'
import Entrance from './entities/Entrance.js'
import Pilot from './entities/Pilot.js'
import GreyboxCurtain from '../postprocessing/GreyboxCurtain.js'
import config from '../config/config.js'
import { levels } from '../config/quality.js'

/**
 * World — compone todo lo que vive en la escena.
 *
 * Espera a que Resources termine ('ready') antes de construir,
 * porque más adelante los objetos usarán modelos y texturas cargados.
 *
 * Fase 2 (greybox): entorno neutro + ciudad en 3 zonas + proxies + referencias de escala.
 * Fase 4: "looks" (config.looks): greybox o noche, aplicados a renderer, entorno y ciudad.
 *         `?look=greybox` conserva el aspecto de la Fase 2.
 * Fase 6: el environment map (Reflections) se captura con la ciudad ya construida y
 *         se vuelve a capturar al reconstruirla o al cambiar de look.
 */
export default class World {
    constructor() {
        this.engine = new Engine()
        this.scene = this.engine.scene
        this.resources = this.engine.resources
        this.debug = this.engine.debug
        this.isBuilt = false
        this.quality = levels.alta

        this.resources.addEventListener('ready', () => this.#build())
    }

    #build() {
        this.environment = new Environment()
        this.city = new City()
        // Las farolas las crea la ciudad y las luces reales las gestiona el entorno
        this.environment.lighting.setLamps(this.city.streetscape.lamps)
        // Los drones de los reflectores siguen a las entidades (también si se mueven desde la GUI)
        this.environment.searchlights.setTargets(this.city.params.entities)
        this.environment.searchlights.setBuildings(this.city.layout.buildings) // cortan la luz; los drones los sobrevuelan
        this.#setSeaCoast()
        this.city.addEventListener('build', ({ lamps }) => {
            this.#setSeaCoast()
            this.environment.lighting.setLamps(lamps)
            this.environment.searchlights.setTargets(this.city.params.entities)
            this.environment.searchlights.setBuildings(this.city.layout.buildings)
            this.#setRainLights()
            this.#setWalkMap()
            this.pilot.setCity(this.city.layout)
            this.atmosphere.apply()
            this.#captureReflections()
        })

        // Personajes: el .glb si está en public/models; si no, su volumen. Al moverlos desde la GUI, la
        // ciudad se regenera para despejar su nuevo espacio (clearance).
        // ?proxies=0 los oculta (útil para comparar con las referencias sin personajes).
        const showEntities = new URLSearchParams(window.location.search).get('proxies') !== '0'
        this.entities = Object.entries(this.city.params.entities).map(([name, params]) => {
            const entity = new Entity(name, params, config.greybox[name], this.resources.items[params.model?.source])
            entity.group.visible = showEntities
            entity.group.traverse((object) => (object.castShadow = object.isMesh))
            entity.setDebug(this.debug.folder(params.label)?.close(), (position) => {
                params.position = position
                this.city.rebuild()
            })
            this.scene.add(entity.group)
            if (entity.light) this.scene.add(entity.light)
            return entity
        })
        // Los cuerpos cortan los haces de los drones: basta con su volumen
        this.environment.searchlights.setOccluders(this.entities.map((e) => e.proxy.body))

        this.scaleReferences = new ScaleReferences(this.scene, this.city.layout.bounds)
        this.scaleReferences.setDebug(this.debug.folder('Escala')?.close())

        // Copia de los looks: la GUI los modifica sin tocar config
        this.looks = structuredClone(config.looks)
        const url = new URLSearchParams(window.location.search)
        const requested = url.get('look')
        this.lookName = this.looks[requested] ? requested : this.looks.default
        // Apagar efectos sueltos (comparar coste o aspecto): ?rain=0, ?searchlights=0, ?clouds=0, ?bloom=0, ?sea=0
        for (const effect of ['rain', 'searchlights', 'clouds', 'bloom', 'sea'])
            if (url.get(effect) === '0') Object.values(this.looks).forEach((look) => typeof look === 'object' && (look[effect] = null))
        this.reflections = new Reflections(this.engine.renderer.instance, this.scene)
        this.atmosphere = new Atmosphere(this)
        // Al asentarse el clima o el apagón, el suelo mojado debe reflejar la escena nueva
        this.atmosphere.addEventListener('settled', () => (this.staleReflections = true))
        this.sparks = new Sparks(fight.sparks)
        this.scene.add(this.sparks.mesh)
        this.combat = new Combat(this)
        this.entrance = new Entrance(this, this.entities.find((e) => e.params.entrance))
        this.pilot = new Pilot(this, this.entrance.entity)
        this.engine.camera.pilot.subject = this.pilot
        this.effects = { reflections: true, bloom: true }
        this.culling = new CullingProbe(this.city)
        const { renderer, camera, sizes } = this.engine
        this.curtain = renderer.curtain = new GreyboxCurtain(renderer.instance, this, camera.instance, sizes)
        this.#setDebug()
        this.#setRainLights()
        this.applyLook(this.lookName)
        this.#setWalkMap()

        this.isBuilt = true
    }

    /** Edificios de dos o tres cajas, o con formas talladas (City.setForms). */
    setForms(on) {
        this.city.setForms(on)
        this.staleReflections = true // el suelo mojado debe reflejar los edificios que se ven
    }

    /**
     * Quita o pone una técnica para ver qué aporta. Nada de esto recompila: son uniforms, intensidades
     * y pasadas que se saltan.
     */
    setEffect(name, on) {
        if (name === 'rain' || name === 'fog') return this.atmosphere.setEffect(name, on)
        this.effects[name] = on
        if (name === 'bloom') this.engine.renderer.postProcessing.bloomPass.enabled = on
        if (name === 'reflections') {
            this.environment.sea.ocean.setReflecting(on)
            const intensity = on ? (this.looks[this.lookName].reflections?.intensity ?? 1) : 0
            for (const material of [...this.city.reflectiveMaterials, ...this.entities.flatMap((e) => e.materials)]) material.envMapIntensity = intensity
        }
    }

    /** Nivel gráfico (config/quality.js). Nada de esto recompila. */
    setQuality(quality) {
        this.quality = quality
        this.engine.renderer.postProcessing.setSamples(quality.samples)
        this.environment.sea.ocean.setQuality(quality)
        this.engine.sizes.setQuality(quality)
        this.city.setQuality(quality)
        this.#applyShadowQuality()
    }

    /**
     * Una luz que deja de dar sombra cambia el código de todos los materiales, y recompilarlos congela la
     * página (hasta 46 s la primera vez). Por eso aquí la luz conserva su sombra, pero con intensidad 0 y
     * sin volver a dibujar su mapa: se ahorra la pasada y no se recompila nada.
     */
    #applyShadowQuality() {
        const { shadowMap, droneShadows } = this.quality
        const { lighting, searchlights } = this.environment
        const { shadow } = lighting.key
        const size = shadowMap || 512
        if (shadow.mapSize.x !== size) {
            shadow.mapSize.set(size, size)
            shadow.dispose()
            shadow.map = null // se crea de nuevo con su tamaño
        }
        const toggle = (target, on) => {
            target.intensity = on ? 1 : 0
            target.autoUpdate = on
            target.needsUpdate = true // al menos una vez: el mapa tiene que existir
        }
        toggle(shadow, shadowMap > 0)
        for (const { spot } of searchlights.drones) toggle(spot.shadow, droneShadows)
    }

    /** Pone en marcha o congela los clips de reposo. */
    setIdle(on) {
        for (const entity of this.entities) entity.idling = on
    }

    /** Por dónde se puede caminar: sale de los mismos datos que la ciudad. */
    #setWalkMap() {
        const map = new WalkMap(this.city.layout, this.city.streetscape.result.placements)
        map.moving = () => this.combat.feet()
        this.engine.camera.setWalkMap(map)
    }

    /** El mar necesita la forma de la costa y saber qué no merece reflejarse. */
    #setSeaCoast() {
        const { props, railings, details } = this.city.streetscape.layers
        this.environment.sea.setCoast(this.city.layout.coast, [this.environment.rain.group, railings, props, details, this.city.streetscape.markings])
    }

    /** La lluvia se ilumina con las luces reales: farolas (siguen a la cámara) y letreros grandes. */
    #setRainLights() {
        this.environment.rain.lightSources = [...this.environment.lighting.streetLights.children, ...(this.city.signage?.lights ?? [])]
    }

    /** Aplica un look a todas las piezas que dependen de él. */
    applyLook(name) {
        const look = this.looks[name]
        this.lookName = name
        this.engine.renderer.setLook({ ...look.renderer, bloom: look.bloom })
        this.environment.setLook(look)
        this.#applyShadowQuality() // el look vuelve a crear los drones y a encender las sombras
        this.city.setLook(look)
        this.scaleReferences.group.visible = look.scaleReferences
        this.entities.forEach((entity) => entity.setGreybox(name === 'greybox'))
        this.#setRainLights() // el look puede recrear las luces de las farolas
        this.atmosphere.apply() // el clima elegido se mantiene al cambiar de look
        // Niebla y sombras entran en el código del shader: marcar los materiales para recompilar
        this.scene.traverse((object) => {
            if (object.material) [].concat(object.material).forEach((m) => (m.needsUpdate = true))
        })
        this.#captureReflections()
    }

    /**
     * Captura el reflejo de la ciudad. Antes se colocan las luces reales donde estarán
     * (normalmente lo hace update() en cada frame) y se ocultan el suelo y los personajes:
     * el suelo no se refleja a sí mismo, y los personajes se verían reflejados desde otro punto.
     */
    #captureReflections(position) {
        const params = this.looks?.[this.lookName]?.reflections
        if (!this.reflections) return
        if (!params) return this.#setEnvironmentMap(null)
        this.reflections.position.set(...(position ?? params.position))
        this.lastCapture = this.engine.time.elapsed
        this.reflections.cubeCamera.position.copy(this.reflections.position)
        this.environment.lighting.update(this.engine.camera.instance)
        if (!this.reflections.envMap) this.#precompile(params.intensity)
        const envMap = this.reflections.capture(this.#notReflected)
        this.staleReflections = false
        this.capturedHour = this.atmosphere.hour
        this.#setEnvironmentMap(envMap, this.effects.reflections ? params.intensity : 0)
    }

    /** Los drones y sus haces se mueven: en un reflejo estático quedarían congelados en el suelo. */
    get #notReflected() {
        const { sea, rain, searchlights } = this.environment
        return [...this.city.groundObjects, sea.group, rain.group, searchlights.group, ...this.entities.map((e) => e.group)]
    }

    /**
     * Antes de la primera captura. Compilar es casi toda la espera de la carga, y así se hace mejor:
     *   - con un reflejo negro ya puesto: tener o no environment map cambia el shader, y sin él cada
     *     material se compilaría dos veces (una para la captura y otra para la escena)
     *   - todos a la vez: `compile` los encarga sin esperar y el navegador los reparte entre hilos;
     *     dibujando, se compilarían de uno en uno
     */
    #precompile(intensity) {
        this.#setEnvironmentMap(this.reflections.blank(), intensity)
        const { renderer, camera } = this.engine
        // Mismo destino que la escena: sin tone mapping y en lineal (también cambia el shader)
        if (renderer.postProcessing.enabled) renderer.instance.setRenderTarget(renderer.postProcessing.composer.renderTarget1)
        renderer.instance.compile(this.scene, camera.instance)
        renderer.instance.setRenderTarget(null)
    }

    #setEnvironmentMap(envMap, intensity) {
        this.city.setEnvironment(envMap, intensity)
        this.entities.forEach((entity) => entity.setEnvironment(envMap, intensity))
    }

    #setDebug() {
        const folder = this.debug.folder('Entorno')
        if (!folder) return
        folder
            .add(this, 'lookName', Object.keys(this.looks).filter((k) => k !== 'default'))
            .name('Look')
            .onChange((name) => this.applyLook(name))
        this.atmosphere.setDebug(folder)
        this.environment.setDebug(folder)
    }

    update(delta, elapsed) {
        if (!this.isBuilt) return
        this.atmosphere.update(delta)
        this.combat.update(delta)
        this.sparks.update(delta)
        this.entrance.update(delta)
        this.pilot.update(delta)
        for (const entity of this.entities) entity.update(delta, elapsed)
        this.environment.update(delta, elapsed)
        this.city.update(elapsed)
        this.#followReflections(elapsed)
    }

    /**
     * El reflejo es el visto desde un punto y a una hora: se repite si la cámara se aleja más de
     * `followDistance` (a nivel de calle bajo ella), si ha cambiado la luz o si se asienta el clima. Como
     * mucho cada 2 s, y repartido: una cara del cubo por frame.
     */
    #followReflections(elapsed) {
        const { reflections } = this
        const params = this.looks[this.lookName].reflections
        if (!params) return
        if (reflections.face !== null) return reflections.step(this.#notReflected)
        if (elapsed - this.lastCapture < 2) return
        const camera = this.engine.camera.instance.position
        const far = Math.hypot(camera.x - reflections.position.x, camera.z - reflections.position.z) > (params.followDistance ?? Infinity)
        const later = Math.abs(this.atmosphere.hour - this.capturedHour) > 0.05 // 3 min de la escena
        if (!far && !later && !this.staleReflections) return
        if (far) reflections.position.set(camera.x, params.position[1], camera.z)
        reflections.cubeCamera.position.copy(reflections.position)
        this.staleReflections = false
        this.capturedHour = this.atmosphere.hour
        this.lastCapture = elapsed
        reflections.start()
    }

    dispose() {
        if (!this.isBuilt) return
        this.reflections.dispose()
        this.atmosphere.dispose()
        this.curtain.dispose()
        this.scaleReferences.dispose()
        this.entities.forEach((e) => e.dispose())
        this.city.dispose()
        this.environment.dispose()
    }
}
