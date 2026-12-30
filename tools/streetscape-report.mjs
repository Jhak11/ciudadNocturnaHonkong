/**
 * Informe del mobiliario urbano (Fase 11), sin navegador:
 *   node tools/streetscape-report.mjs
 *
 * Ejecuta CityPlanner + StreetscapePlanner (lógica pura) y lista:
 *   - IDs de edificio (y avisa si no coinciden con la tabla de docs/PLAN_DETALLES.md §4.2)
 *   - secciones y cruces detectados
 *   - elementos por tipo y por sección, y los descartados por la rejilla de ocupación
 *   - calles secundarias: tramos, cruces, y farolas o marcas mal colocadas (dentro de un edificio, en el mar…)
 *   - plantas bajas de toda la ciudad: negocios por barrio, piezas, y las que chocan con otro edificio
 *   - reparto de tipologías de ventana y vecinos que la repiten
 */
import cityPlan from '../src/config/cityPlan.js'
import config from '../src/config/config.js'
import streetscape from '../src/config/streetscape.js'
import m from '../src/config/measurements.js'
import CityPlanner from '../src/world/city/layout/CityPlanner.js'
import StreetscapePlanner from '../src/world/streetscape/placement/StreetscapePlanner.js'
import SideStreetPlanner from '../src/world/streetscape/placement/SideStreetPlanner.js'
import ShopStreetPlanner from '../src/world/streetscape/placement/ShopStreetPlanner.js'
import { pointInPolygon } from '../src/utils/polyline.js'

const hero = config.camera.presets.hero
const layout = new CityPlanner(cityPlan, { position: hero.position, target: hero.target, fov: hero.fov, aspect: 16 / 9 }).generate()
const result = new StreetscapePlanner(layout, cityPlan, streetscape, m).generate()

// ── IDs ──
const expected = {
    'AI-01': 'Manzana 1 · lote 2,1', 'AI-02': 'Manzana 4 · lote 2,1', 'AI-03': 'Manzana 4 · lote 2,0', 'AI-04': 'Manzana 5 · lote 2,0',
    'AD-01': 'Manzana 81 · lote 0,1', 'AD-02': 'Manzana 81 · lote 0,0', 'AD-03': 'Manzana 80 · lote 0,0', 'AD-04': 'Manzana 83 · lote 0,1',
    'AD-05': 'Manzana 83 · lote 0,0', 'AD-06': 'Manzana 84 · lote 0,2', 'AD-07': 'Manzana 84 · lote 0,1', 'AD-08': 'Manzana 84 · lote 0,0',
    'AD-09': 'Manzana 85 · lote 0,1', 'AD-10': 'Manzana 85 · lote 0,0'
}
console.log('\n── Edificios con ID ──')
const ids = layout.buildings.filter((b) => b.id).sort((a, b) => a.id.localeCompare(b.id))
for (const b of ids) {
    const warn = expected[b.id] && expected[b.id] !== b.name ? `  ⚠ el plan dice "${expected[b.id]}"` : ''
    console.log(`${b.id.padEnd(6)} ${b.name}${warn}`)
}
const missing = Object.keys(expected).filter((id) => !ids.some((b) => b.id === id))
if (missing.length) console.log('⚠ IDs del plan que ya no existen:', missing.join(', '))

// ── Secciones y cruces ──
const s = result.sections
console.log('\n── Secciones ──')
for (const sec of s.sections) console.log(`${sec.id}  ${sec.name.padEnd(14)} z ${sec.z0} … ${sec.z1}  (${sec.theme})`)
console.log('Cruces:', s.crossings.map((c) => `${c.id} [${c.z0}…${c.z1}]${c.section ? ' = ' + c.section : ''}`).join(' · '))
console.log('Franjas:', Object.values(s.strips).sort((a, b) => a.x0 - b.x0).map((f) => `${f.id} ${f.x0.toFixed(1)}…${f.x1.toFixed(1)}`).join(' | '))

// ── Elementos ──
const types = [...new Set(result.placements.map((p) => p.type))]
const labels = [...s.sections.map((x) => x.id), ...s.crossings.map((c) => c.id), '—']
console.log('\n── Elementos por sección (— = fuera de la escena principal) ──')
console.log('tipo'.padEnd(13) + labels.map((l) => l.padStart(6)).join('') + '  total')
for (const type of types) {
    const of = result.placements.filter((p) => p.type === type)
    console.log(type.padEnd(13) + labels.map((l) => String(of.filter((p) => p.label === l).length || '·').padStart(6)).join('') + String(of.length).padStart(7))
}
const marks = {}
for (const k of result.markings) marks[k.material] = (marks[k.material] ?? 0) + 1
console.log('\nMarcas viales:', Object.entries(marks).map(([k, n]) => `${k} ${n}`).join(', '))
console.log('Farolas (luces candidatas):', result.lamps.length)
console.log('Descartados por la rejilla:', Object.entries(result.rejected).map(([k, n]) => `${k} ${n}`).join(', ') || 'ninguno')

// ── Edificios vestidos (sprint D4) ──
const dressed = {}
for (const p of result.placements.filter((p) => /^(H\d|A[ID]-)/.test(p.label))) {
    dressed[p.label] ??= {}
    dressed[p.label][p.type] = (dressed[p.label][p.type] ?? 0) + 1
}
console.log('\n── Planta baja, fachada y azotea por ID ──')
for (const [id, types] of Object.entries(dressed)) console.log(id.padEnd(6), Object.entries(types).map(([k, n]) => `${k} ${n}`).join(', '))
console.log('Rótulos con texto:', result.signs.map((s) => s.text).join(' · '))

// ── Calles secundarias ──
const planner = new SideStreetPlanner(layout, streetscape.sideStreets, m, cityPlan.seed + 4)
const streets = planner.generate()
const inside = (x, z, [x0, z0, x1, z1], margin = 0) => x > x0 - margin && x < x1 + margin && z > z0 - margin && z < z1 + margin
const ground = layout.buildings.flatMap((b) => b.masses.filter((mass) => mass.y < 3).map((mass) => mass.rect))
const posts = streets.placements.filter((p) => p.type === 'lamp')
const count = (list, test) => list.filter(test).length
const byMaterial = Object.groupBy(streets.markings, (k) => k.material)
console.log('\n── Calles secundarias ──')
console.log(`Tramos ${planner.network.segments.length} · cruces ${planner.network.crossings.length} · farolas ${posts.length}`)
console.log('Marcas:', Object.entries(byMaterial).map(([k, list]) => `${k} ${list.length}`).join(', '))
console.log('Farolas dentro de un edificio:', count(posts, (p) => ground.some((rect) => inside(p.x, p.z, rect, 0.2))))
console.log('Farolas fuera de una acera:', count(posts, (p) => !layout.blocks.some(({ rect }) => inside(p.x, p.z, rect))))
console.log('Marcas sobre una acera:', count(streets.markings, (k) => layout.blocks.some(({ rect }) => k.x + k.w / 2 > rect[0] + 0.01 && k.x - k.w / 2 < rect[2] - 0.01 && k.z + k.d / 2 > rect[1] + 0.01 && k.z - k.d / 2 < rect[3] - 0.01)))
console.log('Fuera de tierra firme:', count([...posts, ...streets.markings], (p) => !pointInPolygon([p.x, p.z], layout.coast.land)))

// ── Plantas bajas ──
const shops = new ShopStreetPlanner(layout.buildings, streetscape.dressing, m).generate().placements
const tally = (list) => Object.entries(Object.groupBy(list, (x) => x)).map(([k, l]) => `${k} ${l.length}`).join(', ')
const withShops = layout.buildings.filter((b) => b.shops)
console.log('\n── Plantas bajas de toda la ciudad ──')
console.log(`Edificios ${withShops.length} · caras ${withShops.reduce((n, b) => n + b.shops.faces.length, 0)} · piezas ${shops.length}`)
console.log('Negocios:', tally(withShops.map((b) => b.shops.kind)))
console.log('Piezas:', tally(shops.map((p) => p.type)))
// Un paso hacia fuera desde cada pieza: no debe haber otro edificio
console.log('Piezas dentro de un edificio:', count(shops, (p) => ground.some((rect) => inside(p.x + Math.sin(p.rotY) * 0.5, p.z + Math.cos(p.rotY) * 0.5, rect))))
console.log('Piezas fuera de su manzana:', count(shops, (p) => !layout.blocks.some(({ rect }) => inside(p.x, p.z, rect))))

// ── Ventanas ──
const towers = layout.buildings.filter((b) => b.typology && b.zone !== 'skyline')
const byWindow = Object.groupBy(towers, (b) => Object.keys(config.facades.windows).find((k) => config.facades.windows[k].type === b.typology.type && !config.facades.windows[k].storefront))
console.log('\n── Tipologías de ventana ──')
console.log(Object.entries(byWindow).map(([k, list]) => `${k} ${list.length}`).join(', '))
const gap = (a, b) => Math.max(a[0] - b[2], b[0] - a[2], a[1] - b[3], b[1] - a[3], 0)
let pairs = 0
let repeated = 0
for (let i = 0; i < towers.length; i++)
    for (let j = i + 1; j < towers.length; j++) {
        if (gap(towers[i].masses[0].rect, towers[j].masses[0].rect) > 5) continue
        pairs++
        if (towers[i].typology.type === towers[j].typology.type) repeated++
    }
console.log(`Vecinos en la misma manzana con la misma ventana: ${repeated} de ${pairs}`)
