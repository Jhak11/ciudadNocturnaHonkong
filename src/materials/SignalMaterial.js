import * as THREE from 'three'
import vertexPars from '../shaders/signals/vertex_pars.glsl'

/**
 * SignalMaterial — lentes de los semáforos (Fase 11, sprint D2).
 *
 * Todas las lentes de todos los semáforos son UN InstancedMesh. Cada vértice sabe qué lente es
 * (atributo aLens) y cada instancia a qué grupo pertenece y su desfase (aGroup, aPhase). El vertex
 * shader decide con uTime si la lente está encendida: sin JS por frame, como la lluvia (Fase 9).
 * El color viene de los colores por vértice; encendida brilla con intensidad HDR (bloom, Fase 8).
 */
export default class SignalMaterial extends THREE.MeshBasicMaterial {
    constructor({ on = 5, off = 0.04 } = {}) {
        super({ vertexColors: true })
        this.uniforms = { uTime: { value: 0 }, uOn: { value: on }, uOff: { value: off } }
        this.onBeforeCompile = (shader) => {
            Object.assign(shader.uniforms, this.uniforms)
            shader.vertexShader = shader.vertexShader
                .replace('#include <common>', `#include <common>\n${vertexPars}`)
                .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOn = signalOn(aLens, aGroup, mod(uTime + aPhase, 60.0));')
            shader.fragmentShader = shader.fragmentShader
                .replace('#include <common>', '#include <common>\nuniform float uOn;\nuniform float uOff;\nvarying float vOn;')
                .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(uOff, uOn, vOn);')
        }
    }

    customProgramCacheKey() {
        return 'signal-material-v1'
    }
}
