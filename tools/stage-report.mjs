/**
 * stage-report — ¿cabe cada personaje entre los edificios, en su sitio, al llegar por la avenida y en el combate?
 *
 * Uso:  node tools/stage-report.mjs
 *
 * Compara `envelope` (cityPlan.entities) con las masas de los edificios, a cada altura. No tiene en
 * cuenta la rotación del personaje: vale mientras mire casi a lo largo de la avenida. Sale con código 1 si roza algo.
 */
import { readFileSync } from 'node:fs'
import CityPlanner from '../src/world/city/layout/CityPlanner.js'
import plan from '../src/config/cityPlan.js'
import config from '../src/config/config.js'
import interaction from '../src/config/interaction.js'
import entrancePath from '../src/world/entities/entrancePath.js'

const { buildings } = new CityPlanner(structuredClone(plan), { ...config.camera.presets.hero, aspect: 16 / 9 }).generate()
const masses = buildings.flatMap((b) => b.masses.map((m) => ({ name: b.name, rect: m.rect, y0: m.y, y1: m.y + m.height })))

// Cuerpos que no se describen bien por alturas: cajas [x0, y0, z0, x1, y1, z1] en fracciones de la altura y con el
// frente en +z, unión de toda la animación de reposo. Se supone rotationY = 180
const volumes = { kaiju: JSON.parse(readFileSync(new URL('./data/kaiju-volume.json', import.meta.url))) }

function overlapsVolume(boxes, height, x, z) {
    const found = {}
    for (const [x0, y0, z0, x1, y1, z1] of boxes) {
        for (const { name, rect, y0: low, y1: high } of masses) {
            if (high <= y0 * height || low >= y1 * height) continue
            const dx = Math.min(x - x0 * height, rect[2]) - Math.max(x - x1 * height, rect[0])
            const dz = Math.min(z - z0 * height, rect[3]) - Math.max(z - z1 * height, rect[1])
            if (dx > 0 && dz > 0) found[name] = Math.max(found[name] ?? 0, Math.min(dx, dz))
        }
    }
    return found
}

// Pelea: cajas ya colocadas en la escena, unión de los 24 s. Tolerancia: la punta de la cola pasa a ras de un edificio
const fight = JSON.parse(readFileSync(new URL('./data/fight-volume.json', import.meta.url)))
for (const [name, boxes] of Object.entries(fight)) {
    const names = Object.entries(overlapsVolume(boxes.map(([x0, y0, z0, x1, y1, z1]) => [-x1, y0, -z1, -x0, y1, -z0]), 1, 0, 0)).filter(([, d]) => d > 0.5)
    if (names.length) process.exitCode = 1
    console.log(`pelea, ${name}: ${names.length ? 'ROZA ' + names.map(([n, d]) => `${n} (${d.toFixed(1)} m)`).join(', ') : 'cabe'}`)
}

/** Edificios que toca en (x, z) y cuántos metros se mete en cada uno. */
function overlaps({ envelope, height }, x, z) {
    const found = {}
    envelope.forEach(([x0, x1, z0, z1], i) => {
        const [low, high] = [(i / envelope.length) * height, ((i + 1) / envelope.length) * height]
        for (const { name, rect, y0, y1 } of masses) {
            if (y1 <= low || y0 >= high) continue
            const dx = Math.min(x + x1 * height, rect[2]) - Math.max(x + x0 * height, rect[0])
            const dz = Math.min(z + z1 * height, rect[3]) - Math.max(z + z0 * height, rect[1])
            if (dx > 0 && dz > 0) found[name] = Math.max(found[name] ?? 0, Math.min(dx, dz))
        }
    })
    return found
}

let failed = false
for (const [name, entity] of Object.entries(plan.entities)) {
    if (volumes[name]) {
        const names = Object.entries(overlapsVolume(volumes[name], entity.height, entity.position[0], entity.position[2]))
        failed ||= names.length > 0
        console.log(`${name}: ${names.length ? 'ROZA ' + names.map(([n, d]) => `${n} (${d.toFixed(1)} m)`).join(', ') : 'cabe en su sitio, con toda la animación de reposo'}`)
        continue
    }
    if (!entity.envelope) {
        console.log(`${name}: sin envelope (volumen provisional), no se comprueba`)
        continue
    }
    const [from, to] = [entity.position, interaction.combat.clash[name]]
    const touched = {}
    for (let i = 0; i < (entity.entrance?.steps ?? 0); i += 0.25) Object.assign(touched, overlaps(entity, ...entrancePath(entity, i)))
    let margin = Infinity
    for (let k = 0; k <= 1.0001; k += 0.1) {
        const [x, z] = [from[0] + (to[0] - from[0]) * k, from[2] + (to[2] - from[2]) * k]
        Object.assign(touched, overlaps(entity, x, z))
        let free = 0
        while (free < 20 && !Object.keys({ ...overlaps(entity, x - free, z), ...overlaps(entity, x + free, z) }).length) free += 0.5
        margin = Math.min(margin, free)
    }
    const names = Object.entries(touched)
    failed ||= names.length > 0
    console.log(`${name}: ${names.length ? 'ROZA ' + names.map(([n, d]) => `${n} (${d.toFixed(1)} m)`).join(', ') : `cabe en todo el recorrido; margen lateral en el combate ~${margin.toFixed(1)} m`}`)
}
process.exit(failed ? 1 : 0)
