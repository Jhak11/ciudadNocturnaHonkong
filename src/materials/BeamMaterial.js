import * as THREE from 'three'
import vertexShader from '../shaders/beam/vertex.glsl'
import fragmentShader from '../shaders/beam/fragment.glsl'

/**
 * BeamMaterial — haz de luz volumétrico falso (Fase 10).
 *
 * Volumetría real (ray marching): por cada píxel se avanza a pasos por el rayo de visión sumando la
 * luz dispersada dentro del cono (decenas de muestras por píxel, y con sombras para que los
 * edificios corten el haz). Volumetría falsa: una sola superficie con un brillo que imita esa suma.
 *
 * Transparencia, la pregunta de la fase: un cono transparente con `side: FrontSide` desaparece desde
 * dentro (solo se ven caras traseras, que se descartan), y con mezcla normal el resultado depende
 * del orden en que se dibujan las caras. Solución:
 *   - side: DoubleSide         → se ve por dentro y por fuera
 *   - blending: Additive       → sumar luz es conmutativo: el orden no importa
 *   - depthWrite: false        → el haz no tapa a otros transparentes (lluvia, letreros)
 *   - depthTest: true          → los edificios sí tapan el haz
 */
export default class BeamMaterial extends THREE.ShaderMaterial {
    constructor({ color = '#cfe6ff', intensity = 0.4, length = 600 } = {}) {
        super({
            vertexShader,
            fragmentShader,
            uniforms: THREE.UniformsUtils.merge([
                THREE.UniformsLib.fog,
                {
                    uColor: { value: new THREE.Color(color) },
                    uIntensity: { value: intensity },
                    uLength: { value: length },
                    uSource: { value: new THREE.Vector3() },
                    uDirection: { value: new THREE.Vector3(0, 1, 0) }
                }
            ]),
            fog: true,
            transparent: true,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        })
    }
}
