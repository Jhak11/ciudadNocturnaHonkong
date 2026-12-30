/**
 * Comprobación de la costa (greybox del mar), sin navegador:
 *   node tools/coast-report.mjs
 *
 * Ejecuta CityPlanner (lógica pura) y verifica que las manzanas y los edificios quedan en tierra
 * firme, que la calle costera cabe entre las manzanas y el paseo, y que muelles, rompeolas e islas
 * están en el agua, que las colinas no pisan ninguna manzana y que el mar está en un solo lado. Termina con código 1 si algo falla.
 */
import cityPlan from '../src/config/cityPlan.js'
import config from '../src/config/config.js'
import m from '../src/config/measurements.js'
import CityPlanner from '../src/world/city/layout/CityPlanner.js'
import WaterfrontPlanner from '../src/world/streetscape/placement/WaterfrontPlanner.js'
import lawnPaths from '../src/world/city/layout/lawnPaths.js'
import streetscape from '../src/config/streetscape.js'
import { rectsOverlap } from '../src/utils/rect.js'
import { arcLengths, pointInPolygon, subdivide } from '../src/utils/polyline.js'

const hero = config.camera.presets.hero
const layout = new CityPlanner(cityPlan, { position: hero.position, target: hero.target, fov: hero.fov, aspect: 16 / 9 }).generate()
const { land, runs, parapet, piers, breakwaters, islands, hills, ports, shelter, wheel, lighthouse, lawns, market } = layout.coast

const isLand = (p) => pointInPolygon(p, land)
// Contorno del rectángulo cada 5 m: detecta también una orilla que lo cruce entre esquinas
const outline = ([x0, z0, x1, z1]) => subdivide([[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]], 5)
const errors = []
const check = (ok, message) => ok || errors.push(message)

for (const b of layout.blocks) check(outline(b.rect).every(isLand), `manzana ${b.id} toca el agua`)
for (const b of layout.buildings) check(outline(b.footprint).every(isLand), `${b.name} toca el agua`)
runs.forEach((run, i) => i && check(String(run.points[0]) === String(runs[i - 1].points.at(-1)), `"${run.name}" no empieza donde acaba el anterior`))

// Distancia mínima manzana → orilla del paseo
const urban = runs.filter((r) => r.edge === 'promenade').flatMap((r) => subdivide(r.points, 2))
let gap = Infinity
for (const { rect: [x0, z0, x1, z1] } of layout.blocks)
    for (const [x, z] of urban) gap = Math.min(gap, Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)))
const road = gap - m.coast.promenade
check(road >= m.street.road, `calle costera de ${road.toFixed(1)} m (mínimo ${m.street.road})`)

const promenades = runs.filter((r) => r.edge === 'promenade').length
check(parapet.length === promenades + piers.length, 'algún muelle no abre su hueco en el pretil')
for (const p of piers) check(!isLand([(p.rect[0] + p.rect[2]) / 2, p.rect[1] + 1]) && isLand([(p.rect[0] + p.rect[2]) / 2, p.rect[1] - 1]), `${p.name} no nace en la orilla`)
for (const b of breakwaters) check(!subdivide(b.points, 5).some(isLand), `${b.name} toca tierra`)
// 1.32: lo máximo que la deformación de Waterfront ensancha una isla o una colina
const reach = ({ position: [x, z], radius: [rx, rz] }, p) => Math.hypot((p[0] - x) / (1.32 * rx), (p[1] - z) / (1.32 * rz))
const ring = ({ position: [x, z], radius: [rx, rz] }) => Array.from({ length: 48 }, (_, k) => [x + 1.32 * rx * Math.cos((k * Math.PI) / 24), z + 1.32 * rz * Math.sin((k * Math.PI) / 24)])
islands.forEach((s, i) => check(!ring(s).some(isLand), `isla ${i} toca tierra`))
hills.forEach((h, i) => {
    check(ring(h).every(isLand), `colina ${i} se mete en el agua`)
    check(!layout.blocks.some((b) => outline(b.rect).some((p) => reach(h, p) < 1)), `colina ${i} pisa una manzana`)
    check(!ports.some((p) => outline(p.yard).some((q) => reach(h, q) < 1)), `colina ${i} pisa un puerto`)
})
for (const p of ports) check(outline(p.yard).every(isLand), 'un patio de contenedores toca el agua')

// Mar en un solo lado: toda la orilla queda al sur de la última calle transversal
check(Math.min(...runs.flatMap((r) => r.points.map((p) => p[1]))) > 140, 'el mar rodea la ciudad')
check(!outline(shelter.rect).some(isLand), 'el refugio de barcos toca tierra')
const zones = [...lawns.map((l) => l.rect), [market.x[0], market.rows[0].z - 2, market.x[1], market.rows[1].z + 2]]
zones.forEach((rect, i) => {
    check(outline(rect).every(isLand), `zona verde o mercado ${i} toca el agua`)
    check(!layout.blocks.some((b) => rectsOverlap(b.rect, rect)), `zona verde o mercado ${i} pisa una manzana`)
    for (const [x, z] of outline(rect)) if (urban.some((p) => Math.hypot(p[0] - x, p[1] - z) < m.coast.promenade)) { errors.push(`zona verde o mercado ${i} invade el paseo`); break }
})
check(isLand(wheel) && isLand(lighthouse), 'la noria o el faro están en el agua')

// Arboledas: cada camino, con farolas y sin nada plantado encima
const { placements } = new WaterfrontPlanner(layout, streetscape.waterfront, m, cityPlan.seed + 3).generate()
const paths = lawns.flatMap((lawn) => lawnPaths(lawn, m.lawnPath.width))
const inside = (p, [x0, z0, x1, z1], margin = 0) => p.x > x0 - margin && p.x < x1 + margin && p.z > z0 - margin && p.z < z1 + margin
for (const { axis, at, rect } of paths) {
    check(!placements.some((p) => ['tree', 'lamp', 'bench'].includes(p.type) && inside(p, rect)), `algo tapa el camino ${axis} = ${at}`)
    check(placements.filter((p) => p.type === 'lamp' && inside(p, rect, 1.5)).length > 1, `el camino ${axis} = ${at} está a oscuras`)
}

for (const r of runs) console.log(`${r.name.padEnd(16)} ${r.edge.padEnd(10)} ${arcLengths(r.points).at(-1).toFixed(0)} m`)
console.log(`Calle costera mínima: ${road.toFixed(1)} m · ${layout.blocks.length} manzanas y ${layout.buildings.length} edificios comprobados`)
console.log(`Arboledas: ${paths.length} caminos, ${placements.filter((p) => p.type === 'lamp' && paths.some(({ rect }) => inside(p, rect, 1.5))).length} farolas`)
console.log(errors.length ? '✗ ' + errors.join('\n✗ ') : '✓ Costa coherente')
process.exitCode = errors.length ? 1 : 0
