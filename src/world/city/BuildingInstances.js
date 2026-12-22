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
 *
 * Fase 5: el material es un WindowMaterial y cada instancia lleva además dos atributos
 * (InstancedBufferAttribute) con los datos de sus ventanas:
 *   aWindow      = (alto de piso, ancho de módulo, proporción encendida, semilla)
 *   aWindowStyle = (ancho de ventana, alto de ventana, tipología, escaparate)
 */
export default class BuildingInstances {
    /**
     * @param {object[]} specs  edificios de CityPlanner ({ name, zone, masses[] })
     * @param {(mass, spec) => THREE.Color} colorFor
     * @param {(mass, spec) => object|null} windowsFor  tipología de config.facades.windows (null = sin ventanas)
     * @param {THREE.Material} material  compartido entre reconstrucciones (la GUI lo controla)
     */
    constructor(specs, colorFor, windowsFor, material) {
        // Lista plana: instanceId → { spec, mass }. Sirve para recolorear y, con Raycaster
        // (que devuelve intersection.instanceId), para saber qué edificio se ha tocado.
        this.items = specs.flatMap((spec, index) => spec.masses.map((mass) => ({ spec, mass, index })))

        // Geometría propia (24 vértices): los atributos de instancia no deben ir en la caja
        // compartida, que también usan los meshes del modo sin instanciar.
        this.geometry = Building.geometry.clone()
        this.#setWindowAttributes(windowsFor)

        this.mesh = new THREE.InstancedMesh(this.geometry, material, this.items.length)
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

    #setWindowAttributes(windowsFor) {
        const n = this.items.length
        const windowData = new Float32Array(n * 4)
        const style = new Float32Array(n * 4)
        this.items.forEach(({ spec, mass, index }, i) => {
            const w = windowsFor(mass, spec)
            if (!w) return // ceros: alto de piso 0 → el shader no dibuja ventanas
            const seed = (index * 7919) % 997 // entera (ver `flat` en el shader); la misma para todas las masas del edificio
            windowData.set([w.floor, w.bay, w.lit, seed], i * 4)
            style.set([w.width, w.height, w.type, w.type === 4 ? w.ground : w.storefront ? 1 : 0], i * 4) // w: escaparate (0/1) o, en pareadas, alto de la planta baja
        })
        this.geometry.setAttribute('aWindow', new THREE.InstancedBufferAttribute(windowData, 4))
        this.geometry.setAttribute('aWindowStyle', new THREE.InstancedBufferAttribute(style, 4))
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
        // El material es de City (se reutiliza entre reconstrucciones)
        this.mesh.dispose() // libera los búferes de instancias
        this.geometry.dispose()
        this.mesh.removeFromParent()
    }
}
