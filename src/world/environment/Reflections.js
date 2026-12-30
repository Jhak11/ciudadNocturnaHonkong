import * as THREE from 'three'

/**
 * Reflections — environment map de la ciudad, capturado desde la avenida (Fase 6).
 *
 *   1. CubeCamera: 6 cámaras de 90° (±X, ±Y, ±Z) renderizan la escena a un cubemap
 *   2. PMREMGenerator: lo prefiltra en varios niveles de desenfoque, uno por rugosidad
 *      ("Prefiltered Mipmapped Radiance Environment Map"). Una superficie rugosa lee un
 *      nivel borroso; un charco, el nítido. Así un solo texture lookup aproxima la integral
 *      de la luz reflejada sobre el lóbulo especular.
 *
 * No se captura en cada frame: 6 renders de la escena entera cuestan más que el frame normal. Al
 * construir la ciudad o cambiar de look se hace de golpe (`capture`); con la escena en marcha (otra
 * hora, otro clima, la cámara lejos), una cara por frame (`start` y `step`), y no da un tirón.
 *
 * Limitación: el reflejo es el que se ve DESDE `position`. Un charco a 200 m refleja lo que
 * se vería desde ese punto, no desde el charco (falta paralaje). En una superficie rugosa y
 * mojada apenas se nota; en un espejo perfecto sí. El reflejo exacto exige renderizar la
 * escena reflejada cada frame (Reflector / SSR): el doble de coste.
 */
export default class Reflections {
    constructor(renderer, scene, { position = [0, 2, -40], resolution = 256 } = {}) {
        this.renderer = renderer
        this.scene = scene
        this.position = new THREE.Vector3(...position)

        // HalfFloat: guarda valores > 1 (ventanas y neón HDR) sin recortarlos
        this.cubeTarget = new THREE.WebGLCubeRenderTarget(resolution, { type: THREE.HalfFloatType })
        this.cubeCamera = new THREE.CubeCamera(1, 4000, this.cubeTarget)
        this.cubeCamera.position.copy(this.position)
        this.pmrem = new THREE.PMREMGenerator(renderer)
        this.envMap = null
        this.face = null // cara que toca en la captura repartida
    }

    /**
     * @param {THREE.Object3D[]} hide  objetos que no deben salir en el reflejo
     *   (el propio suelo: no se refleja a sí mismo y taparía la mitad inferior)
     */
    capture(hide = []) {
        this.face = null // anula la repartida
        const visibility = hide.map((object) => object.visible)
        hide.forEach((object) => (object.visible = false))

        this.cubeCamera.update(this.renderer, this.scene)

        hide.forEach((object, i) => (object.visible = visibility[i]))

        this.target?.dispose()
        this.target = this.pmrem.fromCubemap(this.cubeTarget.texture)
        this.envMap = this.target.texture
        return this.envMap
    }

    /** Empieza una captura repartida: seis frames para las caras y uno para el filtrado. */
    start() {
        this.face = 0
    }

    /** Siguiente paso de la captura en curso. El reflejo anterior se ve hasta que acaba el nuevo. */
    step(hide = []) {
        if (this.face === null) return
        if (this.face === 6) {
            this.face = null
            this.pmrem.fromCubemap(this.cubeTarget.texture, this.target) // mismo destino: los materiales no se tocan
            return
        }
        const { renderer, cubeCamera } = this
        const visibility = hide.map((object) => object.visible)
        hide.forEach((object) => (object.visible = false))
        cubeCamera.updateMatrixWorld()
        const shadows = renderer.shadowMap.autoUpdate
        renderer.shadowMap.autoUpdate = false // valen las del frame anterior
        renderer.setRenderTarget(this.cubeTarget, this.face)
        renderer.render(this.scene, cubeCamera.children[this.face])
        renderer.setRenderTarget(null)
        renderer.shadowMap.autoUpdate = shadows
        hide.forEach((object, i) => (object.visible = visibility[i]))
        this.face++
    }

    /** Reflejo negro del mismo tamaño que el real: ocupa su sitio mientras se compilan los materiales. */
    blank() {
        this.target = this.pmrem.fromCubemap(this.cubeTarget.texture)
        return (this.envMap = this.target.texture)
    }

    dispose() {
        this.target?.dispose()
        this.cubeTarget.dispose()
        this.pmrem.dispose()
    }
}
