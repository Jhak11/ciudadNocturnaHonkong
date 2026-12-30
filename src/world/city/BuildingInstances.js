import * as THREE from 'three'
import { rectWidth, rectDepth, rectCenter } from '../../utils/rect.js'
import Building from './Building.js'
import BuildingLights from './layout/BuildingLights.js'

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
 *   aWindowStyle = (ancho de ventana, alto de ventana, tipología + 10 × marco, escaparate)
 * y otros dos con su luz (layout/BuildingLights):
 *   aWindowLight = (color de la luz de las ventanas, brillo)
 *   aOutline     = (color del contorno LED, modo; 0 = sin contorno)
 */
export default class BuildingInstances {
    /**
     * @param {object[]} specs  edificios de CityPlanner ({ name, zone, masses[] })
     * @param {(mass, spec) => THREE.Color} colorFor
     * @param {(mass, spec) => object|null} windowsFor  tipología de config.facades.windows (null = sin ventanas)
     * @param {THREE.Material} material  compartido entre reconstrucciones (la GUI lo controla)
     * @param {(spec) => object[]} massesOf  qué cajas de cada edificio se dibujan
     */
    constructor(specs, colorFor, windowsFor, material, massesOf = (spec) => spec.masses) {
        // Lista plana: instanceId → { spec, mass }. Sirve para recolorear y, con Raycaster
        // (que devuelve intersection.instanceId), para saber qué edificio se ha tocado.
        this.items = specs.flatMap((spec, index) => massesOf(spec).map((mass) => ({ spec, mass, index })))

        // Geometría propia (24 vértices): los atributos de instancia no deben ir en la caja
        // compartida, que también usan los meshes del modo sin instanciar.
        this.geometry = Building.geometry.clone()
        this.#setWindowAttributes(windowsFor)
        this.#setLightAttributes()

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
            const seed = (index * 7919) % 997 // entera (ver `flat` en el shader); la misma para todas las masas del edificio
            windowData[i * 4 + 3] = seed
            const w = windowsFor(mass, spec)
            if (!w) return // alto de piso 0 → el shader no dibuja ventanas
            windowData.set([w.floor, w.bay, w.lit, seed], i * 4)
            style.set([w.width, w.height, w.type + 10 * (w.frame ?? 0), w.type === 4 ? w.ground : w.storefront && !mass.raised ? 1 : 0], i * 4) // w: escaparate (0/1) o, en pareadas, alto de la planta baja
        })
        this.geometry.setAttribute('aWindow', new THREE.InstancedBufferAttribute(windowData, 4))
        this.geometry.setAttribute('aWindowStyle', new THREE.InstancedBufferAttribute(style, 4))
    }

    #setLightAttributes() {
        const n = this.items.length
        const windowLight = new Float32Array(n * 4)
        const outlines = new Float32Array(n * 4)
        const color = new THREE.Color()
        this.items.forEach(({ spec, mass }, i) => {
            const light = BuildingLights.windows(spec)
            color.set(light.color)
            // Misma luminancia para todos: cambia el tono, no cuánta luz da un edificio
            color.multiplyScalar(0.6 / (0.2126 * color.r + 0.7152 * color.g + 0.0722 * color.b))
            windowLight.set([color.r, color.g, color.b, light.level], i * 4)
            const outline = BuildingLights.outline(mass, spec)
            if (outline) outlines.set([...color.set(outline.color).toArray(), outline.mode], i * 4)
        })
        this.geometry.setAttribute('aWindowLight', new THREE.InstancedBufferAttribute(windowLight, 4))
        this.geometry.setAttribute('aOutline', new THREE.InstancedBufferAttribute(outlines, 4))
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
