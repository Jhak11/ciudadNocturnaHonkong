import * as THREE from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import vertexShader from '../../../shaders/ocean/vertex.glsl'
import fragmentShader from '../../../shaders/ocean/fragment.glsl'
import WaveSpectrum from './WaveSpectrum.js'
import CoastMap from './CoastMap.js'
import config from '../../../config/config.js'
import m from '../../../config/measurements.js'

/**
 * Ocean — agua realista: Reflector de Three.js con geometría y shader propios.
 *
 * Reflector ya resuelve lo difícil de la reflexión plana: cámara simétrica respecto al agua, plano de
 * recorte oblicuo y render a una textura HDR. Aquí se cambia lo que se hace con esa textura (olas,
 * Fresnel, columnas de luz, espuma; ver shaders/ocean) y se controla su coste:
 *
 *   - Sin mar en pantalla no hay reflejo: si la cámara y las 4 esquinas lejanas del encuadre están al
 *     norte de la orilla (o por encima del agua), todo lo que hay entre ellas también lo está. El
 *     frustum culling normal no sirve: la malla rodea a la cámara y nunca la descartaría.
 *   - Resolución reducida (`reflectionScale`): las olas la emborronan de todos modos.
 *   - `reflectionHide`: lo que no aporta al reflejo (lluvia, manchas de luz) se oculta al capturar.
 */
export default class Ocean {
    constructor() {
        this.northEdge = 175 // z: no hay agua más al norte (lo ajusta setCoast)
        this.corner = new THREE.Vector3()
        this.reflectionHide = []
        this.reflectionScale = 0.5
        this.quality = 1 // fracción de reflectionScale (config/quality.js)
        this.reflecting = true

        const uniforms = {
            ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
            color: { value: null }, // los tres que rellena Reflector
            tDiffuse: { value: null },
            textureMatrix: { value: null },
            uReflectSize: { value: new THREE.Vector2(1, 1) },
            uFocal: { value: new THREE.Vector2(1, 1) },
            uTime: { value: 0 },
            uWaves: { value: Array.from({ length: 6 }, () => new THREE.Vector4(1, 0, 10, 0)) },
            uSwell: { value: 1 },
            uChop: { value: 0.1 },
            uDistortion: { value: 0.6 },
            uReflectance: { value: 1 },
            uLights: { value: 0 },
            uDeep: { value: new THREE.Color() },
            uScatter: { value: new THREE.Color() },
            uFoamColor: { value: new THREE.Color() },
            uFoam: { value: 1 },
            uRain: { value: 0 },
            uRipples: { value: null },
            uCoastMap: { value: null },
            uCoastBounds: { value: new THREE.Vector4() }
        }
        this.mesh = new Reflector(Ocean.#polarGrid(), { shader: { name: 'Mar', uniforms, vertexShader, fragmentShader }, textureWidth: 16, textureHeight: 16, multisample: 4 })
        this.mesh.name = 'Mar'
        this.mesh.rotation.x = -Math.PI / 2 // Reflector toma +Z local como normal del espejo
        this.mesh.position.y = m.coast.seaLevel
        this.mesh.frustumCulled = false
        this.mesh.renderOrder = 1 // después de lo opaco: la tierra tapa el agua y se ahorra su shader
        this.mesh.material.fog = true
        this.uniforms = this.mesh.material.uniforms
        this.ripples = WaveSpectrum.create()
        this.uniforms.uRipples.value = this.ripples

        const target = this.mesh.getRenderTarget()
        target.texture.generateMipmaps = true
        target.texture.minFilter = THREE.LinearMipmapLinearFilter

        const renderReflection = this.mesh.onBeforeRender
        this.clearColor = new THREE.Color()
        this.mesh.onBeforeRender = (renderer, scene, camera, ...rest) => {
            if (!this.reflecting) return // sin reflejo no se paga su pasada
            const hidden = this.reflectionHide.filter((object) => object.visible)
            hidden.forEach((object) => (object.visible = false))
            // Bajo el horizonte el plano de recorte elimina el cielo y queda el color de borrado: con el de la
            // niebla, las columnas de luz que rozan el horizonte no recogen un color ajeno a la escena
            renderer.getClearColor(this.clearColor)
            const alpha = renderer.getClearAlpha()
            if (scene.fog) renderer.setClearColor(scene.fog.color, 1)
            renderReflection.call(this.mesh, renderer, scene, camera, ...rest)
            renderer.setClearColor(this.clearColor, alpha)
            hidden.forEach((object) => (object.visible = true))
        }
    }

    /**
     * Malla polar centrada en la cámara: anillos cada vez más separados. Densa donde se ven las olas y
     * barata en el horizonte (~23 000 triángulos para 12 km). `aSpacing` dice al shader qué olas caben.
     */
    static #polarGrid(segments = 144, rings = 80, inner = 2, outer = config.camera.far * 2) {
        const position = [0, 0, 0]
        const spacing = [inner]
        const index = []
        const ratio = Math.pow(outer / inner, 1 / (rings - 1))
        for (let r = 0; r < rings; r++) {
            const radius = inner * ratio ** r
            for (let s = 0; s < segments; s++) {
                const a = ((s + (r % 2) / 2) / segments) * Math.PI * 2
                position.push(radius * Math.cos(a), radius * Math.sin(a), 0)
                spacing.push(Math.max(radius * (ratio - 1), (radius * Math.PI * 2) / segments))
                const next = (s + 1) % segments
                const [a0, a1] = [1 + (r - 1) * segments + s, 1 + (r - 1) * segments + next]
                const [b0, b1] = [1 + r * segments + s, 1 + r * segments + next]
                if (r === 0) index.push(0, b0, b1)
                else if (r % 2) index.push(a0, b0, a1, a1, b0, b1)
                else index.push(a0, b0, b1, a0, b1, a1)
            }
        }
        const geometry = new THREE.BufferGeometry()
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
        geometry.setAttribute('aSpacing', new THREE.Float32BufferAttribute(spacing, 1))
        geometry.setIndex(index)
        return geometry
    }

    setCoast(coast) {
        this.northEdge = Math.min(...coast.runs.flatMap((run) => run.points.map((p) => p[1])))
        this.uniforms.uCoastMap.value?.dispose()
        const { texture, bounds } = CoastMap.create(coast)
        this.uniforms.uCoastMap.value = texture
        this.uniforms.uCoastBounds.value.copy(bounds)
    }

    /** @param {object} params  look.sea */
    setLook(params, raining) {
        const u = this.uniforms
        params.waves.forEach(({ angle, length, amplitude }, i) => {
            const a = THREE.MathUtils.degToRad(angle)
            u.uWaves.value[i].set(Math.cos(a), Math.sin(a), length, amplitude)
        })
        u.uSwell.value = params.swell
        u.uChop.value = params.chop
        u.uDistortion.value = params.distortion
        this.reflectance = params.reflectance
        this.setReflecting(this.reflecting)
        u.uLights.value = params.lights
        u.uFoam.value = params.foam
        u.uDeep.value.set(params.deep)
        u.uScatter.value.set(params.scatter)
        u.uFoamColor.value.set(params.foamColor)
        u.uRain.value = raining ? 1 : 0
        this.reflectionScale = params.reflectionScale
    }

    setReflecting(on) {
        this.reflecting = on
        this.uniforms.uReflectance.value = on ? this.reflectance : 0
    }

    setQuality({ reflection, samples }) {
        this.quality = reflection
        const target = this.mesh.getRenderTarget()
        if (target.samples === samples) return
        target.samples = samples
        target.dispose()
    }

    #isSeaInView(camera) {
        camera.updateMatrixWorld()
        let south = camera.position.z > this.northEdge
        let below = false
        for (const x of [-1, 1]) for (const y of [-1, 1]) {
            this.corner.set(x, y, 1).unproject(camera)
            south ||= this.corner.z > this.northEdge
            below ||= this.corner.y < m.coast.seaLevel + 1
        }
        return south && below
    }

    update(camera, elapsed, sizes) {
        this.mesh.visible = this.#isSeaInView(camera) // si no, ni malla ni reflejo
        if (!this.mesh.visible) return
        this.mesh.position.x = camera.position.x
        this.mesh.position.z = camera.position.z
        this.uniforms.uTime.value = elapsed
        this.uniforms.uFocal.value.set(camera.projectionMatrix.elements[0], camera.projectionMatrix.elements[5])

        const target = this.mesh.getRenderTarget()
        const w = Math.max(16, Math.round(sizes.width * this.reflectionScale * this.quality))
        const h = Math.max(16, Math.round(sizes.height * this.reflectionScale * this.quality))
        if (target.width !== w || target.height !== h) {
            target.setSize(w, h)
            this.uniforms.uReflectSize.value.set(w, h)
        }
    }

    dispose() {
        this.mesh.removeFromParent()
        this.mesh.geometry.dispose()
        this.mesh.dispose()
        this.ripples.dispose()
        this.uniforms.uCoastMap.value?.dispose()
    }
}
