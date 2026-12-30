/**
 * forms-report — comprueba las formas talladas de los edificios (layout/BuildingForms), sin navegador.
 *
 * Uso:  node tools/forms-report.mjs
 *
 * Reparto de formas y azoteas, cuántas cajas suman y tres errores que no deben darse:
 *   - una caja fuera del volumen original (podría chocar con una calle, una tienda o un personaje)
 *   - dos caras en el mismo plano que se solapan (parpadearían: z-fighting)
 *   - una caja sin tamaño
 * Sale con código 1 si encuentra alguno.
 */
import CityPlanner from '../src/world/city/layout/CityPlanner.js'
import plan from '../src/config/cityPlan.js'
import config from '../src/config/config.js'

const { buildings } = new CityPlanner(structuredClone(plan), { ...config.camera.presets.hero, aspect: 16 / 9 }).generate()
const carved = buildings.filter((b) => b.forms)
const EPS = 0.01
const box = ({ rect: [x0, z0, x1, z1], y, height }) => [x0, y, z0, x1, y + height, z1]
const total = (key) => buildings.reduce((n, b) => n + (b[key] ?? b.masses).length, 0)

const tally = {}
for (const b of carved) tally[b.shape] = (tally[b.shape] ?? 0) + 1
console.log(`Edificios con forma propia: ${carved.length} de ${buildings.length}`)
console.log('Formas:', Object.entries(tally).map(([k, n]) => `${k} ${n}`).join(', '))
console.log(`Cajas: antes ${total('masses')} · después ${total('forms')}`)

const errors = { 'fuera del volumen original': [], 'caras que parpadearían': [], 'cajas sin tamaño': [] }
for (const b of carved) {
    const originals = b.masses.map(box)
    const limit = [0, 1, 2, 3, 4, 5].map((i) => Math[i < 3 ? 'min' : 'max'](...originals.map((o) => o[i])))
    const boxes = b.forms.map(box)
    boxes.forEach((p, i) => {
        if ([0, 1, 2].some((k) => p[k] < limit[k] - EPS || p[k + 3] > limit[k + 3] + EPS)) errors['fuera del volumen original'].push(b.name)
        if ([0, 1, 2].some((k) => p[k + 3] - p[k] < 0.3)) errors['cajas sin tamaño'].push(b.name)
        for (const q of boxes.slice(i + 1))
            for (const k of [0, 1, 2, 3, 4, 5]) {
                if (k === 1 || Math.abs(p[k] - q[k]) > EPS) continue // las caras de abajo no se ven
                const others = [0, 1, 2].filter((axis) => axis !== k % 3)
                if (others.every((axis) => Math.min(p[axis + 3], q[axis + 3]) - Math.max(p[axis], q[axis]) > EPS)) errors['caras que parpadearían'].push(`${b.name} (${b.shape})`)
            }
    })
}
for (const [text, list] of Object.entries(errors)) console.log(`${text}: ${list.length}${list.length ? ' · ' + [...new Set(list)].slice(0, 5).join(' · ') : ''}`)
if (Object.values(errors).some((list) => list.length)) process.exitCode = 1
