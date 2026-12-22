import * as THREE from 'three'
import { rectWidth, rectDepth, rectCenter } from '../../utils/rect.js'
import Building from './Building.js'

/**
 * BuildingInstances — TODAS las masas de todos los edificios en un único THREE.InstancedMesh.
 *
 * Con meshes separados (Building.js) la CPU emite un draw call por masa: ~1200 por frame.
 * Con instanciado se envía UNA vez la geometría (la caja 1×1×1 compartida) y un búfer
 * con una matriz 4×4 por instancia: la GPU dibuja las 1200 cajas en un solo draw call.
 *
 *   instancia i  →  matriz = traslación(centro, base) · escala(ancho, alto, fondo)
 *                →  color  = instanceColor[i] (multiplica el color del material, que es blanco)
 *
 * El color por instancia sustituye a los materiales por rol/zona: así un único material
 * (y un único draw call) sirve para todos los modos de color.
 *
 * Limitación: todas las instancias comparten geometría y material. Un edificio con otro
 * shader (p. ej. el hero con detalle propio) tendrá que ir en otro InstancedMesh o en un mesh aparte.
 */
export default class BuildingInstances {
    /**
     * @param {object[]} specs  edificios de CityPlanner ({ name, zone, masses[] })
     * @param {(mass, spec) => THREE.Color} colorFor
     */
    constructor(specs, colorFor) {
        // Lista plana: instanceId → { spec, mass }. Sirve para recolorear y, con Raycaster
        // (que devuelve intersection.instanceId), para saber qué edificio se ha tocado.
        this.items = specs.flatMap((spec) => spec.masses.map((mass) => ({ spec, mass })))

        this.material = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 })
        this.mesh = new THREE.InstancedMesh(Building.geometry, this.material, this.items.length)
        this.mesh.name = 'Edificios (instanciados)'
        // Estático: las matrices se escriben una vez. (DynamicDrawUsage sería para moverlas cada frame.)
        this.mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage)
        this.mesh.matrixAutoUpdate = false

        const matrix = new THREE.Matrix4()
        const position = new THREE.Vector3()
        const scale = new THREE.Vector3()
        const rotation = new THREE.Quaternion() // identidad: las masas están alineadas a los ejes

        this.items.forEach(({ mass }, i) => {
            const [cx, cz] = rectCenter(mass.rect)
            position.set(cx, mass.y, cz)
            scale.set(rectWidth(mass.rect), mass.height, rectDepth(mass.rect))
            this.mesh.setMatrixAt(i, matrix.compose(position, rotation, scale))
        })

        this.setColors(colorFor)

        // Esfera envolvente de TODAS las instancias: el frustum culling de Three.js
        // decide con ella si dibuja el InstancedMesh entero (no instancia por instancia).
        this.mesh.computeBoundingSphere()
    }

    /** Reescribe el color de cada instancia (cambio de modo de color sin reconstruir). */
    setColors(colorFor) {
        this.items.forEach(({ spec, mass }, i) => this.mesh.setColorAt(i, colorFor(mass, spec)))
        this.mesh.instanceColor.needsUpdate = true // sube el búfer de colores a la GPU
    }

    /** Datos del edificio de una instancia (p. ej. de un Raycaster). */
    infoAt(instanceId) {
        const { spec, mass } = this.items[instanceId]
        return { building: spec.name, zone: spec.zone, role: mass.role }
    }

    dispose() {
        // La geometría es la compartida de Building: la libera Building.disposeShared()
        this.mesh.dispose() // libera los búferes de instancias
        this.material.dispose()
        this.mesh.removeFromParent()
    }
}
