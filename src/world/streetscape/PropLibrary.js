import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import m from '../../config/measurements.js'
import SignalMaterial from '../../materials/SignalMaterial.js'
import NeonMaterial from '../../materials/NeonMaterial.js'

/**
 * PropLibrary — geometría y material de cada tipo de mobiliario (Fase 11, sprint D1).
 *
 * Cada tipo es una lista de PARTES { name, geometry, material, castShadow }: una parte por material.
 * Streetscape crea un InstancedMesh por parte, con las mismas matrices para todas las partes de un
 * tipo. La geometría es procedural (primitivas fusionadas con mergeGeometries), en coordenadas
 * locales: origen en el suelo, frente hacia +Z, largo a lo largo de X. Cambiarla por un .glb de
 * Blender = sustituir la geometría de una parte; nada más cambia.
 *
 * La biblioteca vive lo que vive la ciudad (se comparte entre reconstrucciones).
 */
export default class PropLibrary {
    constructor(cityMaterials) {
        this.city = cityMaterials
        this.#createMaterials()
        this.types = {
            lamp: this.#lamp(),
            lampDouble: this.#lamp(true),
            railing: this.#railing(),
            bollard: this.#bollard(),
            bin: this.#bin(),
            bench: this.#bench(),
            planter: this.#planter(),
            signalPole: this.#signalPole(),
            vehicleHead: this.#vehicleHead(),
            pedHead: this.#pedHead(),
            keepLeft: this.#keepLeft(),
            // Vehículos (sprint D3)
            car: this.#car(m.car),
            taxi: this.#car(m.taxi, true),
            van: this.#van(),
            bus: this.#bus(),
            tram: this.#tram(),
            // Planta baja, fachada y azotea (sprint D4)
            pier: this.#pier(),
            slab: [PropLibrary.#part('losa', PropLibrary.#box(1, 1, 1, 0, 0.5, 0.5), this.materials.ledge, true)], // 1 × 1 × 1 hacia +Z, se escala
            shutter: this.#shutter(),
            shopfront: this.#unitPanel('escaparate', this.materials.shopfront),
            signBand: this.#signBand(),
            awning: this.#awning(),
            acUnit: this.#acUnit(),
            waterTank: this.#waterTank(),
            antenna: this.#antenna(),
            dish: this.#dish(),
            // Litoral y puerto
            palm: this.#palm(),
            lifebuoy: this.#lifebuoy(),
            tree: this.#tree(),
            stall: this.#stall(),
            stool: this.#stool(),
            mooring: this.#mooring(),
            fender: [PropLibrary.#part('defensa', PropLibrary.#box(0.9, 2.2, 0.7, 0, -1), this.materials.tyre)],
            lantern: [PropLibrary.#part('luz', new THREE.OctahedronGeometry(0.35, 1), this.materials.glow, false, 'color')],
            lightPool: [PropLibrary.#part('mancha', new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2).translate(0, 0.04, 0), this.materials.lightPool, false, 'color')],
            container: this.#container(),
            crane: this.#crane(),
            mast: this.#mast(),
            ship: this.#ship(),
            boat: this.#boat(),
            wheel: this.#wheel(),
            tetrapod: this.#tetrapod()
        }
    }

    // ── Materiales ────────────────────────────────────────────────────

    #createMaterials() {
        const std = (color, roughness, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness })
        this.materials = {
            bollard: std('#2e3135', 0.5, 0.4),
            bin: std('#2f6b46', 0.55, 0.2),
            bench: std('#6b4f3a', 0.7),
            benchFrame: std('#2a2c30', 0.5, 0.6),
            planter: std('#8b867c', 0.9),
            bush: std('#2f4a2c', 1),
            signal: std('#1f2226', 0.45, 0.5),
            keepLeft: std('#d6d4cc', 0.5),
            // Barrotes de la barandilla: una textura con transparencia sobre un plano, en vez de 16
            // cilindros por módulo. alphaTest descarta los píxeles transparentes; alphaToCoverage los
            // suaviza con el MSAA del composer (sin bordes dentados en movimiento)
            railingPanel: new THREE.MeshStandardMaterial({
                map: PropLibrary.#barsTexture(),
                alphaTest: 0.5,
                alphaToCoverage: true,
                side: THREE.DoubleSide,
                roughness: 0.5,
                metalness: 0.4
            }),
            lens: new SignalMaterial(),
            // Litoral y puerto
            // Partes mate de varios colores en UN draw call: el color va por vértice (#tone)
            matte: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.1 }),
            foliage: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }),
            container: new THREE.MeshStandardMaterial({ map: PropLibrary.#containerTexture(), roughness: 0.65, metalness: 0.2 }),
            concrete: std('#8a8982', 0.95),
            containerPaint: std('#ffffff', 0.65, 0.2),
            // Mancha de luz: aditiva, y con la niebla de los neones (se apaga en vez de teñir)
            lightPool: PropLibrary.#lightPoolMaterial(),
            // Vehículos: la pintura es blanca y el color llega por instancia (instanceColor)
            paint: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.3, metalness: 0.5 }),
            glass: std('#0b0f14', 0.08, 0.7),
            tyre: std('#121212', 0.85),
            trim: std('#2a2c2f', 0.6, 0.3),
            // Faros y pilotos: colores por vértice × intensidad por instancia (apagados ≈ 0.25)
            lights: new THREE.MeshBasicMaterial({ vertexColors: true }),
            // Planta baja: paneles que emiten (color × brillo por instancia) y materiales de fachada
            glow: new THREE.MeshBasicMaterial({ color: '#ffffff' }),
            // Escaparate: interior pintado (luz de techo, estanterías, marco); color × brillo por instancia
            shopfront: new THREE.MeshBasicMaterial({ map: PropLibrary.#shopTexture() }),
            signBand: new THREE.MeshBasicMaterial(), // aparte de `glow`: de día se ve su pintura (City.setLight)
            shutter: new THREE.MeshStandardMaterial({ map: PropLibrary.#shutterTexture(), roughness: 0.55, metalness: 0.6 }),
            pier: std('#5a5752', 0.85),
            ledge: std('#b3ab9e', 0.8),
            awning: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.7, side: THREE.DoubleSide }),
            acUnit: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6, metalness: 0.2 }),
            roofMetal: std('#6d6f72', 0.6, 0.6),
            warning: new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 0.2, 0.15) }), // luz roja de las antenas (bloom)
            keepLeftSign: new THREE.MeshBasicMaterial({ map: PropLibrary.#keepLeftTexture(), color: new THREE.Color(1.6, 1.6, 1.6) })
        }
        // Rugosidad en seco: con la lluvia baja (setLook)
        for (const mat of Object.values(this.materials)) if (mat.isMeshStandardMaterial) mat.userData.dryRoughness = mat.roughness
    }

    /**
     * Interior de un escaparate visto desde la calle: más luz arriba (fluorescentes del techo),
     * suelo en penumbra, siluetas de estanterías y el marco con un montante. Sin esto, un panel
     * emisivo uniforme se lee como una pared blanca.
     */
    static #shopTexture() {
        const canvas = document.createElement('canvas')
        canvas.width = 128
        canvas.height = 128
        const ctx = canvas.getContext('2d')
        const light = ctx.createLinearGradient(0, 0, 0, 128)
        light.addColorStop(0, '#ffffff')
        light.addColorStop(0.55, '#b8b8b8')
        light.addColorStop(1, '#4a4a4a')
        ctx.fillStyle = light
        ctx.fillRect(0, 0, 128, 128)
        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)' // tubos del techo
        for (let x = 10; x < 128; x += 30) ctx.fillRect(x, 6, 18, 3)
        ctx.fillStyle = 'rgba(30, 26, 22, 0.55)' // estanterías y mostrador
        ctx.fillRect(8, 46, 22, 70)
        ctx.fillRect(98, 40, 22, 76)
        ctx.fillRect(44, 82, 40, 34)
        ctx.fillStyle = 'rgba(30, 26, 22, 0.3)'
        for (let y = 56; y < 112; y += 14) { ctx.fillRect(8, y, 22, 2); ctx.fillRect(98, y, 22, 2) }
        ctx.strokeStyle = '#1c1c1e' // marco y montante
        ctx.lineWidth = 6
        ctx.strokeRect(0, 0, 128, 128)
        ctx.fillStyle = '#1c1c1e'
        ctx.fillRect(62, 0, 4, 128)
        const texture = new THREE.CanvasTexture(canvas)
        texture.colorSpace = THREE.SRGBColorSpace
        return texture
    }

    /** Persiana metálica: lamas horizontales con algo de suciedad abajo. */
    static #shutterTexture() {
        const canvas = document.createElement('canvas')
        canvas.width = 64
        canvas.height = 256
        const ctx = canvas.getContext('2d')
        for (let y = 0; y < 256; y += 8) {
            ctx.fillStyle = '#d8d8d8'
            ctx.fillRect(0, y, 64, 5)
            ctx.fillStyle = '#9a9a9a'
            ctx.fillRect(0, y + 5, 64, 3)
        }
        const grime = ctx.createLinearGradient(0, 160, 0, 256)
        grime.addColorStop(0, 'rgba(40, 36, 30, 0)')
        grime.addColorStop(1, 'rgba(40, 36, 30, 0.55)')
        ctx.fillStyle = grime
        ctx.fillRect(0, 0, 64, 256)
        const texture = new THREE.CanvasTexture(canvas)
        texture.colorSpace = THREE.SRGBColorSpace
        return texture
    }

    /** Chapa ondulada con marco: el relieve del contenedor sin gastar triángulos. */
    static #containerTexture() {
        const canvas = document.createElement('canvas')
        canvas.width = 256
        canvas.height = 64
        const ctx = canvas.getContext('2d')
        for (let x = 0; x < 256; x += 8) {
            ctx.fillStyle = '#ffffff'
            ctx.fillRect(x, 0, 5, 64)
            ctx.fillStyle = '#9c9c9c'
            ctx.fillRect(x + 5, 0, 3, 64)
        }
        ctx.strokeStyle = '#7d7d7d'
        ctx.lineWidth = 6
        ctx.strokeRect(0, 0, 256, 64)
        const texture = new THREE.CanvasTexture(canvas)
        texture.colorSpace = THREE.SRGBColorSpace
        texture.anisotropy = 4
        return texture
    }

    /** Degradado radial negro → blanco para sumar luz al suelo bajo las farolas y los proyectores. */
    static #lightPoolMaterial() {
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = 128
        const ctx = canvas.getContext('2d')
        const light = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
        light.addColorStop(0, '#ffffff')
        light.addColorStop(0.35, '#8c8c8c')
        light.addColorStop(0.7, '#2c2c2c')
        light.addColorStop(1, '#000000')
        ctx.fillStyle = light
        ctx.fillRect(0, 0, 128, 128)
        const texture = new THREE.CanvasTexture(canvas)
        texture.colorSpace = THREE.SRGBColorSpace
        const material = new NeonMaterial({ map: texture, intensity: 1, additive: true })
        Object.assign(material, { side: THREE.FrontSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })
        return material
    }

    static #barsTexture() {
        const canvas = document.createElement('canvas')
        canvas.width = 256
        canvas.height = 64
        const ctx = canvas.getContext('2d')
        ctx.fillStyle = '#ffffff'
        for (let x = 6; x < 256; x += 16) ctx.fillRect(x, 0, 4, 64) // 16 barrotes en 2 m: cada 12.5 cm
        ctx.fillRect(0, 0, 256, 4)
        ctx.fillRect(0, 60, 256, 4)
        const texture = new THREE.CanvasTexture(canvas)
        texture.colorSpace = THREE.SRGBColorSpace
        texture.anisotropy = 4
        return texture
    }

    /** Baliza "keep left" de Hong Kong: círculo azul con flecha blanca hacia abajo a la izquierda. */
    static #keepLeftTexture() {
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = 128
        const ctx = canvas.getContext('2d')
        ctx.fillStyle = '#f2f2ea'
        ctx.fillRect(0, 0, 128, 128)
        ctx.fillStyle = '#1f5fbf'
        ctx.beginPath()
        ctx.arc(64, 64, 56, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = '#ffffff'
        ctx.lineWidth = 12
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(86, 42)
        ctx.lineTo(44, 84)
        ctx.moveTo(44, 54)
        ctx.lineTo(44, 84)
        ctx.lineTo(74, 84)
        ctx.stroke()
        const texture = new THREE.CanvasTexture(canvas)
        texture.colorSpace = THREE.SRGBColorSpace
        return texture
    }

    // ── Ayudas de geometría ───────────────────────────────────────────

    static #box(w, h, d, x = 0, y = 0, z = 0) {
        return new THREE.BoxGeometry(w, h, d).translate(x, y, z)
    }

    static #cylinder(rTop, rBottom, h, segments, x = 0, y = 0, z = 0) {
        return new THREE.CylinderGeometry(rTop, rBottom, h, segments).translate(x, y, z)
    }

    /** Fusiona y libera las piezas sueltas. */
    static #merge(list) {
        const merged = mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)))
        list.forEach((g) => g.dispose())
        return merged
    }

    /**
     * @param tint  'color'  → color de la instancia (pintura, toldo, escaparate × glow)
     *              'lights' → intensidad de los faros de la instancia (apagados / encendidos)
     */
    static #part(name, geometry, material, castShadow = false, tint = null) {
        return { name, geometry, material, castShadow, tint }
    }

    /** Pone colores por vértice a una geometría (para las partes con vertexColors). */
    static #paint(geometry, [r, g, b]) {
        const g2 = geometry.index ? geometry.toNonIndexed() : geometry
        if (g2 !== geometry) geometry.dispose()
        const n = g2.attributes.position.count
        g2.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [r, g, b]).flat(), 3))
        return g2
    }

    /** Como #paint, con un color hex: para las partes con el material `matte` o `foliage`. */
    static #tone(geometry, hex) {
        return PropLibrary.#paint(geometry, new THREE.Color(hex).toArray())
    }

    /** Estrecha la parte de arriba de una caja a lo largo de z (cabina inclinada). */
    static #taper(geometry, factor) {
        const p = geometry.attributes.position
        geometry.computeBoundingBox()
        const { min, max } = geometry.boundingBox
        const cz = (min.z + max.z) / 2
        for (let i = 0; i < p.count; i++) if (p.getY(i) > (min.y + max.y) / 2) p.setZ(i, cz + (p.getZ(i) - cz) * factor)
        geometry.computeVertexNormals()
        return geometry
    }

    /** 4 ruedas (o 6) en la caja de un vehículo de ancho w. */
    static #wheels(w, radius, axles) {
        const list = []
        for (const z of axles) for (const s of [-1, 1]) list.push(new THREE.CylinderGeometry(radius, radius, 0.24, 12).rotateZ(Math.PI / 2).translate(s * (w / 2 - 0.12), radius, z))
        return PropLibrary.#merge(list)
    }

    /** Faros delanteros (blancos) y pilotos traseros (rojos) de un vehículo de ancho w y largo l. */
    static #headlights(w, l, y, extra = []) {
        const front = [1, 0.92, 0.75]
        const rear = [1, 0.05, 0.03]
        const lamps = []
        for (const s of [-1, 1]) {
            lamps.push(PropLibrary.#paint(PropLibrary.#box(0.32, 0.14, 0.04, s * (w / 2 - 0.3), y, l / 2 + 0.01), front))
            lamps.push(PropLibrary.#paint(PropLibrary.#box(0.28, 0.14, 0.04, s * (w / 2 - 0.25), y, -l / 2 - 0.01), rear))
        }
        return PropLibrary.#merge([...lamps, ...extra])
    }

    // ── Tipos ─────────────────────────────────────────────────────────

    /** Farola de la Fase 4: poste + brazo (proyecta sombra) y cabeza emisiva. `double`: un brazo a cada lado. */
    #lamp(double = false) {
        const L = m.props.lamp
        const sides = double ? [1, -1] : [1]
        const body = PropLibrary.#merge([
            PropLibrary.#cylinder(0.1, 0.14, L.height, 6, 0, L.height / 2),
            ...sides.map((s) => PropLibrary.#box(L.arm, 0.12, 0.12, (s * L.arm) / 2, L.height - 0.1))
        ])
        const head = PropLibrary.#merge(sides.map((s) => PropLibrary.#box(0.9, 0.18, 0.4, s * (L.arm - 0.3), L.height - 0.25)))
        return [PropLibrary.#part('poste', body, this.city.lampPost, true), PropLibrary.#part('cabeza', head, this.city.lampHead, true)]
    }

    /** Módulo de barandilla de 2 m a lo largo de X: marco (pasamanos, zócalo, poste) + plano de barrotes. */
    #railing() {
        const len = m.props.railing.module
        const h = m.railing.height
        const frame = PropLibrary.#merge([
            PropLibrary.#box(len, 0.05, 0.05, 0, h - 0.025),
            PropLibrary.#box(len, 0.04, 0.04, 0, 0.12),
            PropLibrary.#box(0.06, h, 0.06, -len / 2 + 0.03, h / 2)
        ])
        const panel = new THREE.PlaneGeometry(len, h - 0.2).translate(0, 0.12 + (h - 0.2) / 2, 0)
        return [PropLibrary.#part('marco', frame, this.city.railing), PropLibrary.#part('barrotes', panel, this.materials.railingPanel)]
    }

    #bollard() {
        const b = m.props.bollard
        const geometry = PropLibrary.#merge([
            PropLibrary.#cylinder(b.radius, b.radius * 1.15, b.height, 8, 0, b.height / 2),
            PropLibrary.#cylinder(b.radius * 1.2, b.radius * 1.2, 0.06, 8, 0, b.height)
        ])
        return [PropLibrary.#part('cuerpo', geometry, this.materials.bollard)]
    }

    #bin() {
        const b = m.props.bin
        const geometry = PropLibrary.#merge([
            PropLibrary.#cylinder(b.radius, b.radius * 0.88, b.height, 10, 0, b.height / 2),
            PropLibrary.#cylinder(b.radius * 1.08, b.radius * 1.08, 0.05, 10, 0, b.height + 0.02)
        ])
        return [PropLibrary.#part('cuerpo', geometry, this.materials.bin)]
    }

    /** Banco mirando a +Z: asiento y respaldo de madera sobre dos patas metálicas. */
    #bench() {
        const { length, depth, seat } = m.props.bench
        const wood = PropLibrary.#merge([
            PropLibrary.#box(length, 0.05, depth, 0, seat),
            PropLibrary.#box(length, 0.32, 0.04, 0, seat + 0.25, -depth / 2 + 0.02)
        ])
        const legs = PropLibrary.#merge([-1, 1].map((s) => PropLibrary.#box(0.06, seat, depth - 0.04, s * (length / 2 - 0.15), seat / 2)))
        return [PropLibrary.#part('madera', wood, this.materials.bench), PropLibrary.#part('patas', legs, this.materials.benchFrame)]
    }

    #planter() {
        const p = m.props.planter
        const box = PropLibrary.#box(p.length, p.height, p.width, 0, p.height / 2)
        const bush = new THREE.IcosahedronGeometry(0.5, 1).scale(p.length * 0.85, 0.5, p.width * 0.8).translate(0, p.height + 0.15, 0)
        return [PropLibrary.#part('macetero', box, this.materials.planter), PropLibrary.#part('arbusto', bush, this.materials.bush)]
    }

    #signalPole() {
        const s = m.props.signalPole
        return [PropLibrary.#part('poste', PropLibrary.#cylinder(s.radius, s.radius * 1.15, s.height, 8, 0, s.height / 2), this.materials.signal, true)]
    }

    /**
     * Lentes: círculos (o cuadrados) en la cara +Z con dos atributos por vértice:
     * aLens (qué lente es, para el shader) y color (rojo, ámbar, verde).
     */
    static #lenses(list, z) {
        const colors = [
            [1, 0.04, 0.02],
            [1, 0.42, 0],
            [0.1, 1, 0.45],
            [1, 0.08, 0.04],
            [0.25, 1, 0.65]
        ]
        const parts = list.map(({ lens, y, square }) => {
            const g = (square ? new THREE.PlaneGeometry(0.17, 0.17) : new THREE.CircleGeometry(0.085, 14)).translate(0, y, z).toNonIndexed()
            const n = g.attributes.position.count
            g.setAttribute('aLens', new THREE.Float32BufferAttribute(new Array(n).fill(lens), 1))
            g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => colors[lens]).flat(), 3))
            return g
        })
        return PropLibrary.#merge(parts)
    }

    #vehicleHead() {
        const h = m.props.vehicleHead
        const housing = PropLibrary.#merge([
            PropLibrary.#box(h.width, h.height, h.depth),
            // Viseras sobre cada lente
            ...[0.3, 0, -0.3].map((y) => PropLibrary.#box(h.width * 0.75, 0.025, 0.12, 0, y + 0.11, h.depth / 2 + 0.06))
        ])
        const lenses = PropLibrary.#lenses(
            [
                { lens: 0, y: 0.3 },
                { lens: 1, y: 0 },
                { lens: 2, y: -0.3 }
            ],
            h.depth / 2 + 0.004
        )
        return [PropLibrary.#part('caja', housing, this.materials.signal), PropLibrary.#part('lentes', lenses, this.materials.lens)]
    }

    #pedHead() {
        const h = m.props.pedHead
        const housing = PropLibrary.#box(h.width, h.height, h.depth)
        const lenses = PropLibrary.#lenses(
            [
                { lens: 3, y: 0.14, square: true },
                { lens: 4, y: -0.14, square: true }
            ],
            h.depth / 2 + 0.004
        )
        return [PropLibrary.#part('caja', housing, this.materials.signal), PropLibrary.#part('lentes', lenses, this.materials.lens)]
    }

    /** Baliza "keep left": caja clara con el disco azul iluminado en la cara +Z. */
    #keepLeft() {
        const k = m.props.keepLeft
        const body = PropLibrary.#box(k.width, k.height, k.width * 0.7, 0, k.height / 2)
        const sign = new THREE.PlaneGeometry(k.width * 0.8, k.width * 0.8).translate(0, k.height * 0.68, (k.width * 0.7) / 2 + 0.005)
        return [PropLibrary.#part('caja', body, this.materials.keepLeft), PropLibrary.#part('señal', sign, this.materials.keepLeftSign)]
    }

    // ── Vehículos (sprint D3) ────────────────────────────────────────
    // Largo a lo largo de z, frente hacia +Z. Pintura con color por instancia; faros con intensidad
    // por instancia. Para cambiarlos por un .glb: las mismas 4 partes (pintura, cristal, ruedas, luces).

    #car({ width: w, height: h, length: l }, taxi = false) {
        const body = PropLibrary.#merge([
            PropLibrary.#box(w, 0.72, l, 0, 0.66), // carrocería
            PropLibrary.#box(w * 0.84, 0.06, l * 0.42, 0, h - 0.03, -0.25) // techo
        ])
        const glass = PropLibrary.#taper(PropLibrary.#box(w * 0.82, 0.48, l * 0.52, 0, h - 0.3, -0.25), 0.72)
        const extra = taxi ? [PropLibrary.#paint(PropLibrary.#box(0.55, 0.16, 0.22, 0, h + 0.08, -0.2), [1, 0.95, 0.85])] : [] // cajetín TAXI
        return [
            PropLibrary.#part('pintura', body, this.materials.paint, true, 'color'),
            PropLibrary.#part('cristal', glass, this.materials.glass),
            PropLibrary.#part('ruedas', PropLibrary.#wheels(w, 0.32, [l / 2 - 0.85, -l / 2 + 0.85]), this.materials.tyre),
            PropLibrary.#part('luces', PropLibrary.#headlights(w, l, 0.72, extra), this.materials.lights, false, 'lights')
        ]
    }

    #van() {
        const { width: w, height: h, length: l } = m.van
        const body = PropLibrary.#merge([PropLibrary.#box(w, h - 0.3, l, 0, 0.3 + (h - 0.3) / 2)])
        const glass = PropLibrary.#merge([
            PropLibrary.#box(w - 0.1, 0.55, 0.06, 0, h - 0.5, l / 2 + 0.01), // parabrisas
            PropLibrary.#box(w + 0.02, 0.45, l * 0.55, 0, h - 0.5, -0.4) // ventanas laterales
        ])
        return [
            PropLibrary.#part('pintura', body, this.materials.paint, true, 'color'),
            PropLibrary.#part('cristal', glass, this.materials.glass),
            PropLibrary.#part('ruedas', PropLibrary.#wheels(w, 0.34, [l / 2 - 0.9, -l / 2 + 0.9]), this.materials.tyre),
            PropLibrary.#part('luces', PropLibrary.#headlights(w, l, 0.75), this.materials.lights, false, 'lights')
        ]
    }

    /** Autobús de dos pisos: dos bandas de ventanas y el letrero de destino encendido. */
    #bus() {
        const { width: w, height: h, length: l } = m.bus
        const body = PropLibrary.#box(w, h - 0.35, l, 0, 0.35 + (h - 0.35) / 2)
        const glass = PropLibrary.#merge([
            PropLibrary.#box(w + 0.02, 1.0, l - 1.6, 0, 1.75, -0.3),
            PropLibrary.#box(w + 0.02, 1.0, l - 0.6, 0, 3.5, 0),
            PropLibrary.#box(w - 0.3, 1.3, 0.04, 0, 1.6, l / 2 + 0.01) // parabrisas inferior
        ])
        const sign = PropLibrary.#paint(PropLibrary.#box(w - 0.5, 0.35, 0.04, 0, h - 0.3, l / 2 + 0.01), [1, 0.6, 0.1])
        return [
            PropLibrary.#part('pintura', body, this.materials.paint, true, 'color'),
            PropLibrary.#part('cristal', glass, this.materials.glass),
            PropLibrary.#part('ruedas', PropLibrary.#wheels(w, 0.5, [l / 2 - 2.3, -l / 2 + 3, -l / 2 + 1.9]), this.materials.tyre),
            PropLibrary.#part('luces', PropLibrary.#headlights(w, l, 0.8, [sign]), this.materials.lights, false, 'lights')
        ]
    }

    /** Tranvía de dos pisos: caja alta y estrecha, faldón que tapa las ruedas y el trole. */
    #tram() {
        const { width: w, height: h, length: l } = m.tramCar
        const body = PropLibrary.#merge([PropLibrary.#box(w, h - 0.5, l, 0, 0.5 + (h - 0.5) / 2), PropLibrary.#box(w * 0.9, 0.12, l - 0.4, 0, h + 0.02)])
        const glass = PropLibrary.#merge([PropLibrary.#box(w + 0.02, 0.9, l - 2, 0, 1.75), PropLibrary.#box(w + 0.02, 0.9, l - 1, 0, 3.4)])
        const trim = PropLibrary.#merge([
            PropLibrary.#box(w - 0.1, 0.5, l - 0.8, 0, 0.25), // faldón
            PropLibrary.#box(0.06, 0.06, 5, 0, h + 1.2, -1).rotateX(-0.45) // trole hacia la catenaria
        ])
        const sign = PropLibrary.#paint(PropLibrary.#box(w - 0.6, 0.3, 0.04, 0, h - 0.35, l / 2 + 0.01), [1, 0.85, 0.5])
        return [
            PropLibrary.#part('pintura', body, this.materials.paint, true, 'color'),
            PropLibrary.#part('cristal', glass, this.materials.glass),
            PropLibrary.#part('bajos', trim, this.materials.trim),
            PropLibrary.#part('luces', PropLibrary.#headlights(w, l, 1.0, [sign]), this.materials.lights, false, 'lights')
        ]
    }

    // ── Planta baja, fachada y azotea (sprint D4) ────────────────────
    // Los paneles miden 1 × 1 y se escalan por instancia (scale) al ancho y alto de cada local.

    /** Panel unitario apoyado en y = 0 que mira a +Z. */
    #unitPanel(name, material, tint = 'color') {
        return [PropLibrary.#part(name, new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), material, false, tint)]
    }

    #pier() {
        return [PropLibrary.#part('pilar', PropLibrary.#box(0.5, 1, 0.2, 0, 0.5), this.materials.pier)]
    }

    #shutter() {
        return [PropLibrary.#part('persiana', new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), this.materials.shutter, false, 'color')]
    }

    #signBand() {
        return [PropLibrary.#part('rótulo', PropLibrary.#box(1, 1, 0.2, 0, 0, -0.1), this.materials.signBand, false, 'color')]
    }

    /** Toldo: 1 m de ancho y 1 m de vuelo hacia +Z, inclinado hacia abajo. */
    #awning() {
        const top = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2 + 0.35).translate(0, -0.17, 0.47)
        const valance = new THREE.PlaneGeometry(1, 0.25).translate(0, -0.46, 0.94)
        return [PropLibrary.#part('lona', PropLibrary.#merge([top, valance]), this.materials.awning, true, 'color')]
    }

    #acUnit() {
        const a = m.props.acUnit
        const body = PropLibrary.#merge([
            PropLibrary.#box(a.width, a.height, a.depth),
            PropLibrary.#box(0.05, 0.05, a.depth + 0.15, -a.width / 2 + 0.1, -a.height / 2 - 0.03, -0.07), // soportes
            PropLibrary.#box(0.05, 0.05, a.depth + 0.15, a.width / 2 - 0.1, -a.height / 2 - 0.03, -0.07)
        ])
        const grille = new THREE.CircleGeometry(0.17, 12).translate(a.width * 0.15, 0, a.depth / 2 + 0.005)
        return [PropLibrary.#part('carcasa', body, this.materials.acUnit, false, 'color'), PropLibrary.#part('rejilla', grille, this.materials.trim)]
    }

    #waterTank() {
        const t = m.props.waterTank
        const tank = PropLibrary.#merge([
            PropLibrary.#cylinder(t.radius, t.radius, t.height, 16, 0, t.legs + t.height / 2),
            new THREE.ConeGeometry(t.radius * 1.05, 0.6, 16).translate(0, t.legs + t.height + 0.3, 0)
        ])
        const legs = PropLibrary.#merge(
            [0, 1, 2, 3].map((i) => {
                const a = (i / 4) * Math.PI * 2 + Math.PI / 4
                return PropLibrary.#box(0.15, t.legs, 0.15, Math.cos(a) * t.radius * 0.75, t.legs / 2, Math.sin(a) * t.radius * 0.75)
            })
        )
        return [PropLibrary.#part('depósito', tank, this.materials.pier, true), PropLibrary.#part('patas', legs, this.materials.roofMetal, true)]
    }

    /** Mástil (se escala en altura por instancia) con la luz roja de balizamiento en la punta. */
    #antenna() {
        const a = m.props.antenna
        const mast = PropLibrary.#merge([
            PropLibrary.#cylinder(a.radius, a.radius * 2, a.height, 5, 0, a.height / 2),
            PropLibrary.#box(1.2, 0.04, 0.04, 0, a.height * 0.7),
            PropLibrary.#box(0.8, 0.04, 0.04, 0, a.height * 0.85)
        ])
        const light = new THREE.SphereGeometry(0.14, 8, 6).translate(0, a.height + 0.1, 0)
        return [PropLibrary.#part('mástil', mast, this.materials.roofMetal), PropLibrary.#part('baliza', light, this.materials.warning)]
    }

    #dish() {
        const r = m.props.dish.radius
        const dish = new THREE.SphereGeometry(r, 14, 6, 0, Math.PI * 2, 0, Math.PI / 3.2).rotateX(-Math.PI / 2 + 0.6).translate(0, 1.2, 0)
        const stand = PropLibrary.#cylinder(0.05, 0.07, 1.2, 6, 0, 0.6)
        return [PropLibrary.#part('plato', dish, this.materials.acUnit), PropLibrary.#part('soporte', stand, this.materials.roofMetal)]
    }

    // ── Litoral y puerto ─────────────────────────────────────────────

    /** Barra de sección t entre dos puntos del plano YZ (x fijo): tirantes y diagonales de la grúa. */
    static #strut(x, [y0, z0], [y1, z1], t) {
        const [dy, dz] = [y1 - y0, z1 - z0]
        return new THREE.BoxGeometry(t, t, Math.hypot(dy, dz)).rotateX(-Math.atan2(dy, dz)).translate(x, (y0 + y1) / 2, (z0 + z1) / 2)
    }

    /** Palmera: tronco esbelto y ocho hojas arqueadas, cada una dos tramos de plano. */
    #palm() {
        const { height: h, crown: r } = m.palm
        const fronds = []
        for (let i = 0; i < 8; i++) {
            const leaf = new THREE.PlaneGeometry(0.75, r, 1, 3).rotateX(-Math.PI / 2).translate(0, 0, r / 2)
            const p = leaf.attributes.position
            for (let k = 0; k < p.count; k++) {
                const t = p.getZ(k) / r
                p.setY(k, 0.9 * t - 2.1 * t * t) // sube y cae
                p.setX(k, p.getX(k) * (1 - 0.75 * t))
            }
            leaf.computeVertexNormals()
            fronds.push(leaf.rotateY((i / 8) * Math.PI * 2 + (i % 2) * 0.2).translate(0, h, 0))
        }
        return [
            PropLibrary.#part('palmera', PropLibrary.#merge([
                PropLibrary.#tone(PropLibrary.#cylinder(0.13, 0.22, h, 6, 0, h / 2), '#6a5844'),
                ...fronds.map((g) => PropLibrary.#tone(g, '#35502f'))
            ]), this.materials.foliage)
        ]
    }

    /** Dodecaedro con normales de esfera: se sombrea redondo con solo 36 triángulos. */
    static #blob(radius) {
        const geometry = new THREE.DodecahedronGeometry(radius, 0)
        const normal = geometry.getAttribute('position').clone()
        geometry.setAttribute('normal', normal)
        geometry.normalizeNormals()
        return geometry
    }

    /** Árbol de copa ancha: tres dodecaedros de follaje sobre el tronco. */
    #tree() {
        const { height: h, crown: r } = m.tree
        const blobs = [[0, h * 0.72, 0, 1, '#31462a'], [r * 0.55, h * 0.6, r * 0.25, 0.72, '#2a3d25'], [-r * 0.5, h * 0.63, -r * 0.35, 0.68, '#384e2e']]
        return [
            PropLibrary.#part('árbol', PropLibrary.#merge([
                PropLibrary.#tone(PropLibrary.#cylinder(0.14, 0.26, h * 0.6, 5, 0, h * 0.3), '#4a3d30'),
                ...blobs.map(([x, y, z, s, hex]) => PropLibrary.#tone(PropLibrary.#blob(r * s).scale(1, 0.78, 1).translate(x, y, z), hex))
            ]), this.materials.matte)
        ]
    }

    /** Puesto del mercado: mostrador, postes, género expuesto y toldo a dos aguas (color por instancia). */
    #stall() {
        const { width: w, depth: d, height: h } = m.stall
        const frame = [PropLibrary.#tone(PropLibrary.#box(w - 0.4, 0.9, 0.9, 0, 0.45, d / 2 - 0.6), '#5a4636'), PropLibrary.#tone(PropLibrary.#box(w - 0.2, h - 0.3, 0.08, 0, (h - 0.3) / 2, -d / 2), '#6c6a64')]
        for (const x of [-w / 2 + 0.1, w / 2 - 0.1]) for (const z of [-d / 2, d / 2]) frame.push(PropLibrary.#tone(PropLibrary.#box(0.08, h, 0.08, x, h / 2, z), '#8b8d90'))
        ;['#c2452e', '#d79a2b', '#6d9440', '#c9bfa8'].forEach((hex, i) => frame.push(PropLibrary.#tone(PropLibrary.#box(0.95, 0.22, 0.7, -w / 2 + 0.95 + i * 1.05, 1, d / 2 - 0.6), hex)))
        const roof = [1, -1].map((s) => new THREE.PlaneGeometry(w + 0.6, d * 0.68).rotateX(-Math.PI / 2 + s * 0.38).translate(0, h + 0.28, s * d * 0.3))
        return [
            PropLibrary.#part('puesto', PropLibrary.#merge(frame), this.materials.matte),
            PropLibrary.#part('toldo', PropLibrary.#merge(roof), this.materials.awning, false, 'color')
        ]
    }

    #stool() {
        return [PropLibrary.#part('taburete', PropLibrary.#cylinder(0.17, 0.2, 0.45, 7, 0, 0.23), this.materials.paint, false, 'color')]
    }

    #lifebuoy() {
        const { radius, at } = m.lifebuoy
        const ring = new THREE.TorusGeometry(radius, 0.09, 6, 14).translate(0, at, 0.1)
        const post = PropLibrary.#merge([PropLibrary.#box(0.1, at + 0.6, 0.1, 0, (at + 0.6) / 2), PropLibrary.#box(0.95, 0.95, 0.04, 0, at, 0.03)])
        return [PropLibrary.#part('salvavidas', PropLibrary.#merge([PropLibrary.#tone(ring, '#e2542a'), PropLibrary.#tone(post, '#d6d4cc')]), this.materials.matte)]
    }

    /** Noray: donde se amarran los cabos de los barcos. */
    #mooring() {
        const body = PropLibrary.#merge([PropLibrary.#cylinder(0.22, 0.3, 0.6, 10, 0, 0.3), PropLibrary.#cylinder(0.4, 0.34, 0.2, 10, 0, 0.68)])
        return [PropLibrary.#part('cuerpo', body, this.materials.bollard)]
    }

    /** Contenedor de 40 pies a lo largo de X: 12 triángulos; la ondulación va en la textura. */
    #container() {
        const { length: l, height: h, width: w } = m.port.container
        return [PropLibrary.#part('chapa', PropLibrary.#box(l, h, w, 0, h / 2), this.materials.container, false, 'color')]
    }

    /**
     * Grúa pórtico de muelle (STS). Origen en las patas del lado del mar; pluma hacia +Z.
     * Pórtico de 4 patas + pluma de dos vigas + mástil en A con tirantes + sala de máquinas.
     */
    #crane() {
        const { gauge: g, width: w, portal: h, boom: [back, tip], apex } = m.port.crane
        const steel = []
        for (const x of [-w / 2, w / 2]) {
            for (const z of [0, -g]) steel.push(PropLibrary.#box(1.3, h, 1.3, x, h / 2, z), PropLibrary.#box(2.2, 1.2, 4, x, 0.6, z))
            steel.push(PropLibrary.#box(1, 1.2, g, x, h * 0.36, -g / 2), PropLibrary.#strut(x, [h * 0.38, -g], [h, 0], 0.7))
            steel.push(PropLibrary.#strut(x * 0.45, [h, 0], [apex, -3], 0.9), PropLibrary.#strut(x * 0.45, [h, -g], [apex, -3], 0.7))
        }
        for (const z of [0, -g]) steel.push(PropLibrary.#box(w, 1.4, 1.2, 0, h - 0.7, z), PropLibrary.#box(w, 1, 1, 0, h * 0.36, z))
        for (const x of [-2.6, 2.6]) {
            steel.push(PropLibrary.#box(0.8, 1.8, tip - back, x, h + 1.2, (tip + back) / 2))
            for (const z of [tip * 0.5, tip - 3, back + 2]) steel.push(PropLibrary.#strut(x, [apex, -3], [h + 2, z], 0.28))
        }
        for (let z = back + 2; z < tip; z += 7) steel.push(PropLibrary.#box(5.2, 0.5, 0.5, 0, h + 0.8, z))
        steel.push(PropLibrary.#box(w * 0.5, 1, 1, 0, apex, -3))

        steel.push(PropLibrary.#box(6.5, 4, 9, 0, h + 4.2, -g - 2)) // sala de máquinas
        steel.push(PropLibrary.#box(2.4, 2.4, 2.6, 0, h - 1.6, 9)) // cabina del operador, colgada de la pluma
        const floods = [-1, 1].flatMap((s) => [4, 18, 32, -g + 3].map((z) => PropLibrary.#paint(PropLibrary.#box(1, 0.25, 0.7, s * 2.6, h + 0.15, z), [3.2, 3.5, 4])))
        const beacons = [[apex + 0.9, -3], [h + 2.5, tip]].map(([y, z]) => PropLibrary.#paint(new THREE.OctahedronGeometry(0.45, 1).translate(0, y, z), [6, 0.2, 0.15]))
        return [
            PropLibrary.#part('acero', PropLibrary.#merge(steel), this.materials.containerPaint, false, 'color'),
            PropLibrary.#part('luces', PropLibrary.#merge([...floods, ...beacons]), this.materials.lights)
        ]
    }

    /** Torre de alumbrado del patio: corona de proyectores fríos a 28 m. */
    #mast() {
        const h = m.port.mast.height
        const lamps = [0, 1, 2, 3, 4, 5].map((i) => PropLibrary.#box(0.9, 0.5, 0.3, 0, h - 0.4, 1.3).rotateY((i / 6) * Math.PI * 2))
        return [
            PropLibrary.#part('poste', PropLibrary.#merge([PropLibrary.#cylinder(0.18, 0.4, h, 8, 0, h / 2), PropLibrary.#cylinder(1.2, 1.2, 0.2, 12, 0, h)]), this.materials.roofMetal),
            PropLibrary.#part('proyectores', PropLibrary.#merge(lamps.map((g) => PropLibrary.#paint(g, [3.2, 3.5, 4]))), this.materials.lights)
        ]
    }

    /** Portacontenedores: origen en la línea de flotación, proa hacia +X. La carga la pone el planner. */
    #ship() {
        const { length: l, beam: b, freeboard: f } = m.port.ship
        const outline = (inset) => new THREE.Shape([[-l / 2, -b / 2], [l / 2 - 32, -b / 2], [l / 2 - 10, -b / 4], [l / 2, 0], [l / 2 - 10, b / 4], [l / 2 - 32, b / 2], [-l / 2, b / 2]].map(([x, y]) => new THREE.Vector2(x * (1 - inset / l), y * (1 - inset / b))))
        const slab = (inset, y0, y1) => new THREE.ExtrudeGeometry(outline(inset), { depth: y1 - y0, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y0, 0)
        const x = -l / 2 + 16
        const decks = 6
        const bridge = [PropLibrary.#box(13, decks * 3, b - 5, x, f + (decks * 3) / 2), PropLibrary.#box(6, 2.6, b + 2, x + 3, f + decks * 3 + 1.3), PropLibrary.#cylinder(0.2, 0.3, 9, 6, x, f + decks * 3 + 7)]
        const windows = []
        for (let d = 1; d < decks; d++) windows.push(PropLibrary.#paint(PropLibrary.#box(13.1, 0.7, b - 8, x, f + d * 3 + 1.6), [0.9, 0.72, 0.45]), PropLibrary.#paint(PropLibrary.#box(9, 0.7, b - 4.9, x, f + d * 3 + 1.6), [0.9, 0.72, 0.45]))
        windows.push(PropLibrary.#paint(PropLibrary.#box(6.1, 1, b, x + 3, f + decks * 3 + 1.5), [0.5, 0.75, 0.9]))
        return [
            PropLibrary.#part('casco', slab(0, 0.8, f), this.materials.containerPaint, false, 'color'),
            PropLibrary.#part('puente', PropLibrary.#merge([
                PropLibrary.#tone(slab(0.3, -1, 0.8), '#e2542a'), // obra viva
                ...bridge.map((g) => PropLibrary.#tone(g, '#d6d4cc')),
                PropLibrary.#tone(PropLibrary.#box(3, 21, 5, x - 8, f + 10.5), '#2a2c2f') // chimenea
            ]), this.materials.matte),
            PropLibrary.#part('luces', PropLibrary.#merge(windows), this.materials.lights)
        ]
    }

    /** Barca de pesca (proa hacia +Z): casco afilado, caseta y mástil con botavara. */
    #boat() {
        const { length: l, beam: b } = m.boat
        const shape = new THREE.Shape([[-b * 0.4, -l / 2], [b * 0.4, -l / 2], [b / 2, l * 0.1], [b * 0.3, l * 0.36], [0, l / 2], [-b * 0.3, l * 0.36], [-b / 2, l * 0.1]].map(([x, y]) => new THREE.Vector2(x, y)))
        const hull = new THREE.ExtrudeGeometry(shape, { depth: 1.9, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, 1.4, 0)
        const cabin = PropLibrary.#merge([PropLibrary.#box(b * 0.62, 1.8, l * 0.3, 0, 2.3, -l * 0.16), PropLibrary.#box(b * 0.75, 0.12, l * 0.38, 0, 3.25, -l * 0.15)])
        const mast = PropLibrary.#merge([PropLibrary.#cylinder(0.06, 0.09, 4, 6, 0, 3.3), PropLibrary.#strut(0, [2.4, 0.2], [3.6, l * 0.36], 0.09)])
        const windows = PropLibrary.#paint(PropLibrary.#box(b * 0.63, 0.5, l * 0.24, 0, 2.6, -l * 0.16), [0.9, 0.65, 0.35])
        return [
            PropLibrary.#part('casco', hull, this.materials.containerPaint, false, 'color'),
            PropLibrary.#part('caseta', PropLibrary.#merge([PropLibrary.#tone(cabin, '#d6d4cc'), PropLibrary.#tone(mast, '#6d6f72')]), this.materials.matte),
            PropLibrary.#part('ventanas', windows, this.materials.lights)
        ]
    }

    /** Noria del paseo: la rueda está en el plano XY, así que se ve de frente desde el mar. */
    #wheel() {
        const { radius: r, hub: h, cabins } = m.wheel
        const steel = []
        const lights = []
        const cabs = []
        for (const z of [-1.4, 1.4]) {
            steel.push(new THREE.TorusGeometry(r, 0.28, 6, 72).translate(0, h, z), new THREE.TorusGeometry(r * 0.9, 0.16, 5, 72).translate(0, h, z))
            // Tubos de luz: la corona exterior y un radio de cada tres
            lights.push(PropLibrary.#paint(new THREE.TorusGeometry(r + 0.35, 0.12, 5, 96).translate(0, h, z), [0.5, 1.6, 4.5]))
        }
        for (let i = 0; i < cabins; i++) {
            const a = (i / cabins) * Math.PI * 2
            const [c, s] = [Math.cos(a), Math.sin(a)]
            steel.push(new THREE.BoxGeometry(r, 0.14, 0.14).translate(r / 2, 0, i % 2 ? 1.1 : -1.1).rotateZ(a).translate(0, h, 0))
            if (i % 3 === 0) for (const z of [-1.5, 1.5]) lights.push(PropLibrary.#paint(new THREE.BoxGeometry(r * 0.85, 0.12, 0.1).translate(r / 2, 0, z).rotateZ(a).translate(0, h, 0), [3.6, 0.5, 1.8]))
            // Las cabinas cuelgan: no giran con el radio
            cabs.push(PropLibrary.#box(2, 2.2, 2, c * (r + 0.4), h + s * (r + 0.4) - 1.4, 0))
        }
        for (const z of [-1, 1]) for (const x of [-1, 1]) {
            const [from, to] = [new THREE.Vector3(x * 13, 0, z * 5), new THREE.Vector3(0, h, z * 2.6)]
            const axis = to.clone().sub(from)
            const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.clone().normalize())
            const mid = from.add(to).multiplyScalar(0.5)
            steel.push(new THREE.CylinderGeometry(0.5, 0.7, axis.length(), 8).applyQuaternion(turn).translate(...mid))
        }
        steel.push(new THREE.CylinderGeometry(1.5, 1.5, 6.4, 16).rotateX(Math.PI / 2).translate(0, h, 0), PropLibrary.#box(30, 0.8, 13, 0, 0.4))
        return [
            PropLibrary.#part('estructura', PropLibrary.#merge([...steel.map((g) => PropLibrary.#tone(g, '#d6d4cc')), ...cabs.map((g) => PropLibrary.#tone(g, '#1a222b'))]), this.materials.matte),
            PropLibrary.#part('luces', PropLibrary.#merge(lights), this.materials.lights)
        ]
    }

    /** Tetrápodo de hormigón: cuatro patas troncocónicas hacia los vértices de un tetraedro. */
    #tetrapod() {
        const s = m.tetrapod
        const up = new THREE.Vector3(0, 1, 0)
        const legs = [[1, 1, 1], [-1, -1, 1], [-1, 1, -1], [1, -1, -1]].map((v) => {
            const turn = new THREE.Quaternion().setFromUnitVectors(up, new THREE.Vector3(...v).normalize())
            return PropLibrary.#cylinder(s * 0.24, s * 0.4, s * 1.1, 6, 0, s * 0.55).applyQuaternion(turn)
        })
        return [PropLibrary.#part('hormigón', PropLibrary.#merge(legs), this.materials.concrete)]
    }

    // ── Look y animación ──────────────────────────────────────────────

    /** Con la calle mojada, las superficies brillan más: baja la rugosidad. */
    setLook(look) {
        const wet = look.wetness ?? 0
        for (const mat of Object.values(this.materials)) {
            if (mat.userData.dryRoughness !== undefined) mat.roughness = mat.userData.dryRoughness * (1 - 0.45 * wet)
        }
        this.materials.railingPanel.color.copy(this.city.railing.color)
    }

    get reflectiveMaterials() {
        return Object.values(this.materials).filter((mat) => mat.isMeshStandardMaterial)
    }

    update(elapsed) {
        this.materials.lens.uniforms.uTime.value = elapsed
    }

    dispose() {
        for (const parts of Object.values(this.types)) parts.forEach((p) => p.geometry.dispose())
        for (const mat of Object.values(this.materials)) {
            mat.map?.dispose()
            mat.dispose()
        }
    }
}
