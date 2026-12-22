import * as THREE from 'three'

const SEGMENTS = 48

/**
 * Lightning — un relámpago: el rayo dibujado, el destello en las nubes y el golpe de luz ambiente.
 *
 * Rayo: línea quebrada por desplazamiento del punto medio (se parte cada tramo por la mitad y se
 * mueve al azar, cada vez menos), convertida en cinta que mira a la cámara. Está lejos y es opaca a
 * la profundidad: los edificios la tapan.
 *
 * El mesh siempre está en la escena, con brillo 0: así su shader se compila al cargar y el primer
 * rayo no da un tirón. No se añade ninguna luz: se sube un momento la hemisférica.
 *
 * Fotosensibilidad: dos pulsos por rayo y al menos 1,2 s entre rayos → nunca más de 3 destellos/s.
 */
export default class Lightning {
    constructor(scene, sky, lighting) {
        this.sky = sky
        this.lighting = lighting
        this.soft = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        this.geometry = new THREE.BufferGeometry()
        this.positions = new THREE.BufferAttribute(new Float32Array((SEGMENTS + 1) * 6), 3)
        this.geometry.setAttribute('position', this.positions)
        const index = []
        for (let i = 0; i < SEGMENTS; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
        this.geometry.setIndex(index)
        this.material = new THREE.MeshBasicMaterial({ color: 0x000000, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide })
        this.mesh = new THREE.Mesh(this.geometry, this.material)
        this.mesh.name = 'Relámpago'
        this.mesh.frustumCulled = false
        scene.add(this.mesh)
        this.time = Infinity
        this.color = new THREE.Color('#b9c8ff')
    }

    /** @returns {number|null} distancia en metros (para el trueno), o null si aún dura el anterior */
    strike(camera) {
        if (this.time < 1.2) return null
        const forward = camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize()
        const angle = Math.atan2(forward.x, forward.z) + (Math.random() - 0.5) * 1.1
        const distance = 700 + Math.random() * 1300
        const [dx, dz] = [Math.sin(angle), Math.cos(angle)]
        this.#build(camera.position.x + dx * distance, camera.position.z + dz * distance, -dz, dx, distance)
        this.sky.uniforms.uFlashDirection.value.set(dx, 0.25, dz).normalize()
        if (this.time === Infinity) this.base = this.lighting.hemisphere.intensity
        this.time = 0
        return distance
    }

    #build(x, z, sx, sz, distance) {
        const top = 480 + distance * 0.25
        let offsets = [0, (Math.random() - 0.5) * 160]
        for (let spread = 70; offsets.length <= SEGMENTS; spread *= 0.55) {
            offsets = offsets.flatMap((v, i) => (i === offsets.length - 1 ? [v] : [v, (v + offsets[i + 1]) / 2 + (Math.random() - 0.5) * spread]))
        }
        const width = distance * 0.0022
        for (let i = 0; i <= SEGMENTS; i++) {
            const k = i / SEGMENTS
            const o = offsets[Math.round(k * (offsets.length - 1))]
            const w = width * (1 - 0.6 * k)
            this.positions.setXYZ(i * 2, x + sx * (o - w), top * (1 - k), z + sz * (o - w))
            this.positions.setXYZ(i * 2 + 1, x + sx * (o + w), top * (1 - k), z + sz * (o + w))
        }
        this.positions.needsUpdate = true
    }

    update(delta) {
        if (this.time === Infinity) return
        this.time += delta
        const t = this.time
        const pulse = this.soft ? 0.35 * Math.exp(-t * 2) : Math.exp(-t * 9) + (t > 0.24 ? 0.75 * Math.exp(-(t - 0.24) * 6) : 0)
        this.#apply(pulse)
        if (t > 1.6) this.cancel()
    }

    #apply(pulse) {
        this.material.color.copy(this.color).multiplyScalar(pulse > 0.04 ? pulse * 14 : 0)
        this.sky.uniforms.uFlash.value = pulse
        this.lighting.hemisphere.intensity = this.base + pulse * 1.5
    }

    /** Lo apaga y devuelve la luz ambiente a su valor (también al cambiar de look). */
    cancel() {
        if (this.time === Infinity) return
        this.#apply(0)
        this.time = Infinity
    }

    dispose() {
        this.mesh.removeFromParent()
        this.geometry.dispose()
        this.material.dispose()
    }
}
