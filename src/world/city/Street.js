import * as THREE from 'three'
import { rectWidth, rectDepth, rectCenter } from '../../utils/rect.js'
import m from '../../config/measurements.js'

/**
 * Street — suelo de la ciudad.
 *
 *   - Asfalto: un único polígono plano recortado por la costa (las calles son el hueco entre manzanas)
 *   - Aceras: una losa de 15 cm por manzana (un InstancedMesh para todas, o un mesh por losa)
 * La avenida (carriles, medianas, tranvía) está en Avenue.js.
 */
export default class Street {
    constructor(layout, materials, isVisible = () => true, instanced = true) {
        this.instanced = instanced
        this.group = new THREE.Group()
        this.group.name = 'Calles'
        this.geometries = []

        this.#createGround(layout.coast.land, materials.ground)
        this.#createSidewalks(layout.blocks.filter(isVisible), materials.sidewalk)
    }

    /** @param {number[][]} land  polígono de tierra firme [x, z] (CoastLine) */
    #createGround(land, material) {
        // THREE.Shape vive en el plano XY: con y = −z, al acostarlo cada punto vuelve a su z
        const geometry = new THREE.ShapeGeometry(new THREE.Shape(land.map(([x, z]) => new THREE.Vector2(x, -z))))
        this.geometries.push(geometry)
        const ground = new THREE.Mesh(geometry, material)
        ground.name = 'Asfalto'
        ground.rotation.x = -Math.PI / 2
        this.group.add(ground)
    }

    #createSidewalks(blocks, material) {
        const geometry = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)
        this.geometries.push(geometry)
        const matrixOf = (block, target) => {
            const [cx, cz] = rectCenter(block.rect)
            return target.makeScale(rectWidth(block.rect), m.curb, rectDepth(block.rect)).setPosition(cx, 0, cz)
        }

        if (this.instanced) {
            this.sidewalks = new THREE.InstancedMesh(geometry, material, blocks.length)
            this.sidewalks.name = 'Aceras (instanciadas)'
            this.sidewalks.matrixAutoUpdate = false
            const matrix = new THREE.Matrix4()
            blocks.forEach((block, i) => this.sidewalks.setMatrixAt(i, matrixOf(block, matrix)))
            this.sidewalks.computeBoundingSphere()
            this.group.add(this.sidewalks)
            return
        }

        for (const block of blocks) {
            const slab = new THREE.Mesh(geometry, material)
            slab.matrixAutoUpdate = false
            matrixOf(block, slab.matrix)
            this.group.add(slab)
        }
    }


    dispose() {
        this.sidewalks?.dispose()
        this.geometries.forEach((g) => g.dispose())
        this.group.removeFromParent()
    }
}
