import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import m from '../../../config/measurements.js'

/**
 * DroneModel — cuadricóptero de carga con reflector, procedural (Fase 10, revisión con drones).
 *
 * Forma de la referencia (cuadricóptero blanco de cámara), a escala de un dron industrial de ~3 m
 * capaz de cargar un reflector. Origen en el centro del cuerpo, frente hacia +Z, arriba +Y.
 *
 * Como PropLibrary: cada pieza es una PARTE { name, geometry, material } y la geometría y los
 * materiales se comparten entre todos los drones (cada dron solo crea sus Mesh). Para cambiarlo por
 * un .glb de Blender basta con sustituir las geometrías; los nombres de los nodos que se animan
 * (hélices, luces) son los mismos.
 *
 *   cuerpo  esfera achatada + 4 brazos en X (blanco brillante)
 *   motores cilindros negros en la punta de cada brazo
 *   hélices discos translúcidos que giran (insinúan el movimiento sin parpadear)
 *   patas   tren de aterrizaje con dos esquís
 *   góndola gimbal bajo el cuerpo con la lente del reflector (emisiva HDR → bloom)
 *   luces   navegación: roja (babor), verde (estribor) y blanca intermitente detrás
 */
export default class DroneModel {
    static #shared = null

    /** Geometrías y materiales compartidos (se crean una vez). */
    static shared() {
        if (DroneModel.#shared) return DroneModel.#shared
        const d = m.drone
        const arm = d.span / 2 // del centro a cada motor (en diagonal)
        const arms = [45, 135, 225, 315].map((a) => THREE.MathUtils.degToRad(a))
        const tip = (a, r = arm) => [Math.sin(a) * r, Math.cos(a) * r]

        const box = (w, h, dz, x, y, z) => new THREE.BoxGeometry(w, h, dz).translate(x, y, z)
        const merge = (list) => {
            const g = mergeGeometries(list.map((x) => (x.index ? x.toNonIndexed() : x)))
            list.forEach((x) => x.dispose())
            return g
        }

        // Cuerpo: esfera achatada y brazos que se afinan hacia los motores
        const body = merge([
            new THREE.SphereGeometry(d.bodyRadius, 20, 12).scale(1, 0.42, 1.25),
            ...arms.map((a) => {
                const [x, z] = tip(a, arm / 2)
                return new THREE.CylinderGeometry(0.06, 0.11, arm, 8)
                    .rotateX(Math.PI / 2)
                    .rotateY(a)
                    .translate(x, 0, z)
            }),
            // Carcasas blancas de los motores (el "bulbo" de la referencia)
            ...arms.map((a) => {
                const [x, z] = tip(a)
                return new THREE.SphereGeometry(0.16, 12, 8).scale(1, 0.75, 1).translate(x, -0.02, z)
            })
        ])
        const motors = merge(
            arms.flatMap((a) => {
                const [x, z] = tip(a)
                return [new THREE.CylinderGeometry(0.1, 0.11, 0.16, 12).translate(x, 0.12, z), new THREE.CylinderGeometry(0.03, 0.03, 0.1, 6).translate(x, 0.24, z)]
            })
        )
        // Patas: dos montantes por lado y un esquí
        const legs = merge(
            [-1, 1].flatMap((s) => [
                box(0.05, 0.55, 0.05, s * 0.32, -0.42, 0.28).rotateZ(s * 0.12),
                box(0.05, 0.55, 0.05, s * 0.32, -0.42, -0.28).rotateZ(s * 0.12),
                box(0.06, 0.05, 1.0, s * 0.42, -0.7, 0)
            ])
        )
        // Góndola: horquilla y carcasa cilíndrica del reflector (mira hacia abajo, a −Y local)
        const gimbal = merge([box(0.08, 0.22, 0.3, 0, -0.3, 0), new THREE.CylinderGeometry(0.2, 0.22, 0.34, 16).translate(0, -0.5, 0)])
        const lens = new THREE.CircleGeometry(0.17, 16).rotateX(Math.PI / 2).translate(0, -0.675, 0)
        const rotor = new THREE.CircleGeometry(d.rotor, 24).rotateX(-Math.PI / 2)

        DroneModel.#shared = {
            arms: arms.map((a) => tip(a)),
            geometries: { body, motors, legs, gimbal, lens, rotor, nav: new THREE.SphereGeometry(0.05, 8, 6) },
            materials: {
                body: new THREE.MeshStandardMaterial({ color: '#e9edf2', roughness: 0.25, metalness: 0.1 }),
                dark: new THREE.MeshStandardMaterial({ color: '#16181b', roughness: 0.5, metalness: 0.3 }),
                lens: new THREE.MeshBasicMaterial({ color: new THREE.Color(8, 8.5, 9) }), // HDR: el bloom la recoge
                rotor: new THREE.MeshBasicMaterial({ color: '#9aa3ad', transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide }),
                red: new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 0.1, 0.05) }),
                green: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.1, 6, 0.6) }),
                strobe: new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 9, 9) })
            }
        }
        return DroneModel.#shared
    }

    /** Un dron nuevo: Group con sus Mesh (compartiendo geometría y materiales). */
    static create() {
        const { geometries: g, materials: mat, arms } = DroneModel.shared()
        const group = new THREE.Group()
        group.name = 'Dron'
        const add = (name, geometry, material, parent = group) => {
            const mesh = new THREE.Mesh(geometry, material)
            mesh.name = name
            parent.add(mesh)
            return mesh
        }
        add('cuerpo', g.body, mat.body)
        add('motores', g.motors, mat.dark)
        add('patas', g.legs, mat.dark)
        add('góndola', g.gimbal, mat.dark)
        add('lente', g.lens, mat.lens)
        const rotors = arms.map(([x, z]) => {
            const rotor = add('hélice', g.rotor, mat.rotor)
            rotor.position.set(x, 0.3, z)
            return rotor
        })
        // Navegación: mirando hacia el frente (+Z) con +Y arriba, la izquierda es +X.
        // Rojo a babor (izquierda) y verde a estribor (derecha), en los brazos delanteros
        const [front] = arms.filter(([, z]) => z > 0)
        add('luz roja', g.nav, mat.red).position.set(Math.abs(front[0]), -0.1, front[1])
        add('luz verde', g.nav, mat.green).position.set(-Math.abs(front[0]), -0.1, front[1])
        const strobe = add('luz blanca', g.nav, mat.strobe)
        strobe.position.set(0, 0.2, -0.6)
        return { group, rotors, strobe }
    }

    static dispose() {
        if (!DroneModel.#shared) return
        Object.values(DroneModel.#shared.geometries).forEach((x) => x.dispose())
        Object.values(DroneModel.#shared.materials).forEach((x) => x.dispose())
        DroneModel.#shared = null
    }
}
