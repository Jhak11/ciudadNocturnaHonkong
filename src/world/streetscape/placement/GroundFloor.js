import WindowTypology from '../../city/layout/WindowTypology.js'
import { FACES, faceLine, pointOn } from './facade.js'

/**
 * GroundFloor — construye la planta baja de UNA cara de un edificio: por cada local de `bay` m, un
 * escaparate, una persiana o un portal; pilares entre locales, franja de rótulo y toldo.
 *
 * Lo usan DressingPlanner (edificios con ajustes a mano) y ShopStreetPlanner (el resto de la ciudad):
 * la misma tienda, con los datos de cada uno. Añade a las listas que recibe. Datos puros, sin Three.js.
 */
export default class GroundFloor {
    /**
     * @param {object} data   config/streetscape.js → dressing (colores)
     * @param {object} props  config/measurements.js → props
     * @param {{ placements: object[], signs: object[] }} out
     */
    constructor(data, props, out) {
        this.data = data
        this.props = props
        this.out = out
    }

    #push(type, [x, z], y, face, extra = {}) {
        this.out.placements.push({ type, x, y, z, rotY: FACES[face].rotY, label: this.label, ...extra })
    }

    /**
     * Medidas de la planta baja de una cara. Con ventanas pareadas, los locales usan SUS módulos (mismo
     * número que el shader): escaparate, pilar y rótulo quedan bajo cada par.
     */
    #measure(building, base, length, options) {
        const g = this.props.groundFloor
        const grid = WindowTypology.grid(base, building, length)
        const paired = grid?.w.type === 4
        const count = paired ? grid.bays : Math.max(1, Math.round(length / (options.bay ?? g.bay)))
        let height = paired ? grid.base : g.height
        // `fit`: la tienda cabe en el primer piso del shader, aunque sea más bajo que un podio comercial
        if (options.fit && grid) height = Math.min(height, grid.floorHeight)
        const low = height < g.height
        const band = low ? 0.55 : g.band
        const glass = low ? height - 0.85 : g.glass + (height - g.height)
        const bandY = glass + 0.15 + 0.1 + band / 2
        const top = options.fit ? bandY + band / 2 : height // de los pilares
        return { count, bay: length / count, height, band, glass, bandY, top }
    }

    /**
     * @param {object} building
     * @param {string} face      '+x' | '-x' | '+z' | '-z'
     * @param {Random} rng
     * @param {object} options
     *   label         etiqueta de las colocaciones        kind    'shops' | 'restaurant' | 'bank' | 'lobby' | 'shutters'
     *   names         textos de rótulo; cada uno sale una vez y se gasta          signed  lleva rótulos
     *   awning, mullion, ledge   ver cityPlan.buildingOverrides
     *   closed        parte de los locales con la persiana echada (por defecto, la de los datos)
     *   bay, fit      ancho de un local · ajustar el alto al primer piso
     *   band          { colors, share, glow } de las franjas sin texto; `share`: parte de los locales que la llevan
     *   portal        un local es la entrada a las viviendas de arriba
     */
    build(building, face, rng, options) {
        this.label = options.label
        const { kind, names = [], signed = true, awning, mullion, ledge } = options
        const d = this.data
        const stripe = options.band ?? { colors: d.bands, share: 1, glow: 0.55 }
        const base = building.masses.find((mass) => (mass.y ?? 0) < 0.5) ?? building.masses[0]
        const line = faceLine(base.rect, face)
        const { count, bay, height, band, glass: glassH, bandY, top } = this.#measure(building, base, line.length, options)
        const lobbyBay = Math.floor(count / 2)
        const portalBay = options.portal && count > 1 ? Math.floor(rng.next() * count) : -1

        for (let i = 0; i <= count; i++) {
            // Pilares en los límites de los locales (los extremos, metidos 0.25 m)
            const t = Math.min(Math.max(i * bay, 0.25), line.length - 0.25)
            this.#push('pier', pointOn(line, face, t, 0.1), 0, face, { scale: [1, top, 1] })
        }
        for (let i = 0; i < count; i++) {
            const t = (i + 0.5) * bay
            const width = bay - 0.6
            const lobby = kind === 'lobby'
            if (lobby && i !== lobbyBay) continue // vestíbulo: solo el local central tiene puerta
            if (i === portalBay) {
                this.#portal(line, face, t, width, height, glassH)
                continue
            }
            const shut = kind === 'shutters' || (kind === 'shops' && rng.chance(options.closed ?? d.shutteredShare))

            const striped = stripe.share === 1 || rng.chance(stripe.share)

            if (shut) {
                // Sin franja encima, la persiana sube un poco más: tapa el escaparate que pinta el shader
                this.#push('shutter', pointOn(line, face, t, 0.06), 0, face, { scale: [width, glassH + (striped ? 0.2 : 0.55), 1], color: rng.pick(d.shutters) })
            } else {
                const glass = kind === 'bank' ? '#dfe9ff' : rng.pick(d.shopGlass)
                this.#push('shopfront', pointOn(line, face, t, 0.06), 0.15, face, { scale: [width, glassH, 1], color: glass, glow: lobby ? 0.8 : rng.range(0.35, 0.6) }) // con exposición 2.4, > 0.8 ya sale blanco
                // Montante central: el escaparate repite el par de ventanas de encima
                if (mullion) this.#push('pier', pointOn(line, face, t, 0.08), 0.15, face, { scale: [0.24, glassH, 0.6] })
            }

            // Rótulo: todos del mismo ancho y a la misma altura, centrados en su local. Con texto
            // (Signage) mientras queden nombres; si no, franja de color. También sobre las persianas
            if (!signed || lobby || (kind === 'bank' && !names.length)) continue
            if (names.length) {
                const [x, z] = pointOn(line, face, t, 0.27)
                this.out.signs.push({
                    name: `${building.id} · ${names[0]}`,
                    kind: 'lightbox',
                    text: names.shift(),
                    color: '#ffffff',
                    background: rng.pick(d.bands),
                    position: [x, bandY, z],
                    size: [width, band],
                    facing: FACES[face].facing,
                    intensity: 1.6
                })
            } else if (kind !== 'bank' && striped) {
                this.#push('signBand', pointOn(line, face, t, 0.26), bandY, face, { scale: [width, band, 1], color: rng.pick(stripe.colors), glow: stripe.glow * (shut ? 0.45 : 1) })
            }

            if (awning && !shut) this.#push('awning', pointOn(line, face, t, 0.02), glassH + 0.2, face, { scale: [bay - 0.3, 1, awning.depth], color: awning.color })
        }
        if (ledge) this.#ledge(line, face, height, ledge)
    }

    /** Entrada a las viviendas: muro ciego, puerta iluminada y marquesina. */
    #portal(line, face, t, width, height, glassH) {
        this.#push('pier', pointOn(line, face, t, 0.03), 0, face, { scale: [(width + 0.2) / 0.5, height, 0.3] }) // la pieza mide 0.5 m de ancho
        this.#push('shopfront', pointOn(line, face, t, 0.08), 0.15, face, { scale: [1.6, Math.min(glassH, 2.3), 1], color: this.data.portal, glow: 0.45 })
        this.#push('slab', pointOn(line, face, t, 0), Math.min(glassH, 2.3) + 0.2, face, { scale: [2.4, 0.15, 1] })
    }

    /** Saliente corrido sobre la planta baja: losa + antepecho (el balcón del primer piso). */
    #ledge(line, face, height, { depth }) {
        const along = line.length + 2 * depth // dobla la esquina
        this.#push('slab', pointOn(line, face, line.length / 2, 0), height - 0.3, face, { scale: [along, 0.3, depth] })
        this.#push('slab', pointOn(line, face, line.length / 2, depth - 0.12), height, face, { scale: [along, 0.75, 0.12] })
    }
}
