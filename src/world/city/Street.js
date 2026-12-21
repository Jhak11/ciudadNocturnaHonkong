import * as THREE from 'three'

/**
 * Street — el suelo de la ciudad: calzada, aceras y línea central de la avenida.
 *
 * Fase 2: el asfalto es un único plano grande y cada manzana es una losa
 * de 20 cm (la acera) sobre la que se apoyan los edificios.
 */
export default class Street {
    /**
     * @param {object} layout     resultado de CityLayout.generate()
     * @param {object} params     config.city
     * @param {object} materials  { ground, sidewalk, roadLine }
     */
    constructor(layout, params, materials) {
        this.group = new THREE.Group()
        this.group.name = 'Calles'
        this.geometries = []

        this.#createGround(layout, materials.ground)
        this.#createSidewalks(layout, params, materials.sidewalk)
        this.#createCenterLine(layout, materials.roadLine)
    }

    #createGround({ bounds }, material) {
        const padding = 400 // el suelo continúa más allá de la ciudad
        const width = bounds.maxX - bounds.minX + padding * 2
        const depth = bounds.maxZ - bounds.minZ + padding * 2
        const geometry = new THREE.PlaneGeometry(width, depth)
        this.geometries.push(geometry)

        const ground = new THREE.Mesh(geometry, material)
        ground.name = 'Asfalto'
        ground.rotation.x = -Math.PI / 2 // PlaneGeometry nace vertical (plano XY): lo acostamos
        ground.position.z = (bounds.maxZ + bounds.minZ) / 2
        this.group.add(ground)
    }

    #createSidewalks({ blocks }, params, material) {
        const geometry = new THREE.BoxGeometry(1, 1, 1)
        geometry.translate(0, 0.5, 0)
        this.geometries.push(geometry)

        for (const block of blocks) {
            const slab = new THREE.Mesh(geometry, material)
            slab.position.set(block.x, 0, block.z)
            slab.scale.set(block.width, params.sidewalk.height, block.depth)
            slab.matrixAutoUpdate = false
            slab.updateMatrix()
            this.group.add(slab)
        }
    }

    /** Línea central: ayuda a leer la dirección y la escala de la avenida. */
    #createCenterLine({ avenue }, material) {
        const length = avenue.startZ - avenue.endZ
        const geometry = new THREE.PlaneGeometry(0.3, length)
        this.geometries.push(geometry)

        const line = new THREE.Mesh(geometry, material)
        line.name = 'Línea central'
        line.rotation.x = -Math.PI / 2
        // 2 cm sobre el asfalto: si estuvieran a la misma altura habría z-fighting (parpadeo).
        line.position.set(0, 0.02, (avenue.startZ + avenue.endZ) / 2)
        this.group.add(line)
    }

    dispose() {
        this.geometries.forEach((g) => g.dispose())
        this.group.removeFromParent()
    }
}
