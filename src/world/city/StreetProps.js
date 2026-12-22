import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/**
 * StreetProps — mobiliario urbano. Fase 4: farolas a lo largo de la avenida.
 *
 * Cientos de farolas con 2 InstancedMesh (Fase 3):
 *   - cuerpo: poste + brazo fusionados en una geometría
 *   - cabeza: emisiva (MeshBasicMaterial con color > 1: brilla sin recibir luz, y en la
 *     Fase 8 el bloom la hará resplandecer)
 * Solo unas pocas son luces reales (Lighting las elige con `lamps`): el ojo no distingue
 * una farola lejana que brilla de una que ilumina.
 *
 * Dónde: en la acera izquierda, en la derecha y en la mediana con valla, una cada `spacing`
 * metros, solo frente a manzanas (no en los cruces).
 */
const LAMP = { height: 9, arm: 2.2, spacing: 32 }

export default class StreetProps {
    constructor(layout, materials) {
        this.group = new THREE.Group()
        this.group.name = 'Mobiliario urbano'
        this.geometries = []

        const avenue = layout.avenue
        const fenced = avenue.bands.find((b) => b.type === 'median' && b.railing)
        // [x, sentido del brazo]: +1 el brazo apunta a +x
        const lines = [
            [avenue.x0 - 0.6, 1], // acera izquierda, hacia la calzada
            [avenue.x1 + 0.6, -1], // acera derecha, hacia la calzada
            ...(fenced ? [[(fenced.x0 + fenced.x1) / 2, 1]] : [])
        ]
        const rows = layout.rows.filter(([z0, z1]) => z1 > avenue.z0 && z0 < avenue.z1)

        this.placements = []
        for (const [x, side] of lines) {
            for (const [z0, z1] of rows) {
                for (let z = z1 - LAMP.spacing / 2; z > Math.max(z0, avenue.z0); z -= LAMP.spacing) this.placements.push({ x, z, side })
            }
        }

        this.#build(materials)

        /** Posiciones de las cabezas (para las luces reales de Lighting). */
        this.lamps = this.placements.map(({ x, z, side }) => new THREE.Vector3(x + side * LAMP.arm, LAMP.height - 0.3, z))
    }

    #build(materials) {
        const pole = new THREE.CylinderGeometry(0.1, 0.14, LAMP.height, 6).translate(0, LAMP.height / 2, 0)
        const arm = new THREE.BoxGeometry(LAMP.arm, 0.12, 0.12).translate(LAMP.arm / 2, LAMP.height - 0.1, 0)
        const body = mergeGeometries([pole, arm])
        pole.dispose()
        arm.dispose()
        const head = new THREE.BoxGeometry(0.9, 0.18, 0.4).translate(LAMP.arm - 0.3, LAMP.height - 0.25, 0)
        this.geometries.push(body, head)

        this.bodies = new THREE.InstancedMesh(body, materials.lampPost, this.placements.length)
        this.heads = new THREE.InstancedMesh(head, materials.lampHead, this.placements.length)
        this.bodies.name = 'Farolas · poste'
        this.heads.name = 'Farolas · cabeza'
        this.bodies.castShadow = true

        const matrix = new THREE.Matrix4()
        this.placements.forEach(({ x, z, side }, i) => {
            // side = -1 → giro de 180°: el brazo apunta a -x
            matrix.makeRotationY(side > 0 ? 0 : Math.PI).setPosition(x, 0, z)
            this.bodies.setMatrixAt(i, matrix)
            this.heads.setMatrixAt(i, matrix)
        })
        for (const mesh of [this.bodies, this.heads]) {
            mesh.matrixAutoUpdate = false
            mesh.computeBoundingSphere()
            this.group.add(mesh)
        }
    }

    dispose() {
        this.bodies.dispose()
        this.heads.dispose()
        this.geometries.forEach((g) => g.dispose())
        this.group.removeFromParent()
    }
}
