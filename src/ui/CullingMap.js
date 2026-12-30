/**
 * CullingMap — minimapa del frustum culling: la ciudad desde arriba y lo que la cámara manda dibujar.
 *
 * Canvas 2D, sin Three.js: recibe los números de world/helpers/CullingProbe. No añade ninguna pasada de
 * render. El fondo (tierra y edificios) se dibuja una vez y se copia en cada actualización.
 */
export default class CullingMap {
    /** @param {HTMLCanvasElement} canvas  @param {object} options  { bounds: [x0, z0, x1, z1], colors, width } */
    constructor(canvas, { bounds, colors, width }) {
        this.canvas = canvas
        this.colors = colors
        const [x0, z0, x1, z1] = bounds
        const ratio = Math.min(window.devicePixelRatio, 2)
        canvas.width = Math.round(width * ratio)
        canvas.height = Math.round((canvas.width * (z1 - z0)) / (x1 - x0))
        this.scale = canvas.width / (x1 - x0)
        this.origin = [x0, z0]
        this.dot = { drawn: 2 * ratio, far: 1.3 * ratio, outside: 1.3 * ratio } // no solo el color: lo dibujado, más grande
        this.ratio = ratio
    }

    #x = (x) => (x - this.origin[0]) * this.scale
    #y = (z) => (z - this.origin[1]) * this.scale // +Z (el mar), hacia abajo

    #path(ctx, points) {
        ctx.beginPath()
        points.forEach(([x, z], i) => ctx[i ? 'lineTo' : 'moveTo'](this.#x(x), this.#y(z)))
        ctx.closePath()
    }

    setPlan({ land, buildings }) {
        this.base = Object.assign(document.createElement('canvas'), { width: this.canvas.width, height: this.canvas.height })
        const ctx = this.base.getContext('2d')
        ctx.fillStyle = this.colors.sea
        ctx.fillRect(0, 0, this.base.width, this.base.height)
        ctx.fillStyle = this.colors.land
        this.#path(ctx, land)
        ctx.fill()
        ctx.fillStyle = this.colors.building
        for (const [x0, z0, x1, z1] of buildings) ctx.fillRect(this.#x(x0), this.#y(z0), (x1 - x0) * this.scale, (z1 - z0) * this.scale)
    }

    draw({ groups, camera, cone }) {
        const ctx = this.canvas.getContext('2d')
        ctx.drawImage(this.base, 0, 0)
        this.#path(ctx, cone)
        ctx.fillStyle = this.colors.cone
        ctx.fill()
        ctx.strokeStyle = this.colors.camera
        ctx.lineWidth = this.ratio
        ctx.stroke()
        // Lo dibujado, al final: queda encima
        for (const state of ['outside', 'far', 'drawn']) {
            const size = this.dot[state]
            ctx.fillStyle = this.colors[state]
            for (const group of groups) {
                if (group.state !== state) continue
                for (let i = 0; i < group.points.length; i += 2) ctx.fillRect(this.#x(group.points[i]) - size / 2, this.#y(group.points[i + 1]) - size / 2, size, size)
            }
        }
        ctx.beginPath()
        ctx.arc(this.#x(camera[0]), this.#y(camera[1]), 3.5 * this.ratio, 0, Math.PI * 2)
        ctx.fillStyle = this.colors.camera
        ctx.fill()
    }
}
