import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import m from '../../config/measurements.js'
import SignalMaterial from '../../materials/SignalMaterial.js'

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
            railing: this.#railing(),
            bollard: this.#bollard(),
            bin: this.#bin(),
            bench: this.#bench(),
            planter: this.#planter(),
            signalPole: this.#signalPole(),
            vehicleHead: this.#vehicleHead(),
            pedHead: this.#pedHead(),
            keepLeft: this.#keepLeft()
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
            keepLeftSign: new THREE.MeshBasicMaterial({ map: PropLibrary.#keepLeftTexture(), color: new THREE.Color(1.6, 1.6, 1.6) })
        }
        // Rugosidad en seco: con la lluvia baja (setLook)
        for (const mat of Object.values(this.materials)) if (mat.isMeshStandardMaterial) mat.userData.dryRoughness = mat.roughness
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
        const merged = mergeGeometries(list.map((g) => g.toNonIndexed()))
        list.forEach((g) => g.dispose())
        return merged
    }

    static #part(name, geometry, material, castShadow = false) {
        return { name, geometry, material, castShadow }
    }

    // ── Tipos ─────────────────────────────────────────────────────────

    /** Farola de la Fase 4: poste + brazo (proyecta sombra) y cabeza emisiva. */
    #lamp() {
        const L = m.props.lamp
        const body = PropLibrary.#merge([
            PropLibrary.#cylinder(0.1, 0.14, L.height, 6, 0, L.height / 2),
            PropLibrary.#box(L.arm, 0.12, 0.12, L.arm / 2, L.height - 0.1)
        ])
        const head = PropLibrary.#box(0.9, 0.18, 0.4, L.arm - 0.3, L.height - 0.25)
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
