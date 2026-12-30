import Random from '../../../utils/Random.js'
import { insetRect, rectFromCenter, rectWidth, rectDepth, rectsOverlap, rectCenter } from '../../../utils/rect.js'
import WindowTypology from '../../city/layout/WindowTypology.js'

/**
 * RoofPlanner — depósitos, climatizadoras, conductos, plantas, antenas, barandillas y balizas en las azoteas
 * de toda la ciudad.
 *
 * Datos puros, mismo contrato que FacadePlanner. RoofForms ya decidió las casetas y los pretiles (cajas del
 * edificio); aquí se llena el sitio que dejan: cada pieza prueba varios puntos y se queda con el primero
 * que no pisa una caseta, otro brazo más alto ni otra pieza. Lo grande va primero.
 *
 * Los edificios hechos a mano los viste DressingPlanner. La luz roja la llevan también las torres del horizonte.
 */
const TRIES = 8

export default class RoofPlanner {
    /** @param {object} data  config/streetscape.js → roofs  @param {object} m  config/measurements.js */
    constructor({ buildings }, volumes, data, m) {
        this.buildings = buildings
        this.volumes = volumes
        this.data = data
        this.m = m.props
        const { waterTank, planter, chiller, duct, dish } = m.props
        // [largo, fondo, alto] de cada tipo, sin girar
        this.sizes = {
            roofTank: [waterTank.radius * 2.1, waterTank.radius * 2.1, waterTank.legs + waterTank.height],
            chiller: [chiller.width, chiller.depth, chiller.height],
            duct: [1, duct.width, duct.height],
            roofGarden: [planter.length * 1.5, planter.width * 1.5, planter.height + 0.7],
            roofMast: [1.2, 0.3, 4],
            roofDish: [dish.radius * 2.2, dish.radius * 2.2, 1.8]
        }
        this.placements = []
    }

    generate() {
        for (const spec of this.buildings) {
            const rng = new Random(Math.floor(WindowTypology.hash(spec.name + 'azotea') * 4294967296))
            if (spec.forms) this.#building(spec, rng)
            if (spec.zone !== 'hero' && !spec.overrides) this.#beacon(spec)
        }
        return { placements: this.placements }
    }

    static #top = ({ y, height }) => y + height

    #building(spec, rng) {
        const office = WindowTypology.isOffice(spec)
        const options = Object.entries(this.data[office ? 'office' : 'homes'])
        const chosen = options.filter(([, { chance }]) => rng.chance(chance))
        const kit = chosen.length ? chosen : options.slice(0, 1) // ninguna azotea grande se queda vacía
        const highest = Math.max(...spec.forms.filter(({ role }) => role !== 'crown').map(RoofPlanner.#top))
        const railed = rng.chance(this.data.rail.chance)
        for (const mass of spec.forms) {
            if (mass.role === 'crown') continue
            const y = RoofPlanner.#top(mass)
            // Lo que se levanta sobre esta azotea: casetas, pretiles, y los brazos y tramos más altos
            const standing = spec.forms.filter((o) => o !== mass && o.y < y + 0.5 && RoofPlanner.#top(o) > y + 0.05 && rectsOverlap(o.rect, mass.rect))
            this.used = standing.map(({ rect }) => rect)
            const walled = standing.some((o) => o.role === 'crown' && Math.min(rectWidth(o.rect), rectDepth(o.rect)) < 0.5)
            if (railed && !walled && y > highest - 0.1) this.#rail(mass, y)
            const room = insetRect(mass.rect, this.data.margin)
            const area = rectWidth(room) * rectDepth(room) - this.used.reduce((sum, r) => sum + RoofPlanner.#common(r, room), 0)
            if (area < this.data.minArea) continue
            for (const [type, { amount }] of kit) {
                const count = Math.min(this.data.most, Math.max(1, Math.round((rng.range(...amount) * area) / 150)))
                for (let i = 0; i < count; i++) this.#item(type, room, y, rng)
            }
        }
    }

    /** Superficie que comparten dos rectángulos. */
    static #common = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]))

    #item(type, room, y, rng) {
        const [length, depth, height] = this.sizes[type]
        const long = type === 'duct' ? rng.range(3, 7) : length
        const turned = rng.chance(0.5)
        const [w, d] = turned ? [depth, long] : [long, depth]
        if (rectWidth(room) < w || rectDepth(room) < d) return
        for (let i = 0; i < TRIES; i++) {
            const [x, z] = [rng.range(room[0] + w / 2, room[2] - w / 2), rng.range(room[1] + d / 2, room[3] - d / 2)]
            const rect = rectFromCenter(x, z, w, d)
            if (this.used.some((other) => rectsOverlap(rect, other)) || this.volumes.hits([rect[0], y + 0.05, rect[1], rect[2], y + height, rect[3]])) continue
            this.used.push(insetRect(rect, -0.4)) // paso alrededor
            const extra = type === 'duct' ? { scale: [long, 1, 1] } : type === 'roofMast' ? { scale: [1, rng.range(0.6, 1.3), 1] } : {}
            this.#push(type, x, y, z, turned ? Math.PI / 2 : 0, { rect, height, ...extra })
            return
        }
    }

    #push(type, x, y, z, rotY, extra) {
        this.placements.push({ type, x, y, z, rotY, label: 'Azoteas', ...extra })
    }

    /** Barandilla por el borde, en tramos; donde se levanta otro brazo del edificio no hay. */
    #rail(mass, y) {
        const { module, height } = this.m.roofRail
        const [x0, z0, x1, z1] = insetRect(mass.rect, this.data.rail.inset)
        for (const [ax, az, bx, bz] of [[x0, z0, x1, z0], [x0, z1, x1, z1], [x0, z0, x0, z1], [x1, z0, x1, z1]]) {
            const length = bx - ax + bz - az
            const count = Math.max(1, Math.round(length / module))
            const step = length / count
            for (let i = 0; i < count; i++) {
                const t = (i + 0.5) / count
                const [x, z] = [ax + (bx - ax) * t, az + (bz - az) * t]
                const alongX = bx > ax
                const rect = rectFromCenter(x, z, alongX ? step : 0.06, alongX ? 0.06 : step)
                if (this.used.some((other) => rectsOverlap(rect, other)) || this.volumes.hits([rect[0], y + 0.05, rect[1], rect[2], y + height, rect[3]])) continue
                this.#push('roofRail', x, y, z, alongX ? 0 : Math.PI / 2, { rect, height, scale: [step / module, 1, 1] })
            }
        }
    }

    #beacon(spec) {
        const highest = (spec.forms ?? spec.masses).reduce((best, mass) => (RoofPlanner.#top(mass) > RoofPlanner.#top(best) ? mass : best))
        const y = RoofPlanner.#top(highest)
        if (y < this.data.beacon.minHeight) return
        const [x, z] = rectCenter(highest.rect)
        this.#push('beacon', x, y, z, 0, {})
    }
}
