import * as THREE from 'three'

/**
 * Sky — cúpula con un gradiente vertical: horizonte → franja media → cénit.
 *
 * Fase 4: el gradiente se guarda en COLORES POR VÉRTICE (atributo `color`) y la GPU
 * los interpola entre vértices: sin texturas ni shaders propios. En la Fase 10 se
 * sustituye por un shader con nubes de ruido.
 *
 *   - side: BackSide      → vemos el interior de la esfera
 *   - fog: false          → la niebla no la tiñe (ya tiene el color del horizonte)
 *   - depthWrite: false   → no tapa nada; renderOrder -1 la dibuja la primera
 *   - sigue a la cámara   → nunca se alcanza su borde (parece infinita)
 */
export default class Sky {
    constructor(radius = 3000) {
        this.geometry = new THREE.SphereGeometry(radius, 48, 48)
        this.material = new THREE.MeshBasicMaterial({
            vertexColors: true,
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

    update(camera) {
        this.mesh.position.copy(camera.position)
    }

    dispose() {
        this.mesh.removeFromParent()
        this.geometry.dispose()
        this.material.dispose()
    }
}
