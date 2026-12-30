import * as THREE from 'three'
import vertexShader from '../shaders/greybox/vertex.glsl'
import fragmentShader from '../shaders/greybox/fragment.glsl'
import config from '../config/config.js'

/**
 * GreyboxCurtain — la misma vista en dos fases del proyecto: greybox a la izquierda, noche a la derecha.
 *
 * World.applyLook no sirve para esto: recompila todos los materiales. Aquí, después de dibujar la
 * noche, se hace una segunda pasada SOLO en la parte izquierda (scissor test):
 *
 *   1. se oculta lo que el greybox no tiene (cielo, lluvia, drones, mobiliario, letreros, luces)
 *   2. cada mesh usa un material plano propio, con la luz del greybox calculada en el shader
 *   3. se dibuja directo al canvas, sin sombras, reflejos ni post-procesado
 *   4. se deja todo como estaba
 *
 * Los personajes vuelven a ser su volumen. En la ciudad es la misma geometría y la misma cámara: lo que cambia a cada lado es solo el tratamiento.
 * Coste: otra pasada de la escena, barata (sin luces, sombras ni efectos), y solo con la cortina puesta.
 */
export default class GreyboxCurtain {
    constructor(renderer, world, camera, sizes) {
        this.renderer = renderer
        this.world = world
        this.camera = camera
        this.sizes = sizes
        this.enabled = false
        this.split = 0.5 // fracción del ancho que ocupa el greybox

        const look = config.looks.greybox
        const scaled = (hex, k) => new THREE.Color(hex).multiplyScalar(k)
        this.light = {
            uSky: { value: scaled(look.hemisphere.sky, look.hemisphere.intensity) },
            uGround: { value: scaled(look.hemisphere.ground, look.hemisphere.intensity) },
            uKey: { value: scaled(look.key.color, look.key.intensity) },
            uKeyDirection: { value: new THREE.Vector3(...look.key.direction).normalize() }
        }
        this.background = new THREE.Color(look.background)
        this.materials = new Map() // material original → su versión greybox
        this.clearColor = new THREE.Color()
    }

    /** Versión greybox de un material: su color de la Fase 2 y nada más. */
    #flat(source) {
        let material = this.materials.get(source)
        if (material) return material
        const { city } = this.world
        const surface = Object.keys(city.surfaceDefaults).find((key) => city.materials[key] === source)
        const defines = {}
        if (source === city.windowMaterial) defines.MASS_COLOR = ''
        if (source.isMeshBasicMaterial) defines.UNLIT = ''
        if (source.alphaTest > 0 && source.map) defines.CUTOUT = ''
        material = new THREE.ShaderMaterial({
            vertexShader,
            fragmentShader,
            defines,
            vertexColors: source.vertexColors,
            side: source.side,
            toneMapped: false,
            uniforms: { ...this.light, uColor: { value: surface ? new THREE.Color(city.surfaceDefaults[surface]) : source.color.clone() }, uMap: { value: source.map ?? null } }
        })
        material.name = `Greybox · ${surface ?? source.name}`
        this.materials.set(source, material)
        return material
    }

    /** Tono por tipo de masa, como atributo de instancia: el color de instancia ya es el de la noche. */
    #massColors() {
        const { instances, colors } = this.world.city
        if (!instances || instances.geometry.hasAttribute('aMassColor')) return
        const data = new Float32Array(instances.items.length * 3)
        instances.items.forEach(({ mass }, i) => colors.roles[mass.role].toArray(data, i * 3))
        instances.geometry.setAttribute('aMassColor', new THREE.InstancedBufferAttribute(data, 3))
    }

    /** Se llama después de dibujar la noche. */
    render() {
        if (!this.enabled || this.split <= 0) return
        const { renderer, world } = this
        const { scene, city, environment, atmosphere, scaleReferences } = world
        const { layers } = city.streetscape
        const forms = city.showForms(false) // el greybox son las cajas de la fase 2
        this.#massColors()

        // 1 · Visibilidad del greybox
        const objects = [environment.sky.mesh, environment.rain.group, environment.searchlights.group, environment.sea.ocean.mesh, atmosphere.lightning.mesh, layers.lamps, layers.props, layers.glow, city.signage.group, city.waterfront.edgeLight]
        const before = objects.map((object) => object.visible)
        objects.forEach((object) => (object.visible = false))
        const references = scaleReferences.group.visible
        scaleReferences.group.visible = true
        const { flat, group } = environment.sea
        const hadFlat = flat.parent === group
        if (!hadFlat) group.add(flat)
        this.#flat(flat.material).uniforms.uColor.value.set(config.greybox.sea)

        world.entities.forEach((entity) => entity.setGreybox(true)) // su volumen de la fase 2

        // 2 · Materiales
        const swapped = []
        scene.traverseVisible((object) => {
            const { material } = object
            if (!object.isMesh || !(material.isMeshStandardMaterial || material.isMeshBasicMaterial)) return
            swapped.push([object, material])
            object.material = this.#flat(material)
        })

        // 3 · Solo la parte izquierda del canvas
        const { background } = scene
        const alpha = renderer.getClearAlpha()
        const shadows = renderer.shadowMap.autoUpdate
        renderer.getClearColor(this.clearColor)
        scene.background = null
        renderer.setClearColor(this.background, 1)
        renderer.shadowMap.autoUpdate = false
        renderer.setRenderTarget(null)
        renderer.setScissorTest(true)
        renderer.setScissor(0, 0, Math.round(this.sizes.width * this.split), this.sizes.height)
        renderer.render(scene, this.camera)

        // 4 · Todo como estaba
        renderer.setScissorTest(false)
        renderer.shadowMap.autoUpdate = shadows
        renderer.setClearColor(this.clearColor, alpha)
        scene.background = background
        for (const [object, material] of swapped) object.material = material
        if (!hadFlat) flat.removeFromParent()
        scaleReferences.group.visible = references
        objects.forEach((object, i) => (object.visible = before[i]))
        world.entities.forEach((entity) => entity.setGreybox(false))
        city.showForms(forms)
    }

    dispose() {
        this.materials.forEach((material) => material.dispose())
        this.materials.clear()
    }
}
