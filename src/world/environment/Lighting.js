import * as THREE from 'three'

/**
 * Lighting — luces de la escena, organizadas en capas (guion de luz, docs/METODOLOGIA_ILUMINACION.md).
 *
 *   Capa 2 · Ambiente   HemisphereLight: color del cielo para las caras que miran arriba,
 *                       color del suelo para las que miran abajo; mezcla según la normal.
 *   Capa 3 · Clave      DirectionalLight: rayos paralelos (luna / resplandor del cielo). Es la única
 *                       que proyecta sombras: una cámara ORTOGRÁFICA renderiza la profundidad
 *                       vista desde la luz (shadow map) sobre el área hero.
 *   Capa 4 · Prácticas  PointLight en las farolas más cercanas al foco. Cada luz real se evalúa
 *                       en el fragment shader de TODOS los materiales: su coste crece con el número
 *                       de luces × píxeles. Por eso son pocas; el resto de farolas solo brillan (emisivas).
 *                       Las luces SIGUEN A LA CÁMARA: el foco es un punto del suelo `focusDistance`
 *                       metros delante de ella, y al moverse se recolocan en las farolas más cercanas.
 *                       Cambiar el NÚMERO de luces recompila los shaders; moverlas no cuesta nada.
 *
 * Todo se configura con un "look" (config.looks): setLook() lo aplica sin recrear la escena.
 */
export default class Lighting {
    constructor(scene) {
        this.group = new THREE.Group()
        this.group.name = 'Luces'

        this.hemisphere = new THREE.HemisphereLight()
        this.group.add(this.hemisphere)

        this.key = new THREE.DirectionalLight()
        this.group.add(this.key, this.key.target) // el target debe estar en la escena para que su matriz se actualice

        this.streetLights = new THREE.Group()
        this.streetLights.name = 'Farolas (luces reales)'
        this.group.add(this.streetLights)

        this.lamps = []
        this.power = 1 // corriente de las farolas: 0 en un apagón (intensidad, no `visible`: no recompila)
        this.focus = new THREE.Vector3(Infinity, 0, 0)
        this.flash = 0 // relámpago sumado a la luz ambiente
        this.day = 0
        this.keyDirection = new THREE.Vector3(0, 1, 0)
        scene.add(this.group)
    }

    setLook(look) {
        this.look = look
        const { hemisphere, key } = look

        this.hemisphere.color.set(hemisphere.sky)
        this.hemisphere.groundColor.set(hemisphere.ground)
        this.hemisphere.intensity = hemisphere.intensity
        this.flash = 0
        this.day = 0

        this.key.color.set(key.color)
        this.key.intensity = key.intensity
        this.shadowSize = key.shadows ? (key.shadowSize ?? 300) : 0
        this.keyDirection.set(...key.direction).normalize()
        this.key.castShadow = Boolean(key.shadows)
        this.key.shadow.mapSize.set(2048, 2048) // 320 m / 2048 texels ≈ 16 cm por texel
        this.key.shadow.bias = -0.0004 // evita el "shadow acne" (la cara se sombrea a sí misma)
        this.key.position.copy(this.keyDirection).multiplyScalar(600)
        this.key.target.position.set(0, 0, 0)

        this.#buildStreetLights()
    }

    /** Luz de una hora. El sol y la luna son la misma luz. @param {object} light  DayCycle.light() */
    setLight(light) {
        this.hemisphere.color.fromArray(light.hemiSky)
        this.hemisphere.groundColor.fromArray(light.hemiGround)
        this.hemisphere.intensity = light.hemi + this.flash
        this.key.color.fromArray(light.key)
        this.key.intensity = light.keyLight
        this.keyDirection.fromArray(light.keyDirection)
        this.day = light.day
    }

    /** Destello de un relámpago: se SUMA a la luz ambiente, que mientras tanto puede cambiar de hora. */
    setFlash(value) {
        this.hemisphere.intensity += value - this.flash
        this.flash = value
    }

    #center = new THREE.Vector3()
    #right = new THREE.Vector3()
    #up = new THREE.Vector3()

    /**
     * Una DirectionalLight ilumina en la dirección position → target. Para las sombras, su cámara
     * ortográfica cubre un cuadrado delante de la cámara: cuanto más pequeño, más resolución (metros por
     * texel) tiene el shadow map. De día las sombras se ven lejos, y desde el aire, más: el cuadrado crece
     * a saltos de ×2.
     */
    #placeKey(camera) {
        if (!this.shadowSize) return
        const size = this.shadowSize * (this.day > 0.5 ? 2 : 1) * (camera.position.y > 150 ? 2 : 1)
        const { shadow } = this.key
        const distance = 440 + size / 2
        if (shadow.camera.right !== size / 2) {
            const half = size / 2
            Object.assign(shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 50, far: 2 * distance + 200 })
            shadow.camera.updateProjectionMatrix()
            shadow.normalBias = (0.4 * size) / 320
        }
        camera.getWorldDirection(this.#forward)
        this.#center.copy(camera.position).addScaledVector(this.#forward, size * 0.4)
        this.#center.y = 0
        // Se mueve de texel en texel: si no, los bordes de las sombras temblarían al andar
        const texel = size / shadow.mapSize.x
        this.#right.set(0, 0, 1).cross(this.keyDirection).normalize()
        this.#up.crossVectors(this.keyDirection, this.#right)
        for (const axis of [this.#right, this.#up]) {
            const along = this.#center.dot(axis)
            this.#center.addScaledVector(axis, Math.round(along / texel) * texel - along)
        }
        this.key.target.position.copy(this.#center)
        this.key.position.copy(this.#center).addScaledVector(this.keyDirection, distance)
    }

    /** @param {THREE.Vector3[]} lamps  posiciones de las cabezas de todas las farolas */
    setLamps(lamps) {
        this.lamps = lamps
        if (this.look) this.#buildStreetLights()
    }

    #buildStreetLights() {
        this.streetLights.children.forEach((light) => light.dispose())
        this.streetLights.clear()

        const params = this.look.streetLights
        if (!params) return

        for (let i = 0; i < Math.min(params.count, this.lamps.length); i++) {
            // decay 2 = caída física (1/d²); distance = radio a partir del cual se corta (rendimiento)
            this.streetLights.add(new THREE.PointLight(params.color, params.intensity, params.distance, 2))
        }
        this.focus.set(Infinity, 0, 0) // fuerza la recolocación en el próximo update
    }

    /** Coloca las luces reales en las farolas más cercanas a `focus`. */
    #placeStreetLights(focus) {
        const nearest = [...this.lamps].sort((a, b) => a.distanceToSquared(focus) - b.distanceToSquared(focus))
        this.streetLights.children.forEach((light, i) => light.position.copy(nearest[i]))
    }

    #forward = new THREE.Vector3()
    #candidate = new THREE.Vector3()

    /** Cada frame: sombras alrededor de la cámara y, si el foco delante de la cámara se ha movido lo bastante, recoloca las luces. */
    update(camera) {
        this.#placeKey(camera)
        const params = this.look?.streetLights
        if (!params || this.streetLights.children.length === 0) return
        for (const light of this.streetLights.children) light.intensity = params.intensity * this.power
        camera.getWorldDirection(this.#forward)
        this.#candidate.copy(camera.position).addScaledVector(this.#forward, params.focusDistance)
        this.#candidate.y = 0
        if (this.#candidate.distanceTo(this.focus) < 8) return // umbral: no reordenar por movimientos mínimos
        this.focus.copy(this.#candidate)
        this.#placeStreetLights(this.focus)
    }

    setDebug(folder) {
        if (!folder) return
        const refresh = () => this.#buildStreetLights()
        folder.add(this.hemisphere, 'intensity', 0, 5, 0.01).name('Ambiente')
        folder.addColor(this.hemisphere, 'color').name('Ambiente · cielo')
        folder.addColor(this.hemisphere, 'groundColor').name('Ambiente · suelo')
        folder.add(this.key, 'intensity', 0, 5, 0.01).name('Clave')
        folder.addColor(this.key, 'color').name('Clave · color')
        const street = folder.addFolder('Farolas').close()
        const proxy = { intensity: 0, count: 0, distance: 0 }
        const bind = (prop, min, max, step, label) =>
            street
                .add(proxy, prop, min, max, step)
                .name(label)
                .onChange((v) => {
                    if (!this.look.streetLights) return
                    this.look.streetLights[prop] = v
                    refresh()
                })
        this.#syncProxy = () => Object.assign(proxy, this.look?.streetLights ?? {})
        bind('intensity', 0, 2000, 1, 'Intensidad (cd)')
        bind('count', 0, 24, 1, 'Luces reales')
        bind('distance', 5, 200, 1, 'Alcance (m)')
        this.debugStreet = street
    }

    #syncProxy = () => {}

    /** Refresca los controles de la GUI tras cambiar de look. */
    syncDebug() {
        this.#syncProxy()
        this.debugStreet?.controllersRecursive().forEach((c) => c.updateDisplay())
    }

    dispose() {
        this.group.removeFromParent()
        this.streetLights.children.forEach((light) => light.dispose())
        this.key.dispose()
        this.hemisphere.dispose()
    }
}
