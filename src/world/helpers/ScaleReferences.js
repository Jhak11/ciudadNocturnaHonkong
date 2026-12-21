import * as THREE from 'three'
import m from '../../config/measurements.js'

/**
 * ScaleReferences — objetos de tamaño conocido para "sentir" la escala.
 *
 * En un greybox el ojo se engaña fácilmente: sin referencias, una caja de
 * 10 m y una de 100 m pueden verse iguales. Por eso se incluyen:
 *   - una cuadrícula de 10 m en el suelo
 *   - una regla vertical con franjas de 10 m (hasta 200 m)
 *   - una persona, un coche y un autobús de dos pisos (config/measurements.js)
 *   - los ejes X (rojo), Y (verde), Z (azul) en el origen
 */
export default class ScaleReferences {
    constructor(scene, bounds) {
        this.group = new THREE.Group()
        this.group.name = 'Referencias de escala'
        this.disposables = []

        this.#createGrid(bounds)
        // Regla en la acera derecha, a la profundidad del robot; vehículos en los carriles
        this.#createRuler(new THREE.Vector3(23, 0, -49), 200)
        this.#createHuman(new THREE.Vector3(-24, m.curb, -11))
        this.#createBox('Coche', m.car, new THREE.Vector3(13.7, 0, -20), 0)
        this.#createBox('Autobús', m.bus, new THREE.Vector3(18.7, 0, -75), 0)

        const axes = new THREE.AxesHelper(20)
        axes.position.y = 0.05
        this.group.add(axes)
        this.disposables.push(axes)

        scene.add(this.group)
    }

    #track(...items) {
        this.disposables.push(...items)
        return items[0]
    }

    #createGrid(bounds) {
        const size = Math.ceil(Math.max(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ) / 100) * 100
        this.grid = this.#track(new THREE.GridHelper(size, size / 10, '#ffffff', '#5d636b'))
        this.grid.position.set(0, 0.03, (bounds.maxZ + bounds.minZ) / 2)
        this.grid.material.transparent = true
        this.grid.material.opacity = 0.35
        this.grid.visible = false // se activa desde la GUI
        this.group.add(this.grid)
    }

    /** Columna de franjas alternas de 10 m. */
    #createRuler(position, height) {
        const geometry = this.#track(new THREE.BoxGeometry(1, 10, 1).translate(0, 5, 0))
        const materials = [
            this.#track(new THREE.MeshBasicMaterial({ color: '#ffffff' })),
            this.#track(new THREE.MeshBasicMaterial({ color: '#e0383e' }))
        ]
        this.ruler = new THREE.Group()
        this.ruler.name = 'Regla 10 m'
        for (let i = 0; i < height / 10; i++) {
            const segment = new THREE.Mesh(geometry, materials[i % 2])
            segment.position.y = i * 10
            this.ruler.add(segment)
        }
        this.ruler.position.copy(position)
        this.group.add(this.ruler)
    }

    #createHuman(position) {
        const material = this.#track(new THREE.MeshStandardMaterial({ color: '#f2c14e' }))
        const radius = 0.22
        const geometry = this.#track(new THREE.CapsuleGeometry(radius, m.human - radius * 2, 4, 8).translate(0, m.human / 2, 0))
        const human = new THREE.Mesh(geometry, material)
        human.name = `Persona ${m.human} m`
        human.position.copy(position)
        this.group.add(human)
    }

    /** Caja con pivote en la base; { width, height, length } en metros. */
    #createBox(name, size, position, rotationY) {
        const material = this.#track(new THREE.MeshStandardMaterial({ color: '#f2c14e' }))
        const geometry = this.#track(new THREE.BoxGeometry(size.width, size.height, size.length).translate(0, size.height / 2, 0))
        const mesh = new THREE.Mesh(geometry, material)
        mesh.name = `${name} ${size.length} m`
        mesh.position.copy(position)
        mesh.rotation.y = rotationY
        this.group.add(mesh)
    }

    setDebug(folder) {
        if (!folder) return
        folder.add(this.group, 'visible').name('Referencias')
        folder.add(this.grid, 'visible').name('Cuadrícula 10 m')
    }

    dispose() {
        this.group.removeFromParent()
        this.disposables.forEach((d) => d.dispose())
    }
}
