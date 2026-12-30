import config from '../../../config/config.js'

/**
 * WindowTypology — qué tipología de ventanas (config.facades.windows) lleva cada masa.
 *
 * Datos puros: lo usan City (atributos del shader de ventanas, Fase 5) y DressingPlanner (para
 * alinear los aires acondicionados y los escaparates con las ventanas, Fase 11). Los dos deben
 * ver la MISMA rejilla: por eso la decisión vive en un solo sitio.
 */
export default class WindowTypology {
    /** Hash FNV-1a de un texto → [0, 1). Mismo nombre, mismo resultado, sea cual sea la semilla. */
    static hash(text) {
        let h = 2166136261
        for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
        return (h >>> 0) / 4294967296
    }

    static isOffice(spec) {
        return WindowTypology.hash(spec.name + 'o') < (config.facades.officeChance[spec.zone] ?? 0)
    }

    /** Tipología de una masa, o null si no tiene ventanas (coronas y agujas). */
    static of(mass, spec) {
        const w = config.facades.windows
        if (mass.role === 'crown' || mass.role === 'spire') return null
        if (mass.windows) return w[mass.windows] // por masa (p. ej. el podio de H01)
        if (mass.role === 'podium') return w.commercial
        if (spec.windows) return w[spec.windows]
        if (spec.typology) return spec.typology // reparto de WindowStyles
        if (spec.zone === 'hero' || !WindowTypology.isOffice(spec)) return w.residential
        return WindowTypology.hash(spec.name + 'w') < 0.5 ? w.office : w.curtain
    }

    /**
     * Rejilla de una cara como la calcula el shader (fragment_pars.glsl): número de módulos y,
     * por piso, la altura de su base. Devuelve null si la masa no tiene ventanas.
     */
    static grid(mass, spec, faceWidth) {
        const w = WindowTypology.of(mass, spec)
        if (!w) return null
        const bays = Math.max(1, Math.round(faceWidth / w.bay))
        if (w.type === 4) {
            const floors = Math.max(1, Math.floor((mass.height - w.ground) / w.floor + 0.01))
            return { w, bays, floors, floorHeight: w.floor, base: w.ground }
        }
        const floors = Math.max(1, Math.round(mass.height / w.floor))
        return { w, bays, floors, floorHeight: mass.height / floors, base: 0 }
    }
}
