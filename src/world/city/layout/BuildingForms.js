import Random from '../../../utils/Random.js'
import { rectWidth, rectDepth, rectFromCenter, rectCenter } from '../../../utils/rect.js'
import WindowTypology from './WindowTypology.js'
import RoofForms from './RoofForms.js'

/**
 * BuildingForms — la forma detallada de cada edificio procedural: el paso siguiente a la regla de las 3 masas.
 *
 * BuildingMassing decide el volumen (greybox) y aquí se TALLA: la planta en cruz, en H, en L… son varias
 * cajas que nunca salen de la original. Por eso no hace falta volver a comprobar colisiones, calles ni
 * tiendas, y las dos versiones se pueden comparar en marcha:
 *
 *   spec.masses  las 2 o 3 cajas de siempre (no se tocan)
 *   spec.forms   las cajas talladas (City.setForms elige cuál se dibuja)
 *
 *   cross     dos barras cruzadas: vivienda en torre       H        dos alas y un núcleo
 *   L, U      un ala más baja, o dos, con patio            notched  esquinas recortadas
 *   stepped   retranqueos escalonados                      row      casas estrechas pegadas (tong lau)
 *   plain     el volumen original con otra azotea
 *
 * Reglas para que varias cajas parezcan un solo edificio:
 *   - alturas en plantas enteras: las ventanas de todas quedan a la misma altura
 *   - dos cajas nunca comparten plano ni azotea donde se solapan: parpadearían (z-fighting)
 *   - la planta baja sigue siendo el rectángulo original: las tiendas no cambian
 *
 * Azar propio, sembrado con el nombre: ningún edificio se mueve. Datos puros, sin Three.js.
 */
const INSET = 0.6 // m que se mete un ala para que su fachada no siga la del cuerpo principal
const MIN_WIDTH = 11 // m: más estrecho, las alas no tendrían fondo

export default class BuildingForms {
    /** @param {object[]} buildings  @param {object} data  cityPlan.forms */
    static assign(buildings, data) {
        for (const spec of buildings) {
            if (spec.zone !== 'mid' || spec.overrides) continue // los hechos a mano se quedan como están
            const rng = new Random(Math.floor(WindowTypology.hash(spec.name + 'forma') * 4294967296))
            new BuildingForms(spec, data, rng).build()
        }
    }

    constructor(spec, data, rng) {
        this.spec = spec
        this.data = data
        this.rng = rng
    }

    build() {
        const { spec, data, rng } = this
        const main = spec.masses.find(({ role }) => role === 'tower' || role === 'body')
        const crown = spec.masses.find(({ role }) => role === 'crown')
        const { floor } = WindowTypology.of(main, spec)
        this.floors = Math.max(1, Math.round(main.height / floor))
        this.floorHeight = main.height / this.floors
        this.main = main

        const shape = this.#choose()
        const parts = shape === 'plain' ? null : this.#carve(shape)
        const body = parts ?? [main]
        const podium = spec.masses.filter((mass) => mass !== main && mass !== crown)
        spec.shape = parts ? shape : 'plain'
        spec.forms = [...podium, ...body, ...new RoofForms(data.roofs, rng).build(body, crown, WindowTypology.isOffice(spec))]
    }

    #choose() {
        const { main, spec, data, rng } = this
        const kind = main.role === 'tower' ? (WindowTypology.isOffice(spec) ? 'office' : 'tower') : main.height < data.low ? 'low' : 'slab'
        const shape = Random.weighted(data.shapes[kind], rng.next())
        const narrow = Math.min(rectWidth(main.rect), rectDepth(main.rect)) < MIN_WIDTH
        return narrow && ['cross', 'H', 'L', 'U'].includes(shape) ? 'notched' : shape
    }

    /** Un bloque sin podio conserva una o dos plantas enteras; lo demás se talla encima. */
    #carve(shape) {
        const { main, floors, floorHeight, rng } = this
        const base = main.role === 'tower' ? 0 : floors > 5 ? 2 : 1
        const count = floors - base
        if (count < 2) return null
        const plinth = base ? [{ ...main, height: base * floorHeight, outline: false }] : []
        const y = main.y + base * floorHeight
        const tiers = this[`_${shape}`](main.rect, count, rng)
        return [
            ...plinth,
            ...tiers.map(({ rect, floors: n, from = 0, tint }) => ({ role: main.role, rect, y: y + from * floorHeight, height: n * floorHeight, raised: true, tint }))
        ]
    }

    // ── Formas: (rect, plantas, azar) → [{ rect, floors, from? }] ──────

    /** Franja de un rectángulo: fracciones [a, b] de un eje, metida `inset` m en el otro. */
    static #slice([x0, z0, x1, z1], axis, a, b, inset = 0) {
        const at = (from, to, t) => from + (to - from) * t
        return axis === 'x' ? [at(x0, x1, a), z0 + inset, at(x0, x1, b), z1 - inset] : [x0 + inset, at(z0, z1, a), x1 - inset, at(z0, z1, b)]
    }

    static #long = (rect) => (rectWidth(rect) > rectDepth(rect) ? 'x' : 'z')
    static #other = (axis) => (axis === 'x' ? 'z' : 'x')

    /** Plantas de un ala: alguna menos que el cuerpo, sin quedarse en nada. */
    static #lower = (floors, rng, least, share) => Math.max(1, floors - rng.int(least, Math.max(least, Math.round(floors * share))))

    _cross(rect, floors, rng) {
        const half = () => rng.range(0.2, 0.28)
        const [a, b] = [half(), half()]
        return [
            { rect: BuildingForms.#slice(rect, 'z', 0.5 - a, 0.5 + a), floors },
            { rect: BuildingForms.#slice(rect, 'x', 0.5 - b, 0.5 + b), floors: BuildingForms.#lower(floors, rng, 1, 0.1) }
        ]
    }

    _notched(rect, floors, rng) {
        const cut = rng.range(0.1, 0.16)
        return [
            { rect: BuildingForms.#slice(rect, 'z', cut, 1 - cut), floors },
            { rect: BuildingForms.#slice(rect, 'x', cut, 1 - cut), floors: BuildingForms.#lower(floors, rng, 1, 0.06) }
        ]
    }

    _H(rect, floors, rng) {
        const axis = BuildingForms.#long(rect)
        const wing = rng.range(0.32, 0.38)
        const inset = 0.28 * (axis === 'x' ? rectDepth(rect) : rectWidth(rect))
        return [
            { rect: BuildingForms.#slice(rect, axis, 0, wing), floors },
            { rect: BuildingForms.#slice(rect, axis, 1 - wing, 1), floors: floors - (rng.chance(0.5) ? 0 : 1) },
            { rect: BuildingForms.#slice(rect, axis, wing, 1 - wing, inset), floors: BuildingForms.#lower(floors, rng, 1, 0.12) }
        ]
    }

    _L(rect, floors, rng) {
        const axis = BuildingForms.#other(BuildingForms.#long(rect))
        const flip = rng.chance(0.5)
        const depth = rng.range(0.45, 0.55)
        const body = flip ? [1 - depth, 1] : [0, depth]
        const rest = BuildingForms.#slice(rect, axis, ...(flip ? [0, 1 - depth] : [depth, 1]), INSET)
        const width = rng.range(0.4, 0.5)
        const side = rng.chance(0.5) ? [0, width] : [1 - width, 1]
        return [
            { rect: BuildingForms.#slice(rect, axis, ...body), floors },
            { rect: BuildingForms.#slice(rest, BuildingForms.#other(axis), ...side), floors: BuildingForms.#lower(floors, rng, 2, 0.45) }
        ]
    }

    _U(rect, floors, rng) {
        const [body, wing] = this._L(rect, floors, rng)
        // El ala de enfrente: la primera, reflejada respecto al centro del edificio
        const [cx, cz] = rectCenter(rect)
        const [x0, z0, x1, z1] = wing.rect
        const alongX = BuildingForms.#long(rect) === 'x'
        const opposite = alongX ? [2 * cx - x1, z0, 2 * cx - x0, z1] : [x0, 2 * cz - z1, x1, 2 * cz - z0]
        const narrow = ([a, b, c, d]) => (alongX ? rectFromCenter((a + c) / 2 + (a + c < 2 * cx ? -1 : 1) * (c - a) * 0.15, (b + d) / 2, (c - a) * 0.7, d - b) : rectFromCenter((a + c) / 2, (b + d) / 2 + (b + d < 2 * cz ? -1 : 1) * (d - b) * 0.15, c - a, (d - b) * 0.7))
        return [body, { ...wing, rect: narrow(wing.rect) }, { rect: narrow(opposite), floors: BuildingForms.#lower(floors, rng, 2, 0.45) }]
    }

    /** Dos o tres tramos, cada uno más pequeño; se arriman a un lado para que no parezca una tarta. */
    _stepped(rect, floors, rng) {
        const count = floors >= 9 ? 3 : 2
        const lean = [rng.range(0.2, 0.8), rng.range(0.2, 0.8)]
        const tiers = []
        let [current, from] = [rect, 0]
        for (let i = 0; i < count; i++) {
            const left = floors - from
            const n = i === count - 1 ? left : Math.max(1, Math.round(left * rng.range(0.4, 0.6)))
            tiers.push({ rect: current, floors: n, from })
            from += n
            const [x0, z0, x1, z1] = current
            const [w, d] = [(x1 - x0) * rng.range(0.74, 0.86), (z1 - z0) * rng.range(0.74, 0.86)]
            const [x, z] = [x0 + (x1 - x0 - w) * lean[0], z0 + (z1 - z0 - d) * lean[1]]
            current = [x, z, x + w, z + d]
        }
        return tiers.filter(({ floors: n }) => n > 0)
    }

    /** Casas pegadas, cada una con su altura, su color y su línea de fachada. */
    _row(rect, floors, rng) {
        const axis = BuildingForms.#long(rect)
        const length = axis === 'x' ? rectWidth(rect) : rectDepth(rect)
        const count = Math.min(4, Math.max(2, Math.round(length / 9)))
        const tallest = rng.int(0, count - 1)
        return Array.from({ length: count }, (_, i) => ({
            rect: BuildingForms.#slice(rect, axis, i / count, (i + 1) / count, i % 2 ? INSET : 0),
            floors: i === tallest ? floors : BuildingForms.#lower(floors, rng, 0, 0.4),
            tint: i
        }))
    }
}
