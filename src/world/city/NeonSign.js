import * as THREE from 'three'
import NeonMaterial from '../../materials/NeonMaterial.js'

/**
 * NeonSign — un letrero: dibujo 2D en un <canvas> → CanvasTexture → plano con NeonMaterial.
 *
 * El canvas permite "pintar" texto y formas con la API 2D del navegador (fillText, arc, sombras)
 * y usarlo como textura: no hace falta un archivo de imagen por letrero.
 *
 * Tipos (`kind`):
 *   'lightbox' → caja de luz: fondo de color y texto (paneles de tiendas, bancos)
 *   'neon'     → tubos: trazos de color con halo y núcleo blanco sobre negro (mezcla aditiva)
 *   'emblem'   → neón circular con un signo o una palabra corta dentro
 *   'poster'   → cartel publicitario retroiluminado (dibujo abstracto)
 *
 * El plano se orienta con `facing` ('x', '-x', 'z', '-z'): la dirección hacia la que mira.
 */
const FONT = 'Bahnschrift, "DIN Condensed", "Roboto Condensed", "Arial Narrow", Arial, sans-serif'
const PIXELS_PER_METER = 48
const MAX_SIDE = 1024

export default class NeonSign {
    /** Las texturas se comparten entre letreros idénticos (mismo dibujo, misma textura en la GPU). */
    static #textures = new Map()

    constructor(def) {
        this.def = def
        const [width, height] = def.size
        this.texture = NeonSign.#textureFor(def)

        const chars = [...(def.text ?? ' ')].length
        this.material = new NeonMaterial({
            map: this.texture,
            intensity: def.intensity ?? (def.kind === 'lightbox' || def.kind === 'poster' ? 1.2 : 3),
            additive: def.kind === 'neon' || def.kind === 'emblem',
            flicker: def.flicker ?? 'none',
            segments: chars,
            vertical: height > width,
            seed: def.seed ?? NeonSign.#hash(def.text ?? def.name ?? '')
        })
        this.geometry = new THREE.PlaneGeometry(width, height)
        this.mesh = new THREE.Mesh(this.geometry, this.material)
        this.mesh.name = `Letrero · ${def.name ?? def.text}`
        this.mesh.position.set(...def.position)
        // PlaneGeometry mira a +Z: se gira para que mire a `facing`
        this.mesh.rotation.y = { z: 0, '-z': Math.PI, x: Math.PI / 2, '-x': -Math.PI / 2 }[def.facing ?? 'z']
        this.mesh.updateMatrix()
        this.mesh.matrixAutoUpdate = false
    }

    static #hash(text) {
        let h = 2166136261
        for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
        return ((h >>> 0) % 1000) / 10
    }

    static #textureFor(def) {
        const key = JSON.stringify([def.kind, def.text, def.color, def.background, def.size])
        if (!NeonSign.#textures.has(key)) {
            const texture = new THREE.CanvasTexture(NeonSign.#draw(def))
            texture.colorSpace = THREE.SRGBColorSpace // el canvas está en sRGB (como cualquier imagen)
            texture.anisotropy = 4 // nitidez vista de lado
            texture.userData.users = 0
            NeonSign.#textures.set(key, texture)
        }
        const texture = NeonSign.#textures.get(key)
        texture.userData.users++
        return texture
    }

    // ── Dibujo en canvas ──────────────────────────────────────────────

    static #draw(def) {
        const [w, h] = def.size
        const scale = Math.min(PIXELS_PER_METER, MAX_SIDE / Math.max(w, h))
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(16, Math.round(w * scale))
        canvas.height = Math.max(16, Math.round(h * scale))
        const ctx = canvas.getContext('2d')
        const draw = { lightbox: NeonSign.#lightbox, neon: NeonSign.#neon, emblem: NeonSign.#emblem, poster: NeonSign.#poster }
        draw[def.kind](ctx, canvas.width, canvas.height, def)
        return canvas
    }

    /**
     * Escribe el texto lo más grande que quepa en la caja, midiendo el ancho REAL de cada línea: en
     * español una «I» y una «M» no ocupan lo mismo.
     *   - caja ancha: en 1, 2 o 3 líneas, partiendo por palabras
     *   - caja alta:  letras apiladas o el texto girado 90°, lo que dé mejor tamaño
     * @param {(text, x, y, size) => void} paint  dibuja una línea centrada en (x, y)
     */
    static #text(ctx, text, w, h, padding, paint) {
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        const [boxW, boxH] = [w - padding * 2, h - padding * 2]
        const setSize = (size) => (ctx.font = `bold ${size}px ${FONT}`)
        const widthOf = (line) => (setSize(100), ctx.measureText(line).width / 100) // por píxel de fuente
        const lineHeight = 1.05
        const fit = (lines, width, height) => Math.min(width / Math.max(...lines.map(widthOf)), height / (lines.length * lineHeight))
        const write = (lines, size, x, y) => {
            setSize(size)
            lines.forEach((line, i) => paint(line, x, y + (i - (lines.length - 1) / 2) * size * lineHeight + size * 0.06, size))
        }

        if (h > w * 1.2) {
            const letters = [...text.replaceAll(' ', '')]
            const stacked = fit(letters, boxW, boxH)
            const rotated = fit([text], boxH, boxW)
            if (stacked > rotated * 0.8) return write(letters, stacked, w / 2, h / 2) // apilado se lee mejor
            ctx.save()
            ctx.translate(w / 2, h / 2)
            ctx.rotate(Math.PI / 2)
            write([text], rotated, 0, 0)
            ctx.restore()
            return
        }
        let best = { size: 0 }
        for (const lines of NeonSign.#breaks(text.split(' '))) {
            const size = fit(lines, boxW, boxH)
            if (size > best.size) best = { size, lines }
        }
        write(best.lines, best.size, w / 2, h / 2)
    }

    /** Todas las formas de repartir las palabras en 1, 2 o 3 líneas. */
    static #breaks(words, left = 3) {
        const all = [[words.join(' ')]]
        if (left > 1) for (let i = 1; i < words.length; i++) for (const rest of NeonSign.#breaks(words.slice(i), left - 1)) all.push([words.slice(0, i).join(' '), ...rest])
        return all
    }

    static #lightbox(ctx, w, h, def) {
        const border = Math.min(w, h) * 0.06
        ctx.fillStyle = def.background ?? '#202020'
        ctx.fillRect(0, 0, w, h)
        ctx.strokeStyle = 'rgba(255,255,255,0.55)'
        ctx.lineWidth = border * 0.5
        ctx.strokeRect(border, border, w - border * 2, h - border * 2)
        ctx.fillStyle = def.color ?? '#ffffff'
        NeonSign.#text(ctx, def.text, w, h, border * 2.4, (line, x, y) => ctx.fillText(line, x, y))
    }

    /** Neón: halo de color (shadowBlur) + trazo de color + núcleo casi blanco, como un tubo real. */
    static #tube(ctx, color, width, paint) {
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        ctx.shadowColor = color
        ctx.shadowBlur = width * 3
        ctx.strokeStyle = color
        ctx.lineWidth = width
        paint()
        ctx.shadowBlur = 0
        ctx.strokeStyle = 'rgba(255,255,255,0.85)'
        ctx.lineWidth = width * 0.35
        paint()
    }

    static #neon(ctx, w, h, def) {
        ctx.fillStyle = '#000'
        ctx.fillRect(0, 0, w, h)
        const pad = Math.min(w, h) * 0.12
        const width = Math.max(2, Math.min(w, h) * 0.035)
        NeonSign.#text(ctx, def.text, w, h, pad * 1.3, (line, x, y, size) => NeonSign.#tube(ctx, def.color, Math.max(2, size * 0.06), () => ctx.strokeText(line, x, y)))
        if (def.frame) NeonSign.#tube(ctx, def.color, width, () => ctx.strokeRect(pad * 0.4, pad * 0.4, w - pad * 0.8, h - pad * 0.8))
    }

    static #emblem(ctx, w, h, def) {
        ctx.fillStyle = '#000'
        ctx.fillRect(0, 0, w, h)
        const r = Math.min(w, h) * 0.4
        const width = Math.max(3, r * 0.1)
        NeonSign.#tube(ctx, def.color, width, () => {
            ctx.beginPath()
            ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2)
            ctx.stroke()
        })
        const inner = r * 1.5 // caja del texto, dentro del círculo
        ctx.save()
        ctx.translate((w - inner) / 2, (h - inner) / 2)
        NeonSign.#text(ctx, def.text, inner, inner, 0, (line, x, y, size) => NeonSign.#tube(ctx, def.color, Math.max(2, Math.min(width * 0.7, size * 0.07)), () => ctx.strokeText(line, x, y)))
        ctx.restore()
    }

    /** Cartel publicitario abstracto: degradado, formas y un rótulo. */
    static #poster(ctx, w, h, def) {
        const gradient = ctx.createLinearGradient(0, 0, w, h)
        gradient.addColorStop(0, def.background ?? '#f0c27a')
        gradient.addColorStop(1, def.color ?? '#7a3b2e')
        ctx.fillStyle = gradient
        ctx.fillRect(0, 0, w, h)
        ctx.fillStyle = 'rgba(255,255,255,0.35)'
        ctx.beginPath()
        ctx.arc(w * 0.62, h * 0.42, Math.min(w, h) * 0.28, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = 'rgba(40,20,10,0.55)'
        ctx.fillRect(0, h * 0.78, w, h * 0.22)
        ctx.fillStyle = '#fff'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.font = `bold ${h * 0.12}px ${FONT}`
        ctx.fillText(def.text ?? '', w / 2, h * 0.89)
    }

    dispose() {
        this.geometry.dispose()
        this.material.dispose()
        this.texture.userData.users--
        if (this.texture.userData.users <= 0) {
            this.texture.dispose()
            for (const [key, texture] of NeonSign.#textures) if (texture === this.texture) NeonSign.#textures.delete(key)
        }
        this.mesh.removeFromParent()
    }
}
