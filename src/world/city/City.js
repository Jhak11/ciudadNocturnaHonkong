import * as THREE from 'three'
import Engine from '../../core/Engine.js'
import CityPlanner from './layout/CityPlanner.js'
import Street from './Street.js'
import Avenue from './Avenue.js'
import Waterfront from './Waterfront.js'
import Streetscape from '../streetscape/Streetscape.js'
import PropLibrary from '../streetscape/PropLibrary.js'
import Signage from './Signage.js'
import Building from './Building.js'
import BuildingInstances from './BuildingInstances.js'
import FacadeColors from './layout/FacadeColors.js'
import WindowTypology from './layout/WindowTypology.js'
import WindowMaterial from '../../materials/WindowMaterial.js'
import WetAsphaltMaterial from '../../materials/WetAsphaltMaterial.js'
import config from '../../config/config.js'
import cityPlan from '../../config/cityPlan.js'

/**
 * City — convierte el plan de datos (CityPlanner) en objetos 3D.
 *
 *   1. CityPlanner genera los datos de las 3 zonas (hero, media, horizonte)
 *   2. Camera-first: THREE.Frustum descarta lo que la cámara hero no ve
 *   3. Street (suelo y aceras) + Avenue (sección transversal) + Waterfront (borde con el mar) + edificios
 *   4. Streetscape (Fase 11): farolas, barandillas, mobiliario, semáforos y marcas viales
 *
 * Registro de edificios (Fase 11): `registry` = Map id → spec (H01…, AI-xx, AD-xx), para
 * personalizarlos con cityPlan.buildingOverrides.
 *
 * Edificios (Fase 3): por defecto, todas las masas en UN InstancedMesh (BuildingInstances).
 * Con `?instancing=0` o desde la GUI se vuelve a un mesh por masa (Building), para comparar.
 *
 * Color de los edificios (`colorMode`):
 *   'realista' → albedo de fachada (config.facades, o `facade` del edificio hero)   (Fase 4)
 *   'masas'    → un tono por tipo de masa (podio, torre, corona)                       (Fase 2)
 *   'zonas'    → un tono por zona de profundidad                                       (Fase 2)
 *
 * Ventanas (Fase 5): los edificios instanciados usan un WindowMaterial; cada masa recibe su
 * tipología de ventanas (#windowsFor). En el modo sin instanciar no hay ventanas.
 *
 * Emite 'build' después de cada (re)construcción, con las farolas nuevas.
 * Los parámetros se copian de cityPlan para que la GUI los cambie sin tocar los originales.
 */
export default class City extends THREE.EventDispatcher {
    constructor() {
        super()
        this.engine = new Engine()
        this.scene = this.engine.scene
        this.debug = this.engine.debug

        this.params = structuredClone(cityPlan)
        this.colorMode = 'masas'
        const url = new URLSearchParams(window.location.search)
        this.instanced = url.get('instancing') !== '0'
        if (url.has('culling')) this.params.cameraCulling.enabled = url.get('culling') === '1' // 1: solo lo que ve la cámara hero
        this.stats = { hero: 0, mid: 0, skyline: 0, masas: 0, descartados: 0 }

        this.#createMaterials()
        this.propLibrary = new PropLibrary(this.materials)
        this.overlays = { sections: url.get('sections') === '1', ids: url.get('ids') === '1' }
        this.build()
        this.#setDebug()
    }

    // ── Materiales y colores ──────────────────────────────────────────

    /** Pocos materiales compartidos: menos cambios de estado en la GPU. */
    #createMaterials() {
        const c = config.greybox
        const standard = (color, roughness = 0.9) => new THREE.MeshStandardMaterial({ color, roughness })
        const mapOf = (colors) => Object.fromEntries(Object.entries(colors).map(([k, v]) => [k, standard(v)]))

        // Superficies del suelo (Fase 6): mojadas por la lluvia, cada una en distinto grado.
        // wet = cuánto se moja; puddles = proporción con charcos (la calzada acumula más que la acera)
        const wet = (color, wetness, roughness = 0.9) => new WetAsphaltMaterial({ color, roughness }, wetness)
        this.materials = {
            ground: wet(c.ground, { wet: 1, puddles: 0.35 }),
            sidewalk: wet(c.sidewalk, { wet: 0.7, puddles: 0.15 }),
            median: wet(c.median, { wet: 0.6 }),
            tramLane: wet(c.tramLane, { wet: 1, puddles: 0.35 }),
            trackBed: wet(c.trackBed, { wet: 0.8, puddles: 0.3 }),
            railing: standard(c.railing),
            rail: new THREE.MeshStandardMaterial({ color: c.rail, roughness: 0.4, metalness: 0.8 }),
            tramStop: standard(c.tramStop),
            // Marcas viales: pintura iluminada por las farolas (antes, MeshBasic: brillaba sola)
            roadLine: wet(c.roadLine, { wet: 0.8, puddles: 0.35 }, 0.6),
            crosswalk: wet(c.crosswalk, { wet: 0.8, puddles: 0.35 }, 0.6),
            patch: wet(c.patch, { wet: 0.9, puddles: 0.2 }),
            manhole: wet(c.manhole, { wet: 1 }, 0.5),
            // Frente marítimo (greybox del mar)
            promenade: wet(c.promenade, { wet: 0.7, puddles: 0.15 }),
            quay: wet(c.quay, { wet: 0.9, puddles: 0.3 }),
            seawall: standard(c.seawall),
            hill: standard(c.hill, 1),
            grass: standard(c.grass, 1),
            edgeLight: new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb76a').multiplyScalar(1.6) }),
            rock: standard(c.rock, 1),
            pier: standard(c.pier),
            pierShed: standard(c.pierShed),
            lampPost: new THREE.MeshStandardMaterial({ color: '#3a3d42', roughness: 0.6, metalness: 0.5 }),
            // Emisiva: color > 1 en espacio lineal (HDR). Brilla sin recibir luz.
            lampHead: new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc27a').multiplyScalar(4) }),
            roles: mapOf(c.roles),
            zones: mapOf(c.zones)
        }
        // Colores del greybox de las superficies que un look puede cambiar
        this.surfaceDefaults = Object.fromEntries(Object.keys(this.materials).filter((k) => typeof c[k] === 'string').map((k) => [k, c[k]]))

        // Para el modo instanciado: un color por instancia en vez de un material por rol/zona.
        // THREE.Color convierte el hex (sRGB) al espacio lineal en el que calculan los shaders.
        const colorsOf = (colors) => Object.fromEntries(Object.entries(colors).map(([k, v]) => [k, new THREE.Color(v)]))
        this.colors = { roles: colorsOf(c.roles), zones: colorsOf(c.zones) }
        this.facadeCache = new Map() // hex → { color, material }

        // Un único material para todos los edificios instanciados; vive mientras viva la ciudad
        this.windowMaterial = new WindowMaterial()
        this.forms = true // formas talladas (setForms)
    }

    /** Tipología de ventanas de una masa (config.facades.windows), o null si no tiene. */
    #windowsFor = (mass, spec) => WindowTypology.of(mass, spec)

    #facade(mass, spec) {
        const hex = FacadeColors.of(mass, spec)
        if (!this.facadeCache.has(hex)) {
            this.facadeCache.set(hex, { color: new THREE.Color(hex), material: new THREE.MeshStandardMaterial({ color: hex, roughness: 0.85 }) })
        }
        return this.facadeCache.get(hex)
    }

    #materialFor = (mass, spec) => {
        if (this.colorMode === 'realista') return this.#facade(mass, spec).material
        return this.colorMode === 'masas' ? this.materials.roles[mass.role] : this.materials.zones[spec.zone]
    }

    #colorFor = (mass, spec) => {
        if (this.colorMode === 'realista') return this.#facade(mass, spec).color
        return this.colorMode === 'masas' ? this.colors.roles[mass.role] : this.colors.zones[spec.zone]
    }

    /** Aplica un look: albedos de las superficies, farolas y modo de color de los edificios. */
    setLook(look) {
        this.look = look
        for (const [key, hex] of Object.entries(this.surfaceDefaults)) this.materials[key].color.set(look.surfaces?.[key] ?? hex)
        this.streetscape.setLook(look)
        this.waterfront.setLook(look)
        if (this.signage) this.signage.group.visible = Boolean(look.signs)
        this.windowMaterial.windowsEnabled = look.windows
        WetAsphaltMaterial.shared.uWetness.value = look.wetness ?? 0
        WetAsphaltMaterial.shared.uRipples.value = look.rain ? 1 : 0
        this.setColorMode(look.cityColors)
        this.debugColorMode?.updateDisplay()
    }

    /**
     * Luz propia de la ciudad (Atmosphere): hora × corriente eléctrica. En un apagón las ventanas siguen
     * una onda de radio `radius` en el shader; el resto de luces de la red comparte unos pocos materiales
     * emisivos y se atenúa su color. Los letreros tienen su propia energía.
     *
     * Esos materiales no reciben luz: apagados del todo serían negros a mediodía. `inDaylight` es el
     * brillo que tienen de día como simples objetos (el cristal de una farola, un escaparate).
     *
     * @param {object} light  DayCycle.light()
     */
    setLight(light, radius, power) {
        this.windowMaterial.uniforms.uBlackout.value.z = radius
        this.windowMaterial.uniforms.uWindowLitScale.value = light.windows
        this.windowMaterial.uniforms.uOutlineEnergy.value = light.neon * (1 - 0.85 * light.day)
        const m = this.materials
        const props = this.propLibrary.materials
        const emissive = [[m.lampHead, 0.12], [m.edgeLight, 0.2], [props.glow, 0.25], [props.signBand, 1], [props.shopfront, 0.3], [props.keepLeftSign, 0.5], [props.lightPool, 0], [props.warning, 0.3]]
        for (const [material, inDaylight] of emissive) {
            material.userData.fullColor ??= material.color.clone()
            material.color.copy(material.userData.fullColor).multiplyScalar(Math.max(light.lamps * power, inDaylight * light.day))
        }
        this.signage?.setEnergy(light.neon)
        // La vegetación se calibró casi negra, para la noche
        for (const key of ['hill', 'grass']) m[key].color.set(this.look?.surfaces?.[key] ?? this.surfaceDefaults[key]).multiplyScalar(light.land)
        props.foliage.color.setScalar(1 + (light.land - 1) * 0.4)
    }

    /**
     * Forma de los edificios: las cajas del greybox o las talladas (layout/BuildingForms). Las dos están en la
     * GPU desde el principio: cambiar es mostrar una y ocultar la otra.
     */
    setForms(on) {
        this.forms = on
        this.showForms(on)
    }

    /** Lo mismo, solo para este dibujo (GreyboxCurtain). @returns {boolean} lo que se veía antes */
    showForms(on) {
        const { variants } = this
        if (!variants) return on
        const before = this.instances === variants.forms
        this.instances = on ? variants.forms : variants.boxes // la que usan el ratón y el comparador
        for (const variant of Object.values(variants)) variant.mesh.visible = variant === this.instances
        this.streetscape?.setDetails(on) // balcones y azoteas cuelgan de las formas talladas: con las cajas flotarían
        return before
    }

    /** Contornos LED de los edificios. Sin ellos la ciudad queda con ventanas, letreros y farolas. */
    setOutlines(on) {
        this.windowMaterial.outlinesEnabled = on
    }

    /** @param {{ interiors: boolean, shops: number, facades: number, roofs: number }} quality  config/quality.js */
    setQuality(quality) {
        this.quality = quality
        this.windowMaterial.uniforms.uWindowDetail.value = quality.interiors ? 1 : 0
        this.streetscape?.setQuality(quality)
    }

    /** Materiales que reflejan el environment map (Fase 6). */
    get reflectiveMaterials() {
        const m = this.materials
        return [m.ground, m.sidewalk, m.promenade, m.quay, m.median, m.tramLane, m.trackBed, m.roadLine, m.crosswalk, m.patch, m.manhole, m.rail, m.railing, m.lampPost, ...this.propLibrary.reflectiveMaterials]
    }

    /**
     * Asigna el environment map de Reflections. Activar/quitar un envMap cambia el código del
     * shader (#define USE_ENVMAP): por eso needsUpdate.
     */
    setEnvironment(envMap, intensity = 1) {
        for (const material of this.reflectiveMaterials) {
            const changed = Boolean(material.envMap) !== Boolean(envMap)
            material.envMap = envMap
            material.envMapIntensity = intensity
            if (changed) material.needsUpdate = true
        }
    }

    /** Lo que no debe salir en la captura del reflejo: el propio suelo. */
    get groundObjects() {
        return [this.street.group, this.avenue.group, this.waterfront.group]
    }

    // ── Construcción ──────────────────────────────────────────────────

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
        this.avenue = new Avenue(this.layout, this.materials)
        this.waterfront = new Waterfront(this.layout.coast, this.materials)
        this.group.add(this.street.group, this.avenue.group, this.waterfront.group)
        this.registry = new Map(this.layout.buildings.filter((b) => b.id).map((b) => [b.id, b]))

        const visible = this.layout.buildings.filter(isVisible)
        if (this.instanced) {
            const instancesOf = (massesOf) => new BuildingInstances(visible, this.#colorFor, this.#windowsFor, this.windowMaterial, massesOf)
            this.variants = { boxes: instancesOf((spec) => spec.masses), forms: instancesOf((spec) => spec.forms ?? spec.masses) }
            this.group.add(this.variants.boxes.mesh, this.variants.forms.mesh)
            this.showForms(this.forms)
        } else {
            this.buildings = visible.map((spec) => {
                const building = new Building(spec, this.#materialFor)
                this.group.add(building.group)
                return building
            })
        }

        // Sombras (Fase 4): todo recibe; proyectan los edificios y las farolas, no el suelo, la avenida ni la costa
        const flat = new Set(this.groundObjects)
        this.group.traverse((object) => {
            if (!object.isMesh) return
            object.receiveShadow = true
            if (!flat.has(object.parent)) object.castShadow = true
        })
        // (los letreros se añaden después: ni proyectan ni reciben sombra)

        // Mobiliario (Fase 11): después del traverse, porque cada parte decide si proyecta sombra
        this.streetscape = new Streetscape(this.layout, this.params, this.propLibrary, this.materials)
        this.streetscape.setDetails(this.instanced && this.forms)
        if (this.quality) this.streetscape.setQuality(this.quality)
        if (this.look) {
            this.streetscape.setLook(this.look)
            this.waterfront.setLook(this.look)
        }
        this.group.add(this.streetscape.group)
        this.#buildOverlays()

        // Letreros (Fase 7): después de los edificios; no proyectan sombra (emiten luz)
        // Más los rótulos de las plantas bajas con ID (sprint D4)
        this.signage = new Signage([...this.params.signs, ...this.streetscape.result.signs])
        this.signage.group.visible = Boolean(this.look?.signs ?? true)
        this.group.add(this.signage.group)

        this.scene.add(this.group)

        // Se actualiza el mismo objeto (no se reemplaza) para que la GUI con .listen() lo siga viendo
        for (const zone of ['hero', 'mid', 'skyline']) this.stats[zone] = visible.filter((b) => b.zone === zone).length
        this.stats.masas = visible.reduce((n, b) => n + b.masses.length, 0)
        this.stats.descartados = this.layout.buildings.length - visible.length

        this.dispatchEvent({ type: 'build', lamps: this.streetscape.lamps })
    }

    /** Overlays de depuración (?sections=1, ?ids=1, o desde la GUI). */
    #buildOverlays() {
        if (this.overlays.sections) {
            this.sectionsOverlay = this.streetscape.buildSectionsOverlay()
            this.group.add(this.sectionsOverlay)
        }
        if (this.overlays.ids) {
            this.idsOverlay = Streetscape.buildIdsOverlay(this.layout.buildings)
            this.group.add(this.idsOverlay)
        }
    }

    setOverlay(name, enabled) {
        this.overlays[name] = enabled
        Streetscape.disposeOverlay(this.sectionsOverlay)
        Streetscape.disposeOverlay(this.idsOverlay)
        this.sectionsOverlay = this.idsOverlay = null
        this.#buildOverlays()
    }

    rebuild() {
        this.#clear()
        this.build()
    }

    /** Cambia el color de cada masa según el modo ('realista', 'masas' o 'zonas'). */
    setColorMode(mode) {
        this.colorMode = mode
        for (const variant of Object.values(this.variants ?? {})) variant.setColors(this.#colorFor)
        for (const building of this.buildings ?? []) {
            building.group.children.forEach((mesh, i) => {
                mesh.material = this.#materialFor(building.spec.masses[i], building.spec)
            })
        }
    }

    #clear() {
        this.street?.dispose()
        this.avenue?.dispose()
        this.waterfront?.dispose()
        this.streetscape?.dispose()
        Streetscape.disposeOverlay(this.sectionsOverlay)
        Streetscape.disposeOverlay(this.idsOverlay)
        this.sectionsOverlay = this.idsOverlay = null
        this.signage?.dispose()
        for (const variant of Object.values(this.variants ?? {})) variant.dispose()
        this.group?.removeFromParent()
        this.instances = this.variants = null
        this.buildings = []
    }

    #setDebug() {
        const folder = this.debug.folder('Ciudad')
        if (!folder) return
        const p = this.params
        const rebuild = () => this.rebuild()

        const seed = folder.add(p, 'seed', 0, 9999, 1).name('Semilla').onFinishChange(rebuild)
        folder.add(this.overlays, 'sections').name('Ver secciones').onChange((v) => this.setOverlay('sections', v))
        folder.add(this.overlays, 'ids').name('Ver IDs de edificios').onChange((v) => this.setOverlay('ids', v))
        const randomSeed = () => {
            p.seed = Math.floor(Math.random() * 9999)
            seed.updateDisplay()
            rebuild()
        }
        folder.add({ randomSeed }, 'randomSeed').name('Semilla aleatoria')
        this.debugColorMode = folder
            .add(this, 'colorMode', ['realista', 'masas', 'zonas'])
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

        this.windowMaterial.setDebug(folder.addFolder('Ventanas (Fase 5)').close())
        const wetFolder = folder.addFolder('Calle mojada (Fase 6)').close()
        WetAsphaltMaterial.setDebug(wetFolder)
        const env = { intensity: 1 }
        wetFolder
            .add(env, 'intensity', 0, 3, 0.01)
            .name('Intensidad del reflejo')
            .onChange((v) => this.reflectiveMaterials.forEach((m) => (m.envMapIntensity = v)))

        const info = folder.addFolder('Conteo')
        for (const key of Object.keys(this.stats)) info.add(this.stats, key).disable().listen()
    }

    update(elapsed) {
        this.windowMaterial.update(elapsed)
        Signage.update(elapsed)
        WetAsphaltMaterial.shared.uTime.value = elapsed
        this.streetscape.update(this.engine.camera.instance)
        this.propLibrary.update(elapsed) // ciclo de los semáforos
    }

    dispose() {
        this.#clear()
        this.propLibrary.dispose()
        this.windowMaterial.dispose()
        Building.disposeShared()
        const { roles, zones, ...rest } = this.materials
        ;[...Object.values(rest), ...Object.values(roles), ...Object.values(zones)].forEach((m) => m.dispose())
        this.facadeCache.forEach(({ material }) => material.dispose())
    }
}
