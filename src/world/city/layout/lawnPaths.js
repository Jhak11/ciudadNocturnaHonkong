/**
 * Caminos de una arboleda → rectángulos [x0, z0, x1, z1] con su eje. Datos puros: los usan Waterfront (pavimento),
 * WaterfrontPlanner (farolas, bancos y árboles fuera del camino) y tools/coast-report.mjs.
 *
 * @param {object} lawn   cityPlan.coast.lawns: `paths.x` son caminos a lo largo de z; `paths.z`, a lo largo de x
 * @param {number} width  m
 */
export default function lawnPaths({ rect: [x0, z0, x1, z1], paths = {} }, width) {
    const half = width / 2
    return [
        ...(paths.x ?? []).map((at) => ({ axis: 'z', at, from: z0, to: z1, rect: [at - half, z0, at + half, z1] })),
        ...(paths.z ?? []).map((at) => ({ axis: 'x', at, from: x0, to: x1, rect: [x0, at - half, x1, at + half] }))
    ]
}
