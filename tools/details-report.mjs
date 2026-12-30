/**
 * details-report — comprueba balcones, miradores, aires y azoteas de toda la ciudad, sin navegador.
 *
 * Uso:  node tools/details-report.mjs
 *
 * Cuántas piezas hay de cada tipo, cuántas caen en el sector más lleno y cinco errores que no deben darse:
 *   - una pieza de fachada dentro de otro edificio, de otro brazo del suyo o delante de un letrero
 *   - dos piezas de fachada que se pisan
 *   - una pieza que vuela sobre la calzada o queda a la altura de las tiendas
 *   - una pieza de azotea en el aire, o encima de una caseta
 *   - dos piezas de azotea que se pisan
 * Sale con código 1 si encuentra alguno.
 */
import CityPlanner from '../src/world/city/layout/CityPlanner.js'
import BuildingVolumes from '../src/world/streetscape/placement/BuildingVolumes.js'
import FacadePlanner from '../src/world/streetscape/placement/FacadePlanner.js'
import RoofPlanner from '../src/world/streetscape/placement/RoofPlanner.js'
import plan from '../src/config/cityPlan.js'
import config from '../src/config/config.js'
import streetscape from '../src/config/streetscape.js'
import m from '../src/config/measurements.js'

const layout = new CityPlanner(structuredClone(plan), { ...config.camera.presets.hero, aspect: 16 / 9 }).generate()
const volumes = new BuildingVolumes(layout.buildings, plan.signs)
const facades = new FacadePlanner(layout, volumes, streetscape.facades, m).generate().placements
const roofs = new RoofPlanner(layout, volumes, streetscape.roofs, m).generate().placements

for (const [title, list, size] of [['Fachadas', facades, 120], ['Azoteas', roofs, 260]]) {
    const types = Map.groupBy(list, (p) => p.type)
    const sectors = Map.groupBy(list, (p) => `${Math.floor(p.x / size)},${Math.floor(p.z / size)}`)
    console.log(`${title}: ${list.length} piezas en ${sectors.size} sectores (el mayor, ${Math.max(...[...sectors.values()].map((s) => s.length))})`)
    console.log('  ' + [...types].sort((a, b) => b[1].length - a[1].length).map(([type, { length }]) => `${type} ${length}`).join(' · '))
}

const { boxOf, overlap } = BuildingVolumes
const masses = layout.buildings.flatMap((b) => (b.forms ?? b.masses).map((mass) => ({ mass, box: boxOf(mass) })))
const near = new Map() // rejilla propia: la comprobación no se fía de la de BuildingVolumes
const cells = (b) => { const out = []; for (let i = Math.floor(b[0] / 30); i <= Math.floor(b[3] / 30); i++) for (let j = Math.floor(b[2] / 30); j <= Math.floor(b[5] / 30); j++) out.push(`${i},${j}`); return out }
for (const item of masses) for (const key of cells(item.box)) near.has(key) ? near.get(key).push(item.box) : near.set(key, [item.box])
const inMass = (box) => cells(box).some((key) => near.get(key)?.some((other) => overlap(box, other)))
const pairs = (list) => {
    const grid = new Map()
    const hits = new Set()
    list.forEach((box, i) => {
        for (const key of cells(box)) {
            const cell = grid.get(key) ?? []
            for (const j of cell) if (overlap(box, list[j])) hits.add(i)
            cell.push(i)
            grid.set(key, cell)
        }
    })
    return hits.size
}
const items = roofs.filter((p) => p.rect).map((p) => ({ ...p, box: [p.rect[0], p.y, p.rect[1], p.rect[2], p.y + p.height, p.rect[3]] }))
const errors = {
    'fachada: dentro de un edificio': facades.filter((p) => inMass(p.box)).length,
    'fachada: piezas que se pisan': pairs(facades.map((p) => p.box)),
    'fachada: sobre la calzada': facades.filter(({ box: b }) => !layout.blocks.some(({ rect: r }) => b[0] >= r[0] && b[2] >= r[1] && b[3] <= r[2] && b[5] <= r[3])).length,
    'fachada: a la altura de las tiendas': facades.filter((p) => p.box[1] < m.props.groundFloor.height + 0.5).length,
    'azotea: en el aire': items.filter((p) => !masses.some(({ mass, box }) => Math.abs(mass.y + mass.height - p.y) < 0.01 && p.rect[0] >= box[0] && p.rect[1] >= box[2] && p.rect[2] <= box[3] && p.rect[3] <= box[5])).length,
    'azotea: dentro de una caja': items.filter((p) => inMass([p.box[0], p.box[1] + 0.05, ...p.box.slice(2)])).length,
    'azotea: piezas que se pisan': pairs(items.filter((p) => p.type !== 'roofRail').map((p) => p.box))
}
for (const [text, n] of Object.entries(errors)) console.log(`${text}: ${n}`)
if (Object.values(errors).some(Boolean)) process.exitCode = 1
