import * as THREE from 'three'
import vertexShader from '../../shaders/sparks/vertex.glsl'
import fragmentShader from '../../shaders/sparks/fragment.glsl'

/**
 * Sparks — chispas y salpicaduras de los golpes.
 *
 * Un solo draw call con sitio para `max` partículas, que se reutilizan en círculo. La CPU solo trabaja
 * al nacer: escribe origen, velocidad y vida; el movimiento lo calcula el vertex shader (como Rain).
 * Sin partículas vivas se dibujan 0 instancias, pero la malla sigue ahí: así el shader se compila al
 * arrancar y no hay tirón en el primer golpe.
 */
export default class Sparks {
    constructor(params) {
        this.params = params
        this.time = 0
        this.next = 0
        this.deadline = 0
        const quad = new THREE.PlaneGeometry(1, 1)
        const g = (this.geometry = new THREE.InstancedBufferGeometry())
        g.index = quad.index
        g.setAttribute('position', quad.attributes.position)
        g.setAttribute('uv', quad.attributes.uv)
        for (const [name, size] of [['aOrigin', 3], ['aVelocity', 3], ['aLife', 4], ['aColor', 3]]) {
            g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(params.max * size), size).setUsage(THREE.DynamicDrawUsage))
        }
        g.instanceCount = 0
        this.material = new THREE.ShaderMaterial({
            vertexShader, fragmentShader, uniforms: { uTime: { value: 0 } },
            transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
        })
        this.mesh = new THREE.Mesh(g, this.material)
        this.mesh.name = 'Chispas'
        this.mesh.frustumCulled = false
    }

    #color = new THREE.Color()
    #direction = new THREE.Vector3()

    /** @param {'metal'|'blood'} kind  @param {THREE.Vector3} position  @param {number} count */
    burst(kind, position, count) {
        const { color, intensity, speed, size, life } = this.params[kind]
        const { aOrigin, aVelocity, aLife, aColor } = this.geometry.attributes
        const pick = ([a, b]) => a + (b - a) * Math.random() ** 1.6
        for (let n = 0; n < count; n++) {
            const i = this.next
            this.next = (this.next + 1) % this.params.max
            const d = this.#direction.randomDirection()
            d.y = Math.abs(d.y) * 0.9 + 0.1 // casi todas hacia arriba
            d.multiplyScalar(pick(speed))
            aOrigin.setXYZ(i, position.x + d.x * 0.05, position.y + d.y * 0.05, position.z + d.z * 0.05)
            aVelocity.setXYZ(i, d.x, d.y, d.z)
            aLife.setXYZW(i, this.time, pick(life), size * (0.6 + Math.random()), 0)
            this.#color.set(color).multiplyScalar(intensity * (0.5 + Math.random()))
            aColor.setXYZ(i, this.#color.r, this.#color.g, this.#color.b)
        }
        for (const attribute of [aOrigin, aVelocity, aLife, aColor]) attribute.needsUpdate = true
        this.deadline = this.time + life[1]
        this.geometry.instanceCount = this.params.max
    }

    update(delta) {
        this.time += delta
        this.material.uniforms.uTime.value = this.time
        if (this.time > this.deadline) this.geometry.instanceCount = 0
    }

    dispose() {
        this.geometry.dispose()
        this.material.dispose()
    }
}
