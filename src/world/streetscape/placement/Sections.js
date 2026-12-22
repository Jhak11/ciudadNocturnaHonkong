/**
 * Sections — secciones (a lo largo) y franjas (a lo ancho) de la escena principal (sprint D0).
 *
 *   sección: tramo de avenida entre calles transversales (S0…S6, cityPlan / streetscape.js)
 *   franja:  banda de la sección transversal (AI, TR, MV, P2, MC, P3, IP, P4, AD)
 *   cruce:   calle transversal entre dos filas de manzanas (X…), detectado del plan
 *
 * Una colocación se nombra "sección/franja", p. ej. S2/IP. Datos puros: sin Three.js.
 */
export default class Sections {
    constructor(layout, data, measurements) {
        const a = layout.avenue
        this.avenue = a
        this.scene = data.scene

        // Franjas: las dos aceras y una por banda de la avenida
        const curb = measurements.curb
        const median = measurements.median.height
        this.strips = {
            AI: { id: 'AI', x0: a.x0 - a.sidewalkLeft, x1: a.x0, y: curb, kind: 'sidewalk' },
            AD: { id: 'AD', x0: a.x1, x1: a.x1 + a.sidewalkRight, y: curb, kind: 'sidewalk' }
        }
        a.bands.forEach((band, i) => {
            const id = data.bandStrips[i]
            if (!id) return
            const kind = band.type === 'median' ? 'median' : 'road'
            this.strips[id] = { id, x0: band.x0, x1: band.x1, y: kind === 'median' ? median : 0, kind, band }
        })

        this.sections = data.sections.map((s) => ({ ...s, z0: s.z[0], z1: s.z[1] }))

        // Filas de manzanas (ordenadas) y cruces de la escena: los huecos entre filas consecutivas
        this.rows = [...layout.rows].sort((p, q) => p[0] - q[0])
        this.crossings = []
        for (let i = 1; i < this.rows.length; i++) {
            const z0 = this.rows[i - 1][1]
            const z1 = this.rows[i][0]
            if (z1 - z0 < 0.5 || z1 < this.scene.z[0] || z0 > this.scene.z[1]) continue
            this.crossings.push({ id: `X${Math.round(z0)}`, z0, z1, index: this.crossings.length, section: this.sectionAt((z0 + z1) / 2)?.id ?? null })
        }
    }

    sectionAt(z) {
        return this.sections.find((s) => z >= s.z0 && z <= s.z1) ?? null
    }

    /** ID de la sección (o del cruce) que contiene z, para los informes y las etiquetas. */
    labelAt(z) {
        return this.sectionAt(z)?.id ?? this.crossings.find((c) => z >= c.z0 && z <= c.z1)?.id ?? '—'
    }

    /** Tramos con acera (filas de manzanas) dentro de [z0, z1]. */
    rowsWithin(z0, z1) {
        return this.rows.map(([a, b]) => [Math.max(a, z0), Math.min(b, z1)]).filter(([a, b]) => b - a > 0.5)
    }

    center(stripId) {
        const s = this.strips[stripId]
        return (s.x0 + s.x1) / 2
    }
}
