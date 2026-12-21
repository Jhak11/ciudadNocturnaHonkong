import * as THREE from 'three'
import { rectWidth, rectDepth, rectCenter } from '../../utils/rect.js'
import m from '../../config/measurements.js'

/**
 * Street — suelo de la ciudad.
 *
 *   - Asfalto: un único plano grande (las calles son el hueco entre manzanas)
 *   - Aceras: una losa de 15 cm por manzana
 *   - Marcas de la avenida: línea central doble y separadores de carril
 */
export default class Street {
    constructor(layout, materials, isVisible = () => true) {
        this.group = new THREE.Group()
        this.group.name = 'Calles'
        this.geometries = []

        this.#createGround(layout.bounds, materials.ground)
        this.#createSidewalks(layout.blocks.filter(isVisible), materials.sidewalk)
        this.#createAvenueMarkings(layout.avenue, materials.roadLine)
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

    /** 4 carriles de 5 m: línea central doble + 2 separadores. Leen la escala y la dirección. */
    #createAvenueMarkings(avenue, material) {
        const length = avenue.z1 - avenue.z0
        const geometry = new THREE.PlaneGeometry(0.15, length).rotateX(-Math.PI / 2)
        this.geometries.push(geometry)
        const lane = (avenue.x1 - avenue.x0) / 4
        for (const x of [-0.2, 0.2, -lane, lane]) {
            const line = new THREE.Mesh(geometry, material)
            // 2 cm sobre el asfalto: a la misma altura habría z-fighting (parpadeo)
            line.position.set(x, 0.02, (avenue.z0 + avenue.z1) / 2)
            this.group.add(line)
        }
    }

    dispose() {
        this.geometries.forEach((g) => g.dispose())
        this.group.removeFromParent()
    }
}
