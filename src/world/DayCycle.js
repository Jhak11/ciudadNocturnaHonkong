const DEG = Math.PI / 180

/** Hex sRGB → [r, g, b] lineal: mezclar luz en sRGB oscurecería los tonos intermedios. */
const linear = (hex) =>
    [1, 3, 5].map((i) => {
        const c = parseInt(hex.slice(i, i + 2), 16) / 255
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
const mix = (a, b, k) => a + (b - a) * k
const smooth = (x, a, b) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)
}

/**
 * DayCycle — qué luz hay a cada hora. Lógica pura, sin Three.js (se prueba con tools/day-report.mjs).
 *
 *   hora → fases vecinas (config/daytime.js) → valores interpolados + dirección del sol → clima
 *
 * No toca la escena: quien escribe es Atmosphere, que ya llevaba el clima y el apagón.
 * Colores devueltos como [r, g, b] lineales.
 */
export default class DayCycle {
    /** @param {object} data  config/daytime.js */
    constructor(data) {
        this.data = data
        this.phases = data.phases.map((phase) => ({
            ...phase,
            values: Object.fromEntries(Object.entries(phase.values).map(([key, v]) => [key, typeof v === 'string' ? linear(v) : v]))
        }))
        const length = Math.hypot(...data.moon)
        this.moon = data.moon.map((v) => v / length)
    }

    static wrap(hour) {
        return ((hour % 24) + 24) % 24
    }

    /** Fase en curso: la última que ha empezado. */
    phaseAt(hour) {
        return this.phases.findLast((phase) => phase.hour <= hour + 1e-6) ?? this.phases.at(-1)
    }

    next(hour) {
        return this.phases[(this.phases.indexOf(this.phaseAt(hour)) + 1) % this.phases.length]
    }

    /**
     * Hacia el sol, en coordenadas de la escena: +X este, +Y arriba, +Z sur (el mar).
     * Equinoccio: el sol recorre el ecuador celeste, 15° por hora.
     */
    sun(hour) {
        const angle = (hour - 12) * 15 * DEG
        const latitude = this.data.latitude * DEG
        return [-Math.sin(angle), Math.cos(latitude) * Math.cos(angle), Math.sin(latitude) * Math.cos(angle)]
    }

    /** Valores de la hora, sin clima. */
    at(hour) {
        const i = this.phases.indexOf(this.phaseAt(hour))
        const [a, b] = [this.phases[i], this.phases[(i + 1) % this.phases.length]]
        const span = DayCycle.wrap(b.hour - a.hour) || 24
        const k = DayCycle.wrap(hour - a.hour) / span
        return Object.fromEntries(Object.entries(a.values).map(([key, v]) => [key, Array.isArray(v) ? v.map((c, j) => mix(c, b.values[key][j], k)) : mix(v, b.values[key], k)]))
    }

    /**
     * Hora y clima juntos. Cielo cubierto de día: el sol casi no pasa, el ambiente sube y todo se vuelve
     * gris. De noche no cambia nada (`day` = 0): el look está calibrado con lluvia.
     * @param {number} cover  cobertura de nubes del clima, 0–1
     */
    light(hour, cover) {
        const v = this.at(hour)
        const overcast = smooth(cover, 0.2, 0.65)
        const dull = overcast * v.day
        const grey = (c, amount) => {
            const l = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
            return [0.94, 1, 1.07].map((tint, i) => mix(c[i], l * tint, amount))
        }
        for (const key of ['zenith', 'middle', 'horizon', 'fog', 'hemiSky']) v[key] = grey(v[key], 0.85 * dull)
        for (const key of ['cloudLit', 'cloudShadow']) v[key] = grey(v[key], 0.8 * dull).map((c) => c * (1 - 0.5 * dull))
        v.glow = v.glow.map((c) => c * (1 - 0.8 * overcast))
        v.keyLight *= 1 - 0.9 * dull
        v.hemi *= 1 + 0.6 * dull
        const sun = this.sun(hour)
        // Sol y luna son la misma luz. Se cambia de uno a otra a −5°, cuando su intensidad es 0
        const isSun = sun[1] > Math.sin(-5 * DEG)
        // El horizonte tapa el sol antes de que sus rayos sean horizontales: sin esto, sombras infinitas
        const low = Math.max(sun[1], Math.sin(3 * DEG))
        const length = Math.hypot(sun[0], low, sun[2])
        return { ...v, sun, isSun, moon: this.moon, clear: 1 - overcast, keyDirection: isSun ? [sun[0] / length, low / length, sun[2] / length] : this.moon }
    }
}
