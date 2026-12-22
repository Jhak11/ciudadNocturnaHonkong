import * as THREE from 'three'
import vertexShader from '../../shaders/rain/vertex.glsl'
import fragmentShader from '../../shaders/rain/fragment.glsl'
import Random from '../../utils/Random.js'

/**
 * Rain — lluvia como sistema de partículas en la GPU (Fase 9).
 *
 * Geometría: UN quad (2 triángulos) instanciado N veces con InstancedBufferGeometry. Cada instancia
 * lleva dos atributos propios: aOffset (posición inicial en el volumen, 0–1) y aSeed (azar).
 *
 * Animación: en el vertex shader, posición = inicial + velocidad × tiempo, envuelta con mod() en una
 * caja centrada en la cámara. La CPU no toca las gotas: cada frame solo escribe 2 uniforms.
 *   En JS: 20 000 gotas × 3 coordenadas recalculadas y subidas a la GPU cada frame (~240 KB/frame).
 *   En GPU: 0 bytes por frame; el cálculo lo hacen miles de núcleos en paralelo.
 *
 * Funciona en cualquier vista: el volumen viaja con la cámara (peatón, avenida, vuelo libre).
 *
 * Aspecto natural: una gota no emite luz, dispersa la que le llega. El shader recibe las luces
 * reales más cercanas (farolas y letreros, hasta RAIN_LIGHTS) y calcula en cada vértice cuánta luz
 * dispersa cada gota hacia la cámara, con un lóbulo hacia delante (a contraluz brilla mucho más).
 * En la oscuridad casi no se ve; junto a una farola, sí. Coste: 12 luces × 4 vértices por gota,
 * sin draw calls ni triángulos extra.
 *
 * Material: ShaderMaterial propio (la lluvia no necesita PBR: es luz dispersada por el agua),
 * mezcla aditiva, depthWrite false (las gotas no se tapan entre sí ni ocultan lo de detrás),
 * depthTest true (los edificios sí las tapan).
 */
export default class Rain {
    static MAX_LIGHTS = 12 // = RAIN_LIGHTS en shaders/rain/vertex.glsl

    constructor(params) {
        /** Luces que iluminan la lluvia (las asigna World: farolas reales + letreros grandes). */
        this.lightSources = []
        this.group = new THREE.Group()
        this.group.name = 'Lluvia'
        this.uniforms = THREE.UniformsUtils.merge([
            THREE.UniformsLib.fog,
            {
                uTravel: { value: new THREE.Vector3() },
                uVolume: { value: new THREE.Vector3() },
                uCenter: { value: new THREE.Vector3() },
                uSpeed: { value: 9 },
                uWind: { value: new THREE.Vector2() },
                uLength: { value: 0.6 },
                uWidth: { value: 0.012 },
                uPixelAngle: { value: 0.001 },
                uAmbient: { value: new THREE.Color() },
                uScatter: { value: 1 },
                uLightPosition: { value: Array.from({ length: Rain.MAX_LIGHTS }, () => new THREE.Vector4()) },
                uLightColor: { value: Array.from({ length: Rain.MAX_LIGHTS }, () => new THREE.Color()) },
                uOpacity: { value: 1 }
            }
        ])
        this.material = new THREE.ShaderMaterial({
            vertexShader,
            fragmentShader,
            uniforms: this.uniforms,
            fog: true,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        })
        this.params = null
        if (params) this.setLook(params)
    }

    /** Crea la geometría (solo si cambia el número de gotas) y aplica los parámetros. */
    setLook(params) {
        this.group.visible = Boolean(params)
        if (!params) return
        if (params.count !== this.params?.count) this.#build(params.count)
        this.params = params
        const u = this.uniforms
        u.uVolume.value.set(...params.volume)
        u.uSpeed.value = params.speed
        u.uWind.value.set(...params.wind)
        u.uLength.value = params.length
        u.uWidth.value = params.width
        u.uAmbient.value.set(params.ambient)
        u.uScatter.value = params.scatter
        u.uOpacity.value = params.opacity
    }

    /** Cambia la lluvia en marcha, sin reconstruir nada: menos gotas = menos instancias dibujadas. */
    setWeather({ amount, length, opacity, speed, wind }) {
        if (!this.params) return
        this.group.visible = amount > 0.01
        this.geometry.instanceCount = Math.round(this.params.count * amount)
        const u = this.uniforms
        u.uLength.value = length
        u.uOpacity.value = opacity
        u.uSpeed.value = speed
        u.uWind.value.set(...wind)
    }

    #build(count) {
        this.mesh?.removeFromParent()
        this.geometry?.dispose()

        const quad = new THREE.PlaneGeometry(1, 1)
        quad.translate(0, 0.5, 0) // la estría va de la cabeza (y = 0) hacia arriba: la cola
        const geometry = new THREE.InstancedBufferGeometry()
        geometry.index = quad.index
        geometry.setAttribute('position', quad.getAttribute('position'))
        geometry.setAttribute('uv', quad.getAttribute('uv'))

        const random = new Random(2024)
        const offsets = new Float32Array(count * 3)
        const seeds = new Float32Array(count)
        for (let i = 0; i < count; i++) {
            offsets[i * 3] = random.next()
            offsets[i * 3 + 1] = random.next()
            offsets[i * 3 + 2] = random.next()
            seeds[i] = random.next()
        }
        geometry.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offsets, 3))
        geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1))
        geometry.instanceCount = count
        this.geometry = geometry

        this.mesh = new THREE.Mesh(geometry, this.material)
        this.mesh.frustumCulled = false // la posición real la calcula el shader: Three.js no la conoce
        this.mesh.renderOrder = 10 // después de lo opaco y de los letreros
        this.group.add(this.mesh)
    }

    update(camera, elapsed, viewportHeight) {
        if (!this.group.visible) return
        // Las gotas avanzan con la velocidad de ahora; mod() en el shader las mantiene en el volumen
        const delta = Math.min(elapsed - (this.elapsed ?? elapsed), 0.1)
        this.elapsed = elapsed
        const wind = this.uniforms.uWind.value
        const travel = this.uniforms.uTravel.value
        travel.x += wind.x * delta
        travel.y -= this.uniforms.uSpeed.value * delta
        travel.z += wind.y * delta
        this.uniforms.uCenter.value.copy(camera.position)
        this.uniforms.uPixelAngle.value = (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)) / viewportHeight
        this.#updateLights()
    }

    /** Copia a los uniforms las luces visibles (posición de mundo, alcance y color × intensidad). */
    #updateLights() {
        const positions = this.uniforms.uLightPosition.value
        const colors = this.uniforms.uLightColor.value
        let n = 0
        for (const light of this.lightSources) {
            if (n === Rain.MAX_LIGHTS) break
            if (!light.visible || !light.parent?.visible) continue
            light.getWorldPosition(this.#position)
            positions[n].set(this.#position.x, this.#position.y, this.#position.z, light.distance || 60)
            colors[n].copy(light.color).multiplyScalar(light.intensity)
            n++
        }
        for (let i = n; i < Rain.MAX_LIGHTS; i++) positions[i].w = 0
    }

    #position = new THREE.Vector3()

    setDebug(folder) {
        if (!folder) return
        const u = this.uniforms
        folder.add(u.uSpeed, 'value', 0, 30, 0.1).name('Velocidad (m/s)')
        folder.add(u.uWind.value, 'x', -10, 10, 0.1).name('Viento X (m/s)')
        folder.add(u.uWind.value, 'y', -10, 10, 0.1).name('Viento Z (m/s)')
        folder.add(u.uLength, 'value', 0.05, 3, 0.01).name('Largo (m)')
        folder.add(u.uWidth, 'value', 0.002, 0.05, 0.001).name('Ancho (m)')
        folder.add(u.uOpacity, 'value', 0, 3, 0.01).name('Opacidad')
        folder.add(u.uScatter, 'value', 0, 0.2, 0.001).name('Dispersión de las luces')
        folder.addColor(u.uAmbient, 'value').name('Luz ambiente')
    }

    dispose() {
        this.geometry?.dispose()
        this.material.dispose()
        this.group.removeFromParent()
    }
}
