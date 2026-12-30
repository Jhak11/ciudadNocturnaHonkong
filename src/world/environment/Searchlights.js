import * as THREE from 'three'
import Drone from './drones/Drone.js'
import DroneModel from './drones/DroneModel.js'
import Obstacles from './drones/Obstacles.js'
import Layers from '../Layers.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/**
 * Searchlights — reflectores sobre la pelea, llevados por drones (Fase 10, revisión).
 *
 * Antes eran 3 haces fijos en el suelo, al fondo, barriendo el cielo. Narrativamente la luz debe
 * venir de arriba y buscar al Jaeger y al Kaiju (en la película, helicópteros): ahora son drones
 * que orbitan la zona de las entidades y apuntan a ellas (ver Drone: órbita, actitud y amortiguado).
 *
 * Datos en `look.searchlights`: órbita (rangos de radio, altitud y periodo repartidos entre los
 * drones), deriva del punto de mira, suavizado, haz (BeamMaterial) y foco (SpotLight). Cada dron
 * dice a quién mira: 'jaeger', 'kaiju' o 'swap' (alterna). Las entidades llegan con setTargets,
 * también cuando se mueven desde la GUI.
 */
export default class Searchlights {
    constructor() {
        this.group = new THREE.Group()
        this.group.name = 'Reflectores (drones)'
        this.drones = []
        this.power = 1 // de día los haces casi no se ven
        this.targets = {}
        this.center = new THREE.Vector3()
    }

    setLook(params) {
        this.#clear()
        this.params = params
        this.group.visible = Boolean(params?.drones?.length)
        if (!this.group.visible) return
        params.drones.forEach((def, i) => {
            const drone = new Drone(def, params, i, params.drones.length)
            drone.occluders = this.occluders ?? []
            drone.obstacles = this.obstacles
            this.group.add(drone.group)
            this.drones.push(drone)
        })
    }

    /** @param {object} entities  cityPlan.entities: { nombre: { position: [x, y, z], height } } */
    setTargets(entities) {
        this.targets = {}
        this.center.set(0, 0, 0)
        const list = Object.entries(entities)
        for (const [name, e] of list) {
            const position = new THREE.Vector3(...e.position).add(new THREE.Vector3(...(e.aim ?? [0, 0, 0])))
            this.targets[name] = { position, height: e.height }
            this.center.addScaledVector(position, 1 / list.length)
        }
        this.center.y = 0
    }

    /**
     * Edificios de la zona: cortan los haces (Obstacles, analítico), hacen sombra con los focos
     * (mesh simplificado de cajas, SOLO en la capa entityShadow: ni la cámara principal ni el reflejo
     * ni la luz clave lo ven) y los drones vuelan por encima.
     */
    setBuildings(buildings) {
        const zone = this.params?.obstacleZone ?? [-160, -240, 140, 230]
        this.obstacles = new Obstacles(buildings, zone)
        for (const drone of this.drones) drone.obstacles = this.obstacles

        this.shadowMesh?.geometry.dispose()
        this.shadowMesh?.removeFromParent()
        const inset = 0.3 // metido hacia dentro: la cara iluminada no se sombrea a sí misma
        const boxes = this.obstacles.boxes.map(([x0, y0, z0, x1, y1, z1]) =>
            new THREE.BoxGeometry(x1 - x0 - 2 * inset, y1 - y0 - inset, z1 - z0 - 2 * inset).translate((x0 + x1) / 2, (y0 + y1 - inset) / 2, (z0 + z1) / 2)
        )
        if (!boxes.length) return
        this.shadowMesh = new THREE.Mesh(mergeGeometries(boxes), Searchlights.#shadowMaterial)
        boxes.forEach((g) => g.dispose())
        this.shadowMesh.name = 'Sombra de los edificios (solo focos)'
        this.shadowMesh.layers.set(Layers.entityShadow)
        this.shadowMesh.castShadow = true
        this.shadowMesh.matrixAutoUpdate = false
        this.group.add(this.shadowMesh)
    }

    // Solo se usa su profundidad (shadow map): el material más barato
    static #shadowMaterial = new THREE.MeshBasicMaterial({ colorWrite: false })

    /** Objetos que cortan los haces (los proxies, luego los .glb). Se leen vivos: si se mueven, sigue valiendo. */
    setOccluders(objects) {
        this.occluders = objects
        for (const drone of this.drones) drone.occluders = objects
    }

    /** Las luces reales (para que la lluvia o el reflejo las tengan en cuenta si hace falta). */
    get lights() {
        return this.drones.map((d) => d.spot)
    }

    setPower(power) {
        this.power = power
        for (const drone of this.drones) drone.setIntensity(this.params.beam.intensity * power, this.params.spot.intensity * power)
    }

    update(delta, elapsed) {
        if (!this.group.visible || !Object.keys(this.targets).length) return
        const dt = Math.min(delta, 0.1) // tras una pausa (pestaña oculta) no da un salto
        for (const drone of this.drones) drone.update(dt, elapsed, this.center, this.targets)
    }

    #clear() {
        this.drones.forEach((d) => d.dispose())
        this.drones = []
    }

    setDebug(folder) {
        if (!folder) return
        // La GUI se crea antes de aplicar el look: los controles leen y escriben el look vigente
        const self = this
        const values = {
            get beam() { return self.params?.beam.intensity ?? 0 },
            set beam(v) { if (self.params) self.params.beam.intensity = v; self.setPower(self.power) },
            get spot() { return self.params?.spot.intensity ?? 0 },
            set spot(v) { if (self.params) self.params.spot.intensity = v; self.setPower(self.power) },
            get smoothing() { return self.params?.smoothing ?? 1 },
            set smoothing(v) { if (self.params) self.params.smoothing = v }
        }
        folder.add(values, 'beam', 0, 2, 0.01).name('Drones · haz')
        folder.add(values, 'spot', 0, 200000, 1000).name('Drones · foco (cd)')
        folder.add(values, 'smoothing', 0.1, 5, 0.05).name('Drones · suavizado (s)')
    }

    dispose() {
        this.#clear()
        DroneModel.dispose()
        this.group.removeFromParent()
    }
}
