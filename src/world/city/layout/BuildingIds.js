/**
 * BuildingIds — identificadores estables para personalizar edificios (Fase 11, sprint D0).
 *
 *   H01…H07  edificios hero: el ID viene del plan (cityPlan.hero.buildings[].id)
 *   AI-01…   procedurales con fachada a la avenida, lado izquierdo (x < 0)
 *   AD-01…   ídem, lado derecho
 *
 * Los AI/AD se numeran de la retaguardia (+Z) hacia el fondo (−Z), dentro de `range` (la escena
 * principal). Un edificio "da a la avenida" si el lado de su primera masa queda a menos de
 * `frontage` metros de la línea de fachada (borde de la acera). Mientras no cambien la semilla
 * ni la trama, el mismo ID es siempre el mismo edificio (tools/streetscape-report.mjs lo comprueba).
 *
 * Datos puros: sin Three.js.
 */
export default class BuildingIds {
    /**
     * @param {object[]} buildings  specs de CityPlanner (se modifican: se añade `id`)
     * @param {object} avenue       layout.avenue (x0, x1, sidewalkLeft, sidewalkRight)
     * @param {{ range: [number, number], frontage: number }} options
     */
    static assign(buildings, avenue, { range, frontage = 4 }) {
        const leftFacade = avenue.x0 - avenue.sidewalkLeft
        const rightFacade = avenue.x1 + avenue.sidewalkRight
        const inRange = (z) => z >= range[0] && z <= range[1]
        const centerZ = (b) => (b.masses[0].rect[1] + b.masses[0].rect[3]) / 2

        const left = []
        const right = []
        for (const b of buildings) {
            if (b.zone !== 'mid' || !inRange(centerZ(b))) continue
            const [x0, , x1] = b.masses[0].rect
            if (x1 > leftFacade - frontage && x1 <= leftFacade + 0.5) left.push(b)
            else if (x0 < rightFacade + frontage && x0 >= rightFacade - 0.5) right.push(b)
        }
        const number = (list, prefix) =>
            list
                .sort((a, b) => centerZ(b) - centerZ(a))
                .forEach((b, i) => (b.id = `${prefix}-${String(i + 1).padStart(2, '0')}`))
        number(left, 'AI')
        number(right, 'AD')
        return buildings
    }

    /** Aplica cityPlan.buildingOverrides: hoy, `facade` y `windows` (los demás campos, sprint D4). */
    static applyOverrides(buildings, overrides = {}) {
        for (const b of buildings) {
            const o = b.id && overrides[b.id]
            if (!o) continue
            if (o.facade) b.facade = o.facade
            if (o.windows) b.windows = o.windows
            b.overrides = o // el resto se consulta al construir (planta baja, azotea…)
        }
        return buildings
    }
}
