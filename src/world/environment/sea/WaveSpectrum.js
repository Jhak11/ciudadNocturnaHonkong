import * as THREE from 'three'
import Random from '../../../utils/Random.js'

/**
 * WaveSpectrum — rizado del viento, precalculado en una textura que se repite sin costura.
 *
 * Suma `count` senos con longitudes de onda que dividen exactamente al tamaño de la textura (por eso
 * encaja consigo misma), direcciones repartidas alrededor del viento y energía decreciente: la misma
 * idea que un espectro oceánico (Phillips), pero calculada una vez y no con una FFT en cada frame.
 *
 *   r, g → pendiente (x, z)     b → altura     a → pendiente²
 *
 * Al reducirse, los mipmaps promedian: la pendiente tiende a 0 y (a − r² − g²) mide cuánto detalle
 * se ha perdido. El shader lo convierte en rugosidad: el mar lejano no centellea ni se vuelve espejo.
 */
export default class WaveSpectrum {
    static create({ size = 256, count = 56, wind = 0.6, seed = 11 } = {}) {
        const random = new Random(seed)
        const waves = []
        while (waves.length < count) {
            const n = Math.round(2 * Math.pow(22, random.next())) // ciclos por textura: de 2 a 44
            const angle = wind + (random.next() + random.next() + random.next() - 1.5) * 1.5
            const [kx, kz] = [Math.round(n * Math.cos(angle)), Math.round(n * Math.sin(angle))]
            const k = Math.hypot(kx, kz)
            if (k > 0) waves.push({ kx, kz, k, slope: Math.pow(k, -0.45), phase: random.range(0, Math.PI * 2) })
        }
        const norm = Math.sqrt(waves.reduce((sum, w) => sum + 0.5 * w.slope * w.slope, 0))

        // sin y cos tabulados: fase entera módulo `size`
        const step = (Math.PI * 2) / size
        const data = new Uint16Array(size * size * 4)
        const acc = new Float32Array(size * size * 3)
        for (const w of waves) {
            const amplitude = w.slope / norm
            const sin = Float32Array.from({ length: size }, (_, i) => Math.sin(i * step + w.phase) * amplitude)
            const cos = Float32Array.from({ length: size }, (_, i) => (Math.cos(i * step + w.phase) * amplitude) / w.k)
            for (let z = 0, o = 0; z < size; z++) {
                for (let x = 0; x < size; x++, o += 3) {
                    const i = (((w.kx * x + w.kz * z) % size) + size) % size
                    acc[o] -= (sin[i] * w.kx) / w.k
                    acc[o + 1] -= (sin[i] * w.kz) / w.k
                    acc[o + 2] += cos[i]
                }
            }
        }
        const half = THREE.DataUtils.toHalfFloat
        for (let i = 0; i < size * size; i++) {
            const [x, z, h] = [acc[i * 3], acc[i * 3 + 1], acc[i * 3 + 2]]
            data.set([half(x), half(z), half(h), half(x * x + z * z)], i * 4)
        }
        const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.HalfFloatType)
        texture.wrapS = texture.wrapT = THREE.RepeatWrapping
        texture.magFilter = THREE.LinearFilter
        texture.minFilter = THREE.LinearMipmapLinearFilter
        texture.generateMipmaps = true
        texture.anisotropy = 8
        texture.needsUpdate = true
        return texture
    }
}
