/**
 * Random — generador pseudoaleatorio con semilla (algoritmo mulberry32).
 *
 * ¿Por qué no Math.random()? Porque no se puede "repetir". Con una semilla,
 * la misma secuencia de números sale siempre igual → la misma ciudad en
 * cada recarga, y podemos guardar/compartir una ciudad con solo un número.
 *
 * Es un generador de 32 bits: rápido y suficiente para gráficos,
 * NO apto para criptografía.
 */
export default class Random {
    constructor(seed = 1) {
        this.reset(seed)
    }

    /** Reinicia la secuencia (opcionalmente con otra semilla). */
    reset(seed = this.seed) {
        this.seed = seed >>> 0 // fuerza entero sin signo de 32 bits
        this.state = this.seed
    }

    /** Número en [0, 1). */
    next() {
        let t = (this.state = (this.state + 0x6d2b79f5) >>> 0)
        t = Math.imul(t ^ (t >>> 15), t | 1)
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }

    /** Real en [min, max). */
    range(min, max) {
        return min + (max - min) * this.next()
    }

    /** Entero en [min, max] (ambos incluidos). */
    int(min, max) {
        return Math.floor(this.range(min, max + 1))
    }

    /** true con probabilidad p (0..1). */
    chance(p) {
        return this.next() < p
    }

    /** Clave de `weights` ({ clave: peso }) que toca a `roll`, un número en [0, 1). */
    static weighted(weights, roll) {
        const entries = Object.entries(weights)
        let left = roll * entries.reduce((sum, [, weight]) => sum + weight, 0)
        for (const [key, weight] of entries) if ((left -= weight) < 0) return key
        return entries[0][0]
    }

    /** Elemento aleatorio de un arreglo. */
    pick(array) {
        return array[Math.floor(this.next() * array.length)]
    }
}
