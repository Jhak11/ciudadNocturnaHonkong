import Engine from '../core/Engine.js'
import config from '../config/config.js'

/**
 * ReferenceOverlay — superpone la imagen de referencia sobre el render.
 *
 * Herramienta de "camera matching": si la cámara 3D tiene el mismo FOV vertical
 * que la foto, basta con mostrar la imagen a 100 % de alto y centrada para que
 * cada píxel coincida, sin importar el ancho de la ventana (el FOV de
 * THREE.PerspectiveCamera es vertical; el horizontal se adapta al aspect).
 *
 * Modos de mezcla:
 *   normal     → imagen semitransparente encima
 *   difference → lo que coincide se ve oscuro; lo que no, brilla
 *
 * Guías: tercios, línea de horizonte y punto de fuga medidos en cada referencia.
 * Activación: GUI (#debug) o ?ref=0.5 en la URL (opacidad); ?refimg=color|greybox|original.
 */
export default class ReferenceOverlay {
    constructor() {
        this.engine = new Engine()
        this.debug = this.engine.debug
        const query = new URLSearchParams(window.location.search)
        const urlOpacity = query.get('ref')
        this.params = {
            image: query.get('refimg') ?? config.reference.default,
            visible: urlOpacity !== null,
            opacity: urlOpacity !== null ? Number(urlOpacity) || 0.5 : 0.5,
            blend: 'normal',
            guides: urlOpacity !== null
        }

        this.#createDom()
        this.#apply()
        this.#setDebug()
    }

    get settings() {
        return config.reference.images[this.params.image]
    }

    #createDom() {
        this.container?.remove()
        const { width, height } = this.settings.size

        this.container = document.createElement('div')
        Object.assign(this.container.style, {
            position: 'fixed',
            top: '0',
            left: '50%',
            height: '100%',
            aspectRatio: `${width} / ${height}`,
            transform: 'translateX(-50%)',
            pointerEvents: 'none',
            zIndex: '1'
        })

        this.image = document.createElement('img')
        this.image.src = this.settings.image
        Object.assign(this.image.style, { position: 'absolute', inset: '0', width: '100%', height: '100%' })

        // Guías en SVG con el sistema de coordenadas de la imagen (viewBox = píxeles originales)
        const h = this.settings.horizonY
        const vp = this.settings.vanishingPoint
        this.guides = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
        this.guides.setAttribute('viewBox', `0 0 ${width} ${height}`)
        this.guides.setAttribute('preserveAspectRatio', 'none')
        Object.assign(this.guides.style, { position: 'absolute', inset: '0', width: '100%', height: '100%' })
        this.guides.innerHTML = `
            <g stroke="rgba(255,255,255,0.5)" stroke-width="1.5" fill="none">
                <line x1="${width / 3}" y1="0" x2="${width / 3}" y2="${height}" />
                <line x1="${(2 * width) / 3}" y1="0" x2="${(2 * width) / 3}" y2="${height}" />
                <line x1="0" y1="${height / 3}" x2="${width}" y2="${height / 3}" />
                <line x1="0" y1="${(2 * height) / 3}" x2="${width}" y2="${(2 * height) / 3}" />
            </g>
            <line x1="0" y1="${h}" x2="${width}" y2="${h}" stroke="#00e5ff" stroke-width="2" stroke-dasharray="12 8" />
            <circle cx="${vp[0]}" cy="${vp[1]}" r="10" stroke="#ff2a6a" stroke-width="3" fill="none" />
        `

        this.container.append(this.image, this.guides)
        document.body.appendChild(this.container)
    }

    #apply() {
        this.container.style.display = this.params.visible || this.params.guides ? 'block' : 'none'
        this.image.style.display = this.params.visible ? 'block' : 'none'
        this.image.style.opacity = this.params.opacity
        this.image.style.mixBlendMode = this.params.blend
        this.guides.style.display = this.params.guides ? 'block' : 'none'
    }

    #setDebug() {
        const folder = this.debug.folder('Referencia')
        if (!folder) return
        const apply = () => this.#apply()
        folder
            .add(this.params, 'image', Object.keys(config.reference.images))
            .name('Imagen')
            .onChange(() => {
                this.#createDom()
                apply()
            })
        folder.add(this.params, 'visible').name('Mostrar imagen').onChange(apply)
        folder.add(this.params, 'opacity', 0, 1, 0.01).name('Opacidad').onChange(apply)
        folder.add(this.params, 'blend', ['normal', 'difference']).name('Mezcla').onChange(apply)
        folder.add(this.params, 'guides').name('Guías (tercios, horizonte)').onChange(apply)
    }

    dispose() {
        this.container.remove()
    }
}
