/**
 * tools/project.mjs — proyecta puntos 3D a píxeles de la imagen de referencia
 * usando la cámara hero (misma matemática que THREE.PerspectiveCamera).
 *
 * Uso:  node tools/project.mjs              → informe de proxies y edificios hero (píxeles de greybox.jpg)
 *       node tools/project.mjs fit-kaiju    → busca la posición de la criatura (píxeles de reference.jpg)
 */
import * as THREE from 'three'
import config from '../src/config/config.js'
import cityPlan from '../src/config/cityPlan.js'
import EntityProxy from '../src/world/entities/EntityProxy.js'
import BuildingMassing from '../src/world/city/layout/BuildingMassing.js'
import m from '../src/config/measurements.js'

const refName = process.argv[2] === 'fit-kaiju' ? 'original' : 'greybox'
const { width: W, height: H } = config.reference.images[refName].size
const preset = config.camera.presets.hero
const camera = new THREE.PerspectiveCamera(preset.fov, W / H, 0.5, 4000)
camera.position.set(...preset.position)
camera.lookAt(...preset.target)
camera.updateMatrixWorld()

/** Mundo → píxeles de la referencia (x hacia la derecha, y hacia abajo). */
export function toPixels(v) {
    const p = v.clone().project(camera) // NDC: -1..1
    return [((p.x + 1) / 2) * W, ((1 - p.y) / 2) * H]
}

function boxPixels(object) {
    object.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(object)
    const xs = [], ys = []
    for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
        const [px, py] = toPixels(new THREE.Vector3(x, y, z)); xs.push(px); ys.push(py)
    }
    return `x ${Math.min(...xs).toFixed(0)}–${Math.max(...xs).toFixed(0)}  y ${Math.min(...ys).toFixed(0)}–${Math.max(...ys).toFixed(0)}`
}

function kaijuHead(params) {
    const proxy = new EntityProxy(params, '#fff')
    proxy.group.updateMatrixWorld(true)
    const head = proxy.group.getObjectByName('head')
    const box = new THREE.Box3().setFromObject(head)
    const c = box.getCenter(new THREE.Vector3())
    const corners = [box.min, box.max].map((v) => toPixels(v)[0])
    return { proxy, center: toPixels(c), width: Math.abs(corners[1] - corners[0]) }
}

if (process.argv[2] === 'fit-kaiju') {
    // Objetivo (medido en la referencia): ojo en (600, 355), cabeza de ~260 px de ancho
    const base = cityPlan.entities.kaiju
    let best = null
    const camPos = new THREE.Vector3(...preset.position)
    for (let h = 50; h <= 90; h += 5) for (let x = -80; x <= 0; x += 2) for (let z = 90; z <= 200; z += 2) for (let rot = 150; rot <= 200; rot += 10) {
        const params = { ...base, height: h, position: [x, 0, z], rotationY: rot }
        const { proxy, center, width } = kaijuHead(params)
        // la cámara no puede quedar dentro (ni a menos de 3 m) del proxy
        const inside = proxy.group.children[0].children.some((mesh) => new THREE.Box3().setFromObject(mesh).expandByScalar(3).containsPoint(camPos))
        if (inside) continue
        const err = Math.hypot(center[0] - 600, center[1] - 355) + 2 * Math.abs(width - 260)
        if (!best || err < best.err) best = { err, h, x, z, rot, center, width }
    }
    console.log('mejor:', best)
} else {
    for (const [key, params] of Object.entries(cityPlan.entities)) {
        const proxy = new EntityProxy(params, '#fff')
        console.log(key.padEnd(8), boxPixels(proxy.group))
    }
    for (const b of cityPlan.hero.buildings) {
        const g = new THREE.Group()
        for (const mass of BuildingMassing.stack(b.masses, m.curb)) {
            const mesh = new THREE.Mesh(new THREE.BoxGeometry(mass.rect[2] - mass.rect[0], mass.height, mass.rect[3] - mass.rect[1]))
            mesh.position.set((mass.rect[0] + mass.rect[2]) / 2, mass.y + mass.height / 2, (mass.rect[1] + mass.rect[3]) / 2)
            g.add(mesh)
            console.log(`${b.name} · ${mass.role}`.padEnd(44), (() => { g.updateMatrixWorld(true); return boxPixels(mesh) })())
        }
    }
}
