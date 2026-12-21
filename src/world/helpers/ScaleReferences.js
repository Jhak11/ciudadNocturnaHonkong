import * as THREE from 'three'

/**
 * ScaleReferences — objetos de tamaño conocido para "sentir" la escala.
 *
 * En un greybox el ojo se engaña fácilmente: sin referencias, una caja de
 * 10 m y una de 100 m pueden verse iguales. Por eso se incluyen:
 *   - una cuadrícula de 10 m en el suelo
 *   - una regla vertical con franjas de 10 m (hasta 200 m)
 *   - una persona (1.8 m) y un coche (4.5 m)
 *   - los ejes X (rojo), Y (verde), Z (azul) en el origen
 */
export default class ScaleReferences {
    constructor(scene, bounds) {
        this.group = new THREE.Group()
        this.group.name = 'Referencias de escala'
        this.disposables = []

        this.#createGrid(bounds)
        // Junto al proxy del robot: así se compara directamente su altura con la regla
        this.#createRuler(new THREE.Vector3(8, 0, -66), 200)
        this.#createHuman(new THREE.Vector3(14, 0.2, -60))
        this.#createCar(new THREE.Vector3(4, 0, -56))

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
        const geometry = this.#track(new THREE.CapsuleGeometry(0.22, 1.36, 4, 8).translate(0, 0.9, 0)) // 1.36 + 2·0.22 = 1.8 m
        const human = new THREE.Mesh(geometry, material)
        human.name = 'Persona 1.8 m'
        human.position.copy(position)
        this.group.add(human)
    }

    #createCar(position) {
        const material = this.#track(new THREE.MeshStandardMaterial({ color: '#f2c14e' }))
        const geometry = this.#track(new THREE.BoxGeometry(1.8, 1.5, 4.5).translate(0, 0.75, 0))
        const car = new THREE.Mesh(geometry, material)
        car.name = 'Coche 4.5 m'
        car.position.copy(position)
        this.group.add(car)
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
