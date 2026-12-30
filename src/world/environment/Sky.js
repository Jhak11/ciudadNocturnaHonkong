import * as THREE from 'three'
import vertexShader from '../../shaders/sky/vertex.glsl'
import fragmentShader from '../../shaders/sky/fragment.glsl'
import skyUniforms from '../../materials/skyUniforms.js'

/**
 * Sky — cúpula con un gradiente vertical: horizonte → franja media → cénit.
 *
 * Fase 4: gradiente calibrado con la referencia.
 * Fase 10: capa de nubes de tormenta (fBm con domain warping) proyectada sobre un plano horizontal,
 * iluminada desde abajo por la ciudad. `setClouds(null)` → solo el gradiente.
 * Día y noche: el gradiente se calcula por píxel con uniforms (antes, colores por vértice), así que
 * cambiar de hora no toca la geometría. Se añaden sol, luna y estrellas (setLight).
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
            ...skyUniforms, // compartidos con el vidrio de las fachadas
            uDay: { value: 0 },
            uSunColor: { value: new THREE.Color(0, 0, 0) },
            uMoon: { value: new THREE.Vector3(0, 1, 0) },
            uMoonLight: { value: 0 },
            uStars: { value: 0 },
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
        const u = this.uniforms
        u.uZenith.value.set(zenith)
        u.uMiddle.value.set(middle)
        u.uHorizon.value.set(horizon)
        u.uMiddleAt.value = middleAt
        u.uZenithAt.value = zenithAt
    }

    /** Cielo de una hora. @param {object} light  DayCycle.light(): colores lineales [r, g, b] */
    setLight(light) {
        const u = this.uniforms
        u.uZenith.value.fromArray(light.zenith)
        u.uMiddle.value.fromArray(light.middle)
        u.uHorizon.value.fromArray(light.horizon)
        u.uGlow.value.fromArray(light.glow)
        u.uCloudLit.value.fromArray(light.cloudLit)
        u.uCloudShadow.value.fromArray(light.cloudShadow)
        u.uDay.value = light.day
        u.uSun.value.fromArray(light.sun)
        u.uSunColor.value.fromArray(light.key).multiplyScalar(light.isSun ? 5 * light.keyLight * light.clear : 0)
        u.uMoon.value.fromArray(light.moon)
        u.uMoonLight.value = light.isSun ? 0 : light.keyLight * light.clear
        u.uStars.value = light.stars * light.clear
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
