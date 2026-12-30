import * as THREE from 'three'
import Ocean from './sea/Ocean.js'
import config from '../../config/config.js'
import m from '../../config/measurements.js'

/**
 * Sea — el mar, con dos versiones según el look (docs/METODOLOGIA_MAR.md):
 *
 *   look.sea = {…}  → Ocean: olas, reflejo de la ciudad, Fresnel y espuma
 *   look.sea = null → un plano de color (greybox, o `?sea=0` para comparar)
 *
 * El plano es mayor que `camera.far` y pasa por debajo de la tierra, que lo tapa; la forma de la
 * costa la da el recorte del asfalto (city/layout/CoastLine).
 */
export default class Sea {
    constructor() {
        this.group = new THREE.Group()
        this.group.name = 'Mar'
        const size = config.camera.far * 3
        this.flat = new THREE.Mesh(
            new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2),
            new THREE.MeshStandardMaterial({ color: config.greybox.sea, roughness: 0.6 })
        )
        this.flat.position.y = m.coast.seaLevel
        this.ocean = new Ocean()
        this.group.add(this.flat)
    }

    /** @param {object} coast  layout.coast  @param {THREE.Object3D[]} reflectionHide  lo que no se refleja */
    setCoast(coast, reflectionHide) {
        this.ocean.setCoast(coast)
        this.ocean.reflectionHide = reflectionHide
    }

    setLook(look) {
        this.params = look.sea ?? null
        this.group.clear()
        this.group.add(this.params ? this.ocean.mesh : this.flat)
        if (this.params) this.ocean.setLook(this.params, Boolean(look.rain))
        else this.flat.material.color.set(look.surfaces?.sea ?? config.greybox.sea)
    }

    setWeather({ swell, chop, foam, rain }) {
        const u = this.ocean.uniforms
        u.uSwell.value = swell
        u.uChop.value = chop
        u.uFoam.value = foam
        u.uRain.value = rain
    }

    /** @param {object} light  DayCycle.light() */
    setLight(light) {
        const { ocean } = this
        ocean.uniforms.uDeep.value.fromArray(light.seaDeep)
        ocean.uniforms.uScatter.value.fromArray(light.seaScatter)
        ocean.uniforms.uFoamColor.value.fromArray(light.foam)
        ocean.uniforms.uLights.value = light.seaLights
        ocean.reflectance = light.seaReflect
        ocean.setReflecting(ocean.reflecting)
    }

    update(camera, elapsed, sizes) {
        if (this.params) this.ocean.update(camera, elapsed, sizes)
    }

    setDebug(folder) {
        const u = this.ocean.uniforms
        folder.add(this.group, 'visible').name('Visible')
        folder.add(u.uSwell, 'value', 0, 3, 0.01).name('Oleaje')
        folder.add(u.uChop, 'value', 0, 0.4, 0.005).name('Rizado')
        folder.add(u.uDistortion, 'value', 0, 1.5, 0.01).name('Columnas de luz')
        folder.add(u.uReflectance, 'value', 0, 2, 0.01).name('Reflejo')
        folder.add(u.uLights, 'value', 0, 6, 0.05).name('Refuerzo de luces')
        folder.add(u.uFoam, 'value', 0, 2, 0.01).name('Espuma')
        folder.addColor(u.uDeep, 'value').name('Agua profunda')
        folder.addColor(u.uScatter, 'value').name('Agua en crestas')
        folder.add(this.ocean, 'reflectionScale', 0.15, 1, 0.05).name('Resolución del reflejo')
    }

    dispose() {
        this.group.removeFromParent()
        this.flat.geometry.dispose()
        this.flat.material.dispose()
        this.ocean.dispose()
    }
}
