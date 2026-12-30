import * as THREE from 'three'

/**
 * Uniforms de shaders/includes/sky.glsl. Se comparten por referencia entre la cúpula y el vidrio de las
 * fachadas: Sky los escribe y los dos shaders ven el mismo cielo.
 */
export default {
    uZenith: { value: new THREE.Color() },
    uMiddle: { value: new THREE.Color() },
    uHorizon: { value: new THREE.Color() },
    uMiddleAt: { value: 0.3 },
    uZenithAt: { value: 0.6 },
    uGlow: { value: new THREE.Color(0, 0, 0) },
    uSun: { value: new THREE.Vector3(0, -1, 0) }
}
