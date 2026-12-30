import BuildingMassing from './BuildingMassing.js'

/**
 * HeroZone — zona de primer plano y centro: edificios definidos A MANO.
 *
 * No hay azar aquí: cada masa viene de cityPlan.hero, colocada mirando el
 * overlay de la referencia. Es lo que más se ve, así que se controla al detalle.
 */
export default class HeroZone {
    constructor(heroPlan, baseY) {
        this.plan = heroPlan
        this.baseY = baseY
    }

    generate() {
        return this.plan.buildings.map((def) => ({
            id: def.id, // identificador estable (H01…) para personalizarlo (docs/PLAN_DETALLES.md §4)
            name: def.name,
            zone: 'hero',
            archetype: 'hero',
            facade: def.facade, // albedo medido en la referencia a color (opcional)
            windows: def.windows, // tipología de ventanas de la torre (opcional, Fase 5)
            light: def.light, // color de la luz de sus ventanas (opcional, BuildingLights)
            outline: def.outline, // contorno LED (opcional)
            masses: BuildingMassing.stack(def.masses, this.baseY),
            footprint: def.masses[0].rect
        }))
    }
}
