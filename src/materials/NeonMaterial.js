import * as THREE from 'three'
import fragmentPars from '../shaders/neon/fragment_pars.glsl'
import fragmentFlicker from '../shaders/neon/fragment_flicker.glsl'
import fragmentFogAdditive from '../shaders/neon/fragment_fog_additive.glsl'

/**
 * NeonMaterial — letrero que EMITE luz: MeshBasicMaterial (sin iluminación) + parpadeo (Fase 7).
 *
 * Emisión vs. iluminación: un material emisivo solo decide el color de SUS píxeles. No ilumina
 * nada a su alrededor: para eso el renderer tendría que saber que es una fuente de luz y evaluarla
 * en el shader de los demás objetos (eso es una Light). Por eso los letreros grandes llevan una
 * PointLight al lado (Signage), y el resto solo brilla.
 *
 * Dos modos:
 *   additive: true  → tubos de neón sobre fondo negro, mezcla aditiva (el negro no suma nada).
 *                     La niebla se sustituye: apaga en vez de teñir (fragment_fog_additive.glsl).
 *   additive: false → caja de luz opaca (panel retroiluminado con texto).
 *
 * El brillo es HDR: color × intensidad puede pasar de 1, y el bloom de la Fase 8 lo hará resplandecer.
 */
export default class NeonMaterial extends THREE.MeshBasicMaterial {
    static time = { value: 0 } // compartido: un solo update por frame para todos los letreros
    static energy = { value: 1 }

    /**
     * @param {object} options
     * @param {THREE.Texture} options.map  dibujo del letrero (CanvasTexture)
     * @param {number} options.intensity   brillo (lineal)
     * @param {boolean} options.additive
     * @param {'none'|'buzz'|'broken'} options.flicker
     * @param {number} options.segments    caracteres que fallan por separado
     * @param {boolean} options.vertical
     * @param {number} options.seed
     */
    constructor({ map, intensity = 2, additive = false, flicker = 'none', segments = 1, vertical = false, seed = 0 }) {
        super({
            map,
            color: new THREE.Color(intensity, intensity, intensity),
            side: THREE.DoubleSide, // los letreros en bandera se ven desde los dos lados de la calle
            transparent: additive,
            blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
            depthWrite: !additive // lo aditivo no debe tapar a lo que se dibuje después
        })
        this.additive = additive
        this.uniforms = {
            uTime: NeonMaterial.time,
            uEnergy: NeonMaterial.energy,
            uSeed: { value: seed },
            uFlickerMode: { value: { none: 0, buzz: 1, broken: 2 }[flicker] ?? 0 },
            uSegments: { value: segments },
            uSegmentAxis: { value: vertical ? 1 : 0 }
        }

        this.onBeforeCompile = (shader) => {
            Object.assign(shader.uniforms, this.uniforms)
            shader.fragmentShader = shader.fragmentShader
                .replace('#include <common>', `#include <common>\n${fragmentPars}`)
                .replace('#include <map_fragment>', `#include <map_fragment>\n${fragmentFlicker}`)
            if (additive) shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>', fragmentFogAdditive)
        }
    }

    customProgramCacheKey() {
        return `neon-v2-${this.additive ? 'add' : 'box'}`
    }
}
