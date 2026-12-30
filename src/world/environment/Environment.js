import * as THREE from 'three'
import Engine from '../../core/Engine.js'
import Lighting from './Lighting.js'
import Sky from './Sky.js'
import Rain from './Rain.js'
import Sea from './Sea.js'
import Searchlights from './Searchlights.js'

/**
 * Environment — todo lo que rodea a la ciudad: cielo, niebla, luces y mar.
 *
 * Fase 4: aplica un "look" (config.looks): fondo o cielo con gradiente, FogExp2 y las capas de luz.
 * Próximas fases: Rain (9), Sky con nubes y Searchlights (10).
 *
 * FogExp2: factor = 1 − e^(−(densidad · distancia)²). Con densidad 0.001:
 *   ~20 % de niebla a 470 m (torre del fondo), ~90 % a 1500 m (horizonte).
 * La niebla se mezcla en el fragment shader de cada material: no cuesta draw calls.
 */
export default class Environment {
    constructor() {
        this.engine = new Engine()
        this.scene = this.engine.scene
        this.camera = this.engine.camera
        this.debug = this.engine.debug

        this.lighting = new Lighting(this.scene)
        this.sky = new Sky()
        this.fog = new THREE.FogExp2('#000000', 0)
        this.rain = new Rain()
        this.scene.add(this.rain.group)
        this.sea = new Sea()
        this.scene.add(this.sea.group)
        this.searchlights = new Searchlights()
        this.scene.add(this.searchlights.group)
    }

    setLook(look) {
        this.look = look
        this.scene.background = look.background ? new THREE.Color(look.background) : null

        if (look.sky) {
            this.sky.setColors(look.sky)
            this.sky.setClouds(look.clouds ?? null)
            this.scene.add(this.sky.mesh)
        } else {
            this.sky.mesh.removeFromParent()
        }

        if (look.fog) {
            this.fog.color.set(look.fog.color)
            this.fog.density = look.fog.density
            this.scene.fog = this.fog
        } else {
            this.scene.fog = null
        }

        this.sea.setLook(look)
        this.rain.setLook(look.rain)
        this.searchlights.setLook(look.searchlights)
        this.lighting.setLook(look)
        this.lighting.syncDebug()
        this.debugFolder?.controllersRecursive().forEach((c) => c.updateDisplay())
    }

    /** Todo lo que cambia con la hora. Solo uniforms, colores e intensidades. @param {object} light  DayCycle.light() */
    setLight(light) {
        this.sky.setLight(light)
        this.fog.color.fromArray(light.fog)
        this.lighting.setLight(light)
        this.sea.setLight(light)
        this.rain.uniforms.uAmbient.value.fromArray(light.rain)
        this.searchlights.setPower(light.beams)
    }

    setDebug(folder) {
        if (!folder) return
        this.debugFolder = folder
        folder.add(this.fog, 'density', 0, 0.005, 0.00005).name('Niebla · densidad')
        folder.addColor(this.fog, 'color').name('Niebla · color')
        this.lighting.setDebug(folder)
        this.sea.setDebug(folder.addFolder('Mar').close())
        this.rain.setDebug(folder.addFolder('Lluvia (Fase 9)').close())
        const atmosphere = folder.addFolder('Cielo y reflectores (Fase 10)').close()
        this.sky.setDebug(atmosphere)
        this.searchlights.setDebug(atmosphere)
    }

    update(delta, elapsed) {
        this.sky.update(this.camera.instance, elapsed)
        this.lighting.update(this.camera.instance)
        this.rain.update(this.camera.instance, elapsed, this.engine.sizes.height)
        this.searchlights.update(delta, elapsed)
        this.sea.update(this.camera.instance, elapsed, this.engine.sizes)
    }

    dispose() {
        this.lighting.dispose()
        this.sky.dispose()
        this.rain.dispose()
        this.sea.dispose()
        this.searchlights.dispose()
        this.scene.fog = null
    }
}
