import * as THREE from 'three'
import { rectWidth, rectDepth, rectCenter } from '../../utils/rect.js'
import m from '../../config/measurements.js'

/**
 * Street — suelo de la ciudad.
 *
 *   - Asfalto: un único plano grande (las calles son el hueco entre manzanas)
 *   - Aceras: una losa de 15 cm por manzana
 * La avenida (carriles, medianas, tranvía) está en Avenue.js.
 */
export default class Street {
    constructor(layout, materials, isVisible = () => true) {
        this.group = new THREE.Group()
        this.group.name = 'Calles'
        this.geometries = []

        this.#createGround(layout.bounds, materials.ground)
        this.#createSidewalks(layout.blocks.filter(isVisible), materials.sidewalk)
    }

    #createGround(bounds, material) {
        const padding = 2500 // el suelo sigue hasta las siluetas del horizonte
        const geometry = new THREE.PlaneGeometry(bounds.maxX - bounds.minX + padding * 2, bounds.maxZ - bounds.minZ + padding * 2)
        this.geometries.push(geometry)
        const ground = new THREE.Mesh(geometry, material)
        ground.name = 'Asfalto'
        ground.rotation.x = -Math.PI / 2 // PlaneGeometry nace en el plano XY: lo acostamos
        ground.position.z = (bounds.maxZ + bounds.minZ) / 2
        this.group.add(ground)
    }

    #createSidewalks(blocks, material) {
        const geometry = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)
        this.geometries.push(geometry)
        for (const block of blocks) {
            const [cx, cz] = rectCenter(block.rect)
            const slab = new THREE.Mesh(geometry, material)
            slab.position.set(cx, 0, cz)
            slab.scale.set(rectWidth(block.rect), m.curb, rectDepth(block.rect))
            slab.matrixAutoUpdate = false
            slab.updateMatrix()
            this.group.add(slab)
        }
    }


    dispose() {
        this.geometries.forEach((g) => g.dispose())
        this.group.removeFromParent()
    }
}
