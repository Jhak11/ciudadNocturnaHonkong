import * as THREE from 'three'
import vertexShader from '../../shaders/sky/vertex.glsl'
import fragmentShader from '../../shaders/sky/fragment.glsl'

/**
 * Sky — cúpula con un gradiente vertical: horizonte → franja media → cénit.
 *
 * Fase 4: el gradiente se guarda en COLORES POR VÉRTICE (atributo `color`) y la GPU
 * los interpola entre vértices.
 * Fase 10: un ShaderMaterial conserva ese gradiente (calibrado con la referencia) y le suma una
 * capa de nubes de tormenta (fBm con domain warping) proyectada sobre un plano horizontal,
 * iluminada desde abajo por la ciudad. `setClouds(null)` → solo el gradiente.
 *
 *   - side: BackSide      → vemos el interior de la esfera
 *   - fog: false          → la niebla no la tiñe (ya tiene el color del horizonte)
 *   - depthWrite: false   → no tapa nada; renderOrder -1 la dibuja la primera
 *   - sigue a la cámara   → nunca se alcanza su borde (parece infinita)
 */
export default class Sky {
    constructor(radius = 3000) {
        this.geometry = new THREE.SphereGeometry(radius, 48, 48)
        this.uniforms = {
            uTime: { value: 0 },
            uCloudCover: { value: 0 },
            uCloudScale: { value: 1 },
            uCloudWind: { value: new THREE.Vector2() },
            uCloudLit: { value: new THREE.Color() },
            uCloudShadow: { value: new THREE.Color() },
            uCloudOpacity: { value: 0 },
            uHaze: { value: 0 },
            uHazeColor: { value: new THREE.Color() },
            uFlash: { value: 0 },
            uFlashDirection: { value: new THREE.Vector3(0, 0, 1) }
        }
        this.material = new THREE.ShaderMaterial({
            vertexShader,
            fragmentShader,
            uniforms: this.uniforms,
            side: THREE.BackSide,
            fog: false,
            depthWrite: false
        })
        this.mesh = new THREE.Mesh(this.geometry, this.material)
        this.mesh.name = 'Cielo'
        this.mesh.renderOrder = -1
        this.mesh.frustumCulled = false // siempre rodea a la cámara
    }

    /**
     * @param {{ zenith, middle, horizon, middleAt, zenithAt }} colors
     *   middleAt / zenithAt: elevación (seno del ángulo sobre el horizonte, 0–1) donde se alcanza
     *   cada color. Se miden en la referencia: píxel → ángulo con la focal y el pitch de la cámara.
     */
    setColors({ zenith, middle, horizon, middleAt, zenithAt = 1 }) {
        const c = { zenith: new THREE.Color(zenith), middle: new THREE.Color(middle), horizon: new THREE.Color(horizon) }
        const position = this.geometry.attributes.position
        const colors = new Float32Array(position.count * 3)
        const color = new THREE.Color()
        const radius = this.geometry.parameters.radius

        for (let i = 0; i < position.count; i++) {
            // Elevación: 0 en el horizonte, 1 en el cénit (por debajo del horizonte, color del horizonte)
            const e = Math.max(0, position.getY(i) / radius)
            if (e < middleAt) color.lerpColors(c.horizon, c.middle, THREE.MathUtils.smoothstep(e, 0, middleAt))
            else color.lerpColors(c.middle, c.zenith, THREE.MathUtils.smoothstep(e, middleAt, zenithAt))
            color.toArray(colors, i * 3) // THREE.Color ya está en espacio lineal
        }
        this.geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    }

    /** @param {{ cover, scale, wind, lit, shadow, opacity } | null} clouds */
    setClouds(clouds) {
        const u = this.uniforms
        u.uCloudOpacity.value = clouds ? clouds.opacity : 0
        if (!clouds) return
        u.uCloudCover.value = clouds.cover
        u.uCloudScale.value = clouds.scale
        u.uCloudWind.value.set(...clouds.wind)
        u.uCloudLit.value.set(clouds.lit)
        u.uCloudShadow.value.set(clouds.shadow)
    }

    update(camera, elapsed = 0) {
        this.mesh.position.copy(camera.position)
        this.uniforms.uTime.value = elapsed
    }

    setDebug(folder) {
        if (!folder) return
        const u = this.uniforms
        folder.add(u.uCloudCover, 'value', 0, 1, 0.01).name('Nubes · cobertura')
        folder.add(u.uCloudOpacity, 'value', 0, 1, 0.01).name('Nubes · opacidad')
        folder.add(u.uCloudScale, 'value', 0.1, 5, 0.01).name('Nubes · escala')
        folder.addColor(u.uCloudLit, 'value').name('Nubes · base iluminada')
        folder.addColor(u.uCloudShadow, 'value').name('Nubes · sombra')
    }

    dispose() {
        this.mesh.removeFromParent()
        this.geometry.dispose()
        this.material.dispose()
    }
}
