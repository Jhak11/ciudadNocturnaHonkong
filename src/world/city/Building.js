import * as THREE from 'three'
import { rectWidth, rectDepth, rectCenter } from '../../utils/rect.js'

/**
 * Building — representación 3D de un edificio del plan: un mesh por masa.
 *
 * Todas las masas de todos los edificios COMPARTEN una única geometría
 * 1×1×1 con el pivote en la base; cada mesh se diferencia por position y scale.
 * Desde la Fase 3 se usa solo con `?instancing=0`, como referencia para comparar:
 * por defecto las masas se dibujan con BuildingInstances (un InstancedMesh).
 */
export default class Building {
    static #geometry = null

    static get geometry() {
        if (!Building.#geometry) {
            // translate: el origen pasa de estar en el centro a estar en la base
            Building.#geometry = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)
        }
        return Building.#geometry
    }

    /**
     * @param {object} spec  { name, zone, archetype, masses[] } (de CityPlanner)
     * @param {(mass, spec) => THREE.Material} materialFor
     */
    constructor(spec, materialFor) {
        this.spec = spec
        this.group = new THREE.Group()
        this.group.name = spec.name

        for (const mass of spec.masses) {
            const [cx, cz] = rectCenter(mass.rect)
            const mesh = new THREE.Mesh(Building.geometry, materialFor(mass, spec))
            mesh.position.set(cx, mass.y, cz)
            mesh.scale.set(rectWidth(mass.rect), mass.height, rectDepth(mass.rect))
            mesh.userData = { role: mass.role, zone: spec.zone, building: spec.name }
            // Estático: se calcula la matriz una vez y no en cada frame
            mesh.matrixAutoUpdate = false
            mesh.updateMatrix()
            this.group.add(mesh)
        }
    }

    /** Caja envolvente en coordenadas de mundo (para el culling por cámara). */
    static boundsOf(spec, target = new THREE.Box3()) {
        target.makeEmpty()
        for (const mass of spec.masses) {
            target.expandByPoint(new THREE.Vector3(mass.rect[0], mass.y, mass.rect[1]))
            target.expandByPoint(new THREE.Vector3(mass.rect[2], mass.y + mass.height, mass.rect[3]))
        }
        return target
    }

    static disposeShared() {
        Building.#geometry?.dispose()
        Building.#geometry = null
    }
}
