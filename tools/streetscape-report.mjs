/**
 * Informe del mobiliario urbano (Fase 11), sin navegador:
 *   node tools/streetscape-report.mjs
 *
 * Ejecuta CityPlanner + StreetscapePlanner (lógica pura) y lista:
 *   - IDs de edificio (y avisa si no coinciden con la tabla de docs/PLAN_DETALLES.md §4.2)
 *   - secciones y cruces detectados
 *   - elementos por tipo y por sección, y los descartados por la rejilla de ocupación
 */
import cityPlan from '../src/config/cityPlan.js'
import config from '../src/config/config.js'
import streetscape from '../src/config/streetscape.js'
import m from '../src/config/measurements.js'
import CityPlanner from '../src/world/city/layout/CityPlanner.js'
import StreetscapePlanner from '../src/world/streetscape/placement/StreetscapePlanner.js'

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
