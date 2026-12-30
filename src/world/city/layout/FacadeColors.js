import config from '../../../config/config.js'
import WindowTypology from './WindowTypology.js'

/**
 * FacadeColors — albedo (hex sRGB) de cada masa en el modo 'realista'.
 *
 * Datos puros. Lo usan City (color por instancia) y FacadePlanner (los balcones son del color de su pared).
 * Sale del hash del nombre: mismo nombre, mismo color, sea cual sea la semilla.
 */
export default class FacadeColors {
    static of(mass, spec) {
        const f = config.facades
        const pick = (list, salt) => list[Math.floor(WindowTypology.hash(spec.name + salt) * list.length)]
        if ((mass.role === 'crown' && !mass.painted) || mass.role === 'spire') return pick(f.crown, 'c')
        if (spec.facade) return spec.facade
        if (mass.role === 'podium') return pick(f.podium, 'p')
        if (mass.tint) return pick(f.residential, `t${mass.tint}`) // casas pegadas: cada una, su color
        return pick(WindowTypology.isOffice(spec) ? f.office : f.residential, 't')
    }
}
