import * as THREE from 'three'
import vertexPars from '../shaders/windows/vertex_pars.glsl'
import vertexMain from '../shaders/windows/vertex_main.glsl'
import fragmentPars from '../shaders/windows/fragment_pars.glsl'
import fragmentAlbedo from '../shaders/windows/fragment_albedo.glsl'
import fragmentRoughness from '../shaders/windows/fragment_roughness.glsl'
import fragmentEmissive from '../shaders/windows/fragment_emissive.glsl'
import fragmentDebug from '../shaders/windows/fragment_debug.glsl'
import skyUniforms from './skyUniforms.js'
import config from '../config/config.js'

/**
 * WindowMaterial — MeshStandardMaterial con ventanas procedurales (Fase 5).
 *
 * No se escribe un shader desde cero: se AMPLÍA el de Three.js con onBeforeCompile.
 * Así se conservan gratis la iluminación PBR, las sombras, la niebla, el instanciado y el
 * tone mapping de la Fase 4. Three.js arma sus shaders con trozos (`#include <map_fragment>`…);
 * aquí se insertan los nuestros justo después de algunos de ellos:
 *
 *   vertex   <common>               + atributos y varyings          (vertex_pars.glsl)
 *            <begin_vertex>         + coordenadas de fachada en metros (vertex_main.glsl)
 *   fragment <common>               + uniforms, random(), computeFacade() (fragment_pars.glsl)
 *            <map_fragment>         + albedo: pared / balcón / vidrio (fragment_albedo.glsl)
 *            <roughnessmap_fragment>+ vidrio liso                    (fragment_roughness.glsl)
 *            <emissivemap_fragment> + luz de las ventanas y cielo reflejado (fragment_emissive.glsl)
 *            <dithering_fragment>   + vistas de depuración          (fragment_debug.glsl)
 *
 * fragment_pars reparte el trabajo: fragment_shapes (la forma de cada tipología), fragment_interior
 * (habitaciones y cortinas) y fragment_outline (contornos LED).
 *
 * Los datos de cada masa (alto de piso, módulo, tipología…) llegan como atributos de instancia:
 * ver BuildingInstances. Sin esos atributos (alto de piso 0) no se dibujan ventanas.
 */
export default class WindowMaterial extends THREE.MeshStandardMaterial {
    constructor(parameters = {}) {
        super({ color: '#ffffff', roughness: 0.85, ...parameters })

        this.defines.WINDOW_FRAMES = config.facades.frames.length

        // Los uniforms se comparten por referencia: cambiar .value desde la GUI o en update()
        // llega al shader sin recompilar.
        this.uniforms = {
            ...skyUniforms, // el cielo que refleja el vidrio
            uGlassReflection: { value: 1 },
            uWindowsEnabled: { value: 1 },
            uWindowIntensity: { value: 1.1 },
            uWindowLitScale: { value: 1 },
            uWindowFrames: { value: config.facades.frames.map((hex) => new THREE.Color(hex)) },
            uWindowDetail: { value: 1 }, // habitaciones tras el vidrio (config/quality.js)
            uTime: { value: 0 },
            // ?windowDebug=1…4 abre directamente una vista de depuración
            uWindowDebug: { value: Number(new URLSearchParams(window.location.search).get('windowDebug') ?? 0) },
            uBlackout: { value: new THREE.Vector3(-15, 20, 0) },
            uOutlinesEnabled: { value: 1 },
            uOutlineEnergy: { value: 1 }, // hora (City.setLight)
            uOutlineIntensity: { value: 1.2 } // más alto, el tone mapping lo lleva a blanco y se pierde el color
        }

        this.onBeforeCompile = (shader) => {
            Object.assign(shader.uniforms, this.uniforms)
            shader.vertexShader = WindowMaterial.#inject(shader.vertexShader, {
                '#include <common>': vertexPars,
                '#include <begin_vertex>': vertexMain
            })
            shader.fragmentShader = WindowMaterial.#inject(shader.fragmentShader, {
                '#include <common>': fragmentPars,
                '#include <map_fragment>': fragmentAlbedo,
                '#include <roughnessmap_fragment>': fragmentRoughness,
                '#include <emissivemap_fragment>': fragmentEmissive,
                '#include <dithering_fragment>': fragmentDebug
            })
        }
    }

    /** Inserta cada trozo DESPUÉS de su marcador (falla si el marcador no existe: cambio de versión de Three.js). */
    static #inject(source, chunks) {
        for (const [marker, code] of Object.entries(chunks)) {
            if (!source.includes(marker)) throw new Error(`WindowMaterial: no se encontró ${marker} en el shader`)
            source = source.replace(marker, `${marker}\n${code}`)
        }
        return source
    }

    /**
     * Clave de caché del programa: Three.js reutiliza programas compilados entre materiales
     * con el mismo código. Como onBeforeCompile cambia el código, hay que distinguirlo.
     */
    customProgramCacheKey() {
        return 'window-material-v6'
    }

    /** Activa o desactiva las ventanas sin recompilar (uniform, no #define). */
    set windowsEnabled(enabled) {
        this.uniforms.uWindowsEnabled.value = enabled ? 1 : 0
    }

    /** Enciende o apaga los contornos LED, también sin recompilar. */
    set outlinesEnabled(enabled) {
        this.uniforms.uOutlinesEnabled.value = enabled ? 1 : 0
    }

    update(elapsed) {
        this.uniforms.uTime.value = elapsed
    }

    setDebug(folder) {
        if (!folder) return
        const u = this.uniforms
        folder.add(u.uWindowIntensity, 'value', 0, 8, 0.01).name('Brillo')
        folder.add(u.uWindowLitScale, 'value', 0, 3, 0.01).name('Proporción encendida ×')
        folder.add(u.uGlassReflection, 'value', 0, 3, 0.01).name('Reflejo del cielo')
        folder.add(u.uWindowDetail, 'value', 0, 1, 1).name('Interior de las ventanas')
        folder.add(u.uOutlineIntensity, 'value', 0, 8, 0.01).name('Contornos LED · brillo')
        folder
            .add(u.uWindowDebug, 'value', { final: 0, celdas: 1, 'máscara': 2, encendidas: 3, 'filtrado lejano': 4 })
            .name('Vista de depuración')
    }
}
