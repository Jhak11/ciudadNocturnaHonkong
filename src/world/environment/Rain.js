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
 * Material: ShaderMaterial propio (la lluvia no necesita PBR: es luz dispersada por el agua),
 * mezcla aditiva, depthWrite false (las gotas no se tapan entre sí ni ocultan lo de detrás),
 * depthTest true (los edificios sí las tapan).
 */
export default class Rain {
    constructor(params) {
        this.group = new THREE.Group()
        this.group.name = 'Lluvia'
        this.uniforms = THREE.UniformsUtils.merge([
            THREE.UniformsLib.fog,
            {
                uTime: { value: 0 },
                uVolume: { value: new THREE.Vector3() },
                uCenter: { value: new THREE.Vector3() },
                uSpeed: { value: 9 },
                uWind: { value: new THREE.Vector2() },
                uLength: { value: 0.6 },
                uWidth: { value: 0.012 },
                uPixelAngle: { value: 0.001 },
                uColor: { value: new THREE.Color() },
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
        u.uColor.value.set(params.color)
        u.uOpacity.value = params.opacity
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
        this.uniforms.uTime.value = elapsed
        this.uniforms.uCenter.value.copy(camera.position)
        this.uniforms.uPixelAngle.value = (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)) / viewportHeight
    }

    setDebug(folder) {
        if (!folder) return
        const u = this.uniforms
        folder.add(u.uSpeed, 'value', 0, 30, 0.1).name('Velocidad (m/s)')
        folder.add(u.uWind.value, 'x', -10, 10, 0.1).name('Viento X (m/s)')
        folder.add(u.uWind.value, 'y', -10, 10, 0.1).name('Viento Z (m/s)')
        folder.add(u.uLength, 'value', 0.05, 3, 0.01).name('Largo (m)')
        folder.add(u.uWidth, 'value', 0.002, 0.05, 0.001).name('Ancho (m)')
        folder.add(u.uOpacity, 'value', 0, 3, 0.01).name('Opacidad')
        folder.addColor({ color: '#' + u.uColor.value.getHexString() }, 'color').name('Color').onChange((c) => u.uColor.value.set(c))
    }

    dispose() {
        this.geometry?.dispose()
        this.material.dispose()
        this.group.removeFromParent()
    }
}
