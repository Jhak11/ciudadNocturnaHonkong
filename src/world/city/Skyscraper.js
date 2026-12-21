import * as THREE from 'three'

/**
 * Skyscraper — un edificio.
 *
 * Fase 2 (greybox): una caja con las dimensiones reales del edificio.
 *
 * Todas las instancias COMPARTEN una única geometría de 1×1×1 y se
 * diferencian por su `scale`. Crear 450 BoxGeometry distintas gastaría
 * memoria de GPU para guardar 450 veces los mismos 24 vértices.
 *
 * Pivote: BoxGeometry se crea centrada en el origen (de -0.5 a 0.5).
 * La subimos 0.5 para que el origen quede en la BASE: así
 * position.y = nivel de la acera y scale.y = altura, sin cálculos extra.
 */
export default class Skyscraper {
    static #geometry = null

    /** Geometría unitaria compartida (se crea la primera vez que se pide). */
    static get geometry() {
        if (!Skyscraper.#geometry) {
            Skyscraper.#geometry = new THREE.BoxGeometry(1, 1, 1)
            Skyscraper.#geometry.translate(0, 0.5, 0)
        }
        return Skyscraper.#geometry
    }

    /**
     * @param {object} data  un elemento de layout.buildings
     * @param {THREE.Material} material  compartido entre edificios
     */
    constructor(data, material) {
        this.data = data

        this.mesh = new THREE.Mesh(Skyscraper.geometry, material)
        this.mesh.position.set(data.x, data.y, data.z)
        this.mesh.scale.set(data.width, data.height, data.depth)
        this.mesh.name = data.name ?? `Edificio ${data.floors} pisos`
        this.mesh.userData = data // útil para inspeccionar con raycasting más adelante

        // Un edificio no se mueve: no hace falta recalcular su matriz cada frame.
        this.mesh.matrixAutoUpdate = false
        this.mesh.updateMatrix()
    }

    /** La geometría es compartida: se libera una sola vez con disposeShared(). */
    static disposeShared() {
        Skyscraper.#geometry?.dispose()
        Skyscraper.#geometry = null
    }
}
