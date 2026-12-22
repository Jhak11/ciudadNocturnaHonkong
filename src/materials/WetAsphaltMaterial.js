import * as THREE from 'three'
import vertexPars from '../shaders/asphalt/vertex_pars.glsl'
import vertexMain from '../shaders/asphalt/vertex_main.glsl'
import fragmentPars from '../shaders/asphalt/fragment_pars.glsl'
import fragmentAlbedo from '../shaders/asphalt/fragment_albedo.glsl'
import fragmentRoughness from '../shaders/asphalt/fragment_roughness.glsl'
import fragmentNormal from '../shaders/asphalt/fragment_normal.glsl'

/**
 * WetAsphaltMaterial — MeshStandardMaterial de una superficie mojada por la lluvia (Fase 6).
 *
 * Como WindowMaterial, amplía el shader estándar con onBeforeCompile. Lo que cambia la lluvia:
 *   albedo     → más oscuro (el agua llena los poros)
 *   rugosidad  → baja (película de agua) y casi 0 en los charcos (espejo)
 *   normal     → grano del asfalto fuera de los charcos (el agua es plana)
 * Los charcos son un fBm en coordenadas de MUNDO: atraviesan calzada, marcas y vías sin
 * cortes, porque todas las superficies evalúan el mismo campo de ruido.
 *
 * ¿Qué refleja? Dos cosas, con costes muy distintos:
 *   - Las luces reales (farolas): su brillo especular se calcula analíticamente → reflejo exacto.
 *   - El resto de la ciudad (ventanas, neón, cielo): un environment map capturado UNA vez
 *     desde la avenida (Reflections). Barato, pero el reflejo es el visto desde ese punto.
 *
 * Uniforms globales (todas las superficies): humedad, escala de charcos, relieve.
 * Por superficie (cada material): wetAmount, puddleAmount.
 */
export default class WetAsphaltMaterial extends THREE.MeshStandardMaterial {
    /** Compartidos por referencia entre todos los materiales: un solo control en la GUI. */
    static shared = {
        uWetness: { value: 1 },
        uPuddleScale: { value: 0.08 },
        uBumpStrength: { value: 0.1 },
        uTime: { value: 0 },
        uRipples: { value: 0 } // Fase 9: lo enciende la lluvia
    }

    /**
     * @param {object} parameters  los de MeshStandardMaterial
     * @param {{ wet?: number, puddles?: number }} wetness  cuánto se moja y cuántos charcos tiene
     */
    constructor(parameters = {}, { wet = 1, puddles = 0 } = {}) {
        super({ roughness: 0.9, ...parameters })
        this.uniforms = {
            ...WetAsphaltMaterial.shared,
            uWetAmount: { value: wet },
            uPuddleAmount: { value: puddles }
        }

        this.onBeforeCompile = (shader) => {
            Object.assign(shader.uniforms, this.uniforms)
            shader.vertexShader = WetAsphaltMaterial.#inject(shader.vertexShader, {
                '#include <common>': vertexPars,
                '#include <begin_vertex>': vertexMain
            })
            shader.fragmentShader = WetAsphaltMaterial.#inject(shader.fragmentShader, {
                '#include <common>': fragmentPars,
                '#include <map_fragment>': fragmentAlbedo,
                '#include <roughnessmap_fragment>': fragmentRoughness,
                '#include <normal_fragment_maps>': fragmentNormal
            })
        }
    }

    static #inject(source, chunks) {
        for (const [marker, code] of Object.entries(chunks)) {
            if (!source.includes(marker)) throw new Error(`WetAsphaltMaterial: no se encontró ${marker} en el shader`)
            source = source.replace(marker, `${marker}\n${code}`)
        }
        return source
    }

    customProgramCacheKey() {
        return 'wet-asphalt-v1'
    }

    static setDebug(folder) {
        if (!folder) return
        const s = WetAsphaltMaterial.shared
        folder.add(s.uWetness, 'value', 0, 1, 0.01).name('Humedad')
        folder.add(s.uPuddleScale, 'value', 0.01, 0.3, 0.005).name('Escala de charcos (1/m)')
        folder.add(s.uBumpStrength, 'value', 0, 0.5, 0.01).name('Relieve del grano')
        folder.add(s.uRipples, 'value', 0, 2, 0.01).name('Ondas de lluvia')
    }
}
