import * as THREE from 'three'
import EntityProxy from './EntityProxy.js'
import Layers from '../Layers.js'

/**
 * Entity — un personaje de la escena: el modelo de Blender si está, su volumen si no.
 *
 * El resto del proyecto (combate, drones, clics, colisiones, comparador) habla con esta clase y no
 * sabe cuál de los dos hay debajo. Poner un modelo es dejar el .glb en public/models y describirlo
 * en cityPlan.entities.<nombre>.model; no hay que tocar código.
 *
 *   group ─┬─ volumen (EntityProxy): con modelo no se dibuja, pero corta los haces y recibe los clics.
 *          │  Lanzar rayos contra una malla con huesos obliga a deformarla en la CPU en cada rayo.
 *          └─ model: escalado a `params.height`, con los pies en y = 0
 *
 * Clips: `idle`, en bucle mientras `idling`; `walk`; y los que pida `setPose` por su nombre (la pelea).
 * El de caminar no avanza con el reloj sino con los PASOS dados: así el pie queda clavado en el
 * suelo aunque el cuerpo acelere o frene.
 */
export default class Entity {
    /**
     * @param {string} name    clave en cityPlan.entities
     * @param {object} params
     * @param {string} color   del volumen
     * @param {object} [gltf]  resultado de GLTFLoader; sin él se ve el volumen
     */
    constructor(name, params, color, gltf) {
        this.name = name
        this.params = params
        this.proxy = new EntityProxy(params, color)
        this.group = this.proxy.group
        this.materials = []
        this.idling = false
        this.idleRate = 1 // velocidad del reposo
        this.power = 1 // 0…1: energía del motor
        if (gltf) this.#setModel(gltf, params.model)
        this.setGreybox(false)
    }

    #setModel(gltf, options) {
        this.model = new THREE.Group() // el que se inclina; dentro va la escena importada, ya escalada
        this.model.name = `${this.name} (modelo)`
        const { scene } = gltf
        const hidden = []
        scene.traverse((object) => {
            if (options.hide?.some((text) => object.name.includes(text))) hidden.push(object)
            if (object.isMesh) this.#setMesh(object, options)
        })
        hidden.forEach((object) => object.removeFromParent())

        // Altura exacta y pies en el suelo, venga con la escala que venga
        scene.updateMatrixWorld(true)
        const box = new THREE.Box3().setFromObject(scene, true)
        if (box.isEmpty()) {
            console.warn(`Entity ${this.name}: el .glb no trae mallas; se usa el volumen`)
            this.model = null
            return
        }
        const scale = this.params.height / (box.max.y - box.min.y)
        scene.scale.multiplyScalar(scale)
        scene.position.multiplyScalar(scale)
        scene.position.y -= box.min.y * scale
        this.model.add(scene)
        this.group.add(this.model)

        this.footBones = (options.feet ?? []).map((bone) => scene.getObjectByName(bone)).filter(Boolean)
        this.group.updateMatrixWorld(true)
        this.ankle = this.footBones.length ? this.footBones[0].getWorldPosition(new THREE.Vector3()).y : 0

        // Piezas que aparecen y desaparecen: { nombre: texto que contiene el nombre de su malla }
        this.parts = Object.entries(options.parts ?? {}).map(([part, text]) => [part, scene.getObjectByProperty('name', this.#findName(scene, text))])
        this.parts = Object.fromEntries(this.parts.filter(([, mesh]) => mesh))
        for (const part of Object.keys(this.parts)) this.setPart(part, false)

        if (options.motor) this.#setMotor(scene, options.motor)

        this.mixer = new THREE.AnimationMixer(scene)
        this.actions = {}
        for (const [key, clipName] of Object.entries(options.clips ?? {})) {
            const clip = gltf.animations.find((c) => c.name.includes(clipName))
            if (!clip) {
                console.warn(`Entity ${this.name}: el .glb no trae el clip "${clipName}"`)
                continue
            }
            const action = this.mixer.clipAction(clip)
            action.play()
            action.paused = true // el tiempo lo pone setPose
            action.setEffectiveWeight(0)
            this.actions[key] = action
        }
        // Con el reposo en pausa se queda en su primer fotograma, no en la pose con la que se modeló
        this.actions.idle?.setEffectiveWeight(1)
        this.mixer.update(0)
    }

    #findName(scene, text) {
        let name = null
        scene.traverse((object) => (name ??= object.isMesh && object.name.includes(text) ? object.name : null))
        return name
    }

    setPart(part, on) {
        if (this.parts?.[part]) this.parts[part].visible = on
    }

    /** Dónde está un hueso ahora, en la escena. Sin modelo, el centro del cuerpo. */
    bonePosition(name, target = new THREE.Vector3()) {
        const bone = this.model?.getObjectByName(name)
        return bone ? bone.getWorldPosition(target) : target.copy(this.group.position).setY(this.params.height * 0.6)
    }

    /**
     * Pieza que gira sin parar (el reactor del pecho) y la luz que sale de ella.
     * Se gira su hueso alrededor del eje de la pieza, que no pasa por el origen del hueso.
     */
    #setMotor(scene, motor) {
        const mesh = scene.getObjectByName(motor.mesh)
        const bone = scene.getObjectByName(motor.bone)
        if (!mesh || !bone) return console.warn(`Entity ${this.name}: no se encuentra el motor "${motor.mesh}"`)

        // Material propio: comparte textura con el cuerpo, pero esta pieza emite luz
        const material = mesh.material.clone()
        material.emissive = new THREE.Color(motor.color)
        material.emissiveMap = material.map
        material.emissiveIntensity = motor.glow
        mesh.material = material
        this.materials.push(material)

        const toBone = (v) => bone.parent.worldToLocal(this.model.localToWorld(v))
        const center = toBone(new THREE.Vector3(...motor.center))
        const axis = toBone(new THREE.Vector3(...motor.center).add(new THREE.Vector3(...motor.axis))).sub(center).normalize()
        this.motor = { ...motor, material, bone, center, axis, angle: 0, arm: bone.position.clone().sub(center), rest: bone.quaternion.clone(), turn: new THREE.Quaternion() }

        // La luz cuelga de la escena, no del personaje: se le oculta al capturar reflejos, y cambiar el
        // número de luces visibles recompila los materiales
        this.light = new THREE.PointLight(motor.color, 0, motor.light.distance, 2)
        this.light.name = `Motor de ${this.name}`
        this.lightInChest = toBone(new THREE.Vector3(...motor.center).addScaledVector(new THREE.Vector3(...motor.axis), motor.light.ahead))
    }

    /** Cada frame, después de la animación. */
    update(delta, elapsed) {
        const { idle } = this.actions ?? {}
        if (idle && this.idling) {
            idle.time = (idle.time + delta * this.idleRate) % idle.getClip().duration
            this.mixer.update(0)
        }
        if (!this.motor) return
        const { bone, center, axis, arm, rest, turn, speed, light, material, glow } = this.motor
        this.motor.angle = (this.motor.angle + speed * delta * this.power) % (Math.PI * 2)
        turn.setFromAxisAngle(axis, this.motor.angle)
        bone.quaternion.copy(turn).multiply(rest)
        bone.position.copy(arm).applyQuaternion(turn).add(center)

        // Sigue al pecho (también al inclinarse al andar) y late despacio
        const chest = bone.parent
        chest.updateWorldMatrix(true, false)
        this.light.position.copy(this.lightInChest).applyMatrix4(chest.matrixWorld)
        const on = this.group.visible && !this.greybox
        material.emissiveIntensity = glow * this.power
        this.light.intensity = on ? light.intensity * this.power * (1 + 0.12 * Math.sin(elapsed * 2.6)) : 0
    }

    #setMesh(mesh, { surface = {} }) {
        mesh.castShadow = mesh.receiveShadow = true
        mesh.layers.enable(Layers.entityShadow) // sombra con los focos de los drones
        mesh.frustumCulled = false // la esfera envolvente es la de la pose de reposo
        for (const material of [].concat(mesh.material)) {
            if (this.materials.includes(material)) continue
            // Muchos modelos de juego guardan el brillo en el alfa: leído como opacidad, el metal sale traslúcido
            Object.assign(material, { transparent: false, alphaTest: 0, alphaHash: false, depthWrite: true }, surface)
            this.materials.push(material)
        }
    }

    /** Lado greybox del comparador y look `greybox`: se ve el volumen de la fase 2. */
    setGreybox(on) {
        this.greybox = on
        const showModel = Boolean(this.model) && !on
        if (this.model) this.model.visible = showModel
        this.proxy.setVisible(!showModel)
    }

    /** Metros que avanza en cada paso. */
    get step() {
        return this.params.step
    }

    /**
     * @param {object} pose
     * @param {number} pose.phase   pasos dados desde que salió (entero = pie recién apoyado)
     * @param {number} pose.gait    0 parado … 1 caminando: mezcla el clip con la pose de reposo
     * @param {number} pose.attack  0…1
     * @param {number} pose.hurt    0…1
     * @param {object} [pose.clip]  { name, time, weight }: tapa a los demás según su peso
     */
    setPose(pose) {
        this.proxy.setPose(pose)
        if (!this.model) return
        EntityProxy.lean(this.model, pose.attack, pose.hurt, this.params.model.tilt)
        const { walk, idle, ...others } = this.actions
        const gait = walk ? pose.gait : 0
        const rest = 1 - (pose.clip && others[pose.clip.name] ? pose.clip.weight : 0)
        if (walk) walk.time = THREE.MathUtils.euclideanModulo(pose.phase / 2, 1) * walk.getClip().duration // un ciclo = dos pasos
        walk?.setEffectiveWeight(gait * rest)
        idle?.setEffectiveWeight((1 - gait) * rest)
        for (const [name, action] of Object.entries(others)) {
            const on = name === pose.clip?.name
            if (on) action.time = Math.min(pose.clip.time, action.getClip().duration)
            action.setEffectiveWeight(on ? pose.clip.weight : 0)
        }
        this.mixer.update(0)
    }

    /** Punto al que miran los drones, en el suelo: bajo el cuerpo o donde diga `aim`. */
    aimAt(target) {
        return target?.copy(this.group.position).add(this.#aim.set(...(this.params.aim ?? [0, 0, 0])))
    }

    #aim = new THREE.Vector3()

    /** Pies como círculos { x, z, r } para que quien camina no los atraviese. */
    feet() {
        if (!this.footBones?.length) return this.proxy.feet()
        const p = new THREE.Vector3()
        return this.footBones.map((bone) => {
            bone.getWorldPosition(p)
            return { x: p.x, z: p.z, r: p.y > this.ankle + 4 ? 0 : this.params.model.footRadius }
        })
    }

    /** El metal necesita algo que reflejar: sin environment map se ve negro. */
    setEnvironment(envMap, intensity = 1) {
        for (const material of this.materials) {
            const changed = Boolean(material.envMap) !== Boolean(envMap)
            material.envMap = envMap
            material.envMapIntensity = intensity
            if (changed) material.needsUpdate = true
        }
    }

    setDebug(folder, onMove) {
        this.proxy.setDebug(folder, onMove)
    }

    dispose() {
        this.mixer?.stopAllAction()
        this.light?.removeFromParent()
        this.model?.traverse((object) => {
            object.geometry?.dispose()
            object.skeleton?.dispose()
        })
        for (const material of this.materials) {
            Object.values(material).forEach((value) => value?.isTexture && value !== material.envMap && value.dispose())
            material.dispose()
        }
        this.proxy.dispose()
    }
}
