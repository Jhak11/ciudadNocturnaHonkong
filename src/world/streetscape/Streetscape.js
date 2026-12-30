import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import StreetscapePlanner from './placement/StreetscapePlanner.js'
import WaterfrontPlanner from './placement/WaterfrontPlanner.js'
import SideStreetPlanner from './placement/SideStreetPlanner.js'
import ShopStreetPlanner from './placement/ShopStreetPlanner.js'
import BuildingVolumes from './placement/BuildingVolumes.js'
import FacadePlanner from './placement/FacadePlanner.js'
import RoofPlanner from './placement/RoofPlanner.js'
import streetscapeData from '../../config/streetscape.js'
import m from '../../config/measurements.js'
import { levels } from '../../config/quality.js'

/**
 * Streetscape — mobiliario urbano y señalización de la escena principal (Fase 11, sprints D0–D2).
 * Sustituye a StreetProps (Fase 4): las farolas son ahora un tipo más.
 *
 *   StreetscapePlanner (datos puros)  →  placements, markings, lamps
 *   PropLibrary (geometría/material)   →  un InstancedMesh por PARTE de cada tipo
 *   marcas viales                      →  rectángulos fusionados en un mesh por material
 *
 * El litoral (WaterfrontPlanner), las calles secundarias (SideStreetPlanner) y sus tiendas
 * (ShopStreetPlanner), las fachadas (FacadePlanner) y las azoteas (RoofPlanner) añaden sus elementos a
 * las mismas listas.
 *
 * Mismo esquema que los edificios: decidir dónde (datos) y dibujar (Three.js) están separados.
 * Visibilidad por look: farolas → look.streetLights · barandillas → siempre (dan la escala también
 * en el greybox) · grúas, contenedores y buques → siempre (son volúmenes) · resto → look.streetscape (vehículos y plantas bajas incluidos).
 *
 * Por instancia (sprints D3–D4): `scale` (paneles de 1 × 1 estirados a cada local), `color`
 * (pintura, toldos) × `glow` (escaparates) y `lights` (faros encendidos o apagados).
 *
 * Overlays de depuración: ?sections=1 (secciones y franjas) · ?ids=1 (IDs de los edificios).
 */
/** Elementos del litoral que emiten luz y deben verse reflejados en el mar. */
const GLOW = new Set(['lantern', 'shopfront', 'mast', 'lampDouble', 'signBand'])

/** Capa de cada tipo; los que no aparecen van a `props`. */
const LAYER_OF = { lamp: 'lamps', lightPool: 'lamps', railing: 'railings', crane: 'volumes', container: 'volumes', ship: 'volumes', boat: 'volumes', wheel: 'volumes', tetrapod: 'volumes' }

/**
 * Detalles pequeños: a más de N metros miden uno o dos píxeles y no se dibujan. Además se parten en
 * sectores (el litoral a lo largo de x; la avenida, de z) para que el corte y el frustum culling actúen
 * por trozos: con una sola malla por tipo, ver un banco obligaría a dibujar los de toda la avenida.
 */
const DRAW_DISTANCE = {
    tree: 900, roofRail: 260, roofDish: 300, roofMast: 380, roofGarden: 380,
    bench: 320, bin: 280, planter: 350, lifebuoy: 280, mooring: 280, fender: 380, bollard: 260, railing: 520, pier: 700,
    signalPole: 350, vehicleHead: 420, pedHead: 300, keepLeft: 300, acUnit: 380, dish: 380, antenna: 600, shutter: 450, awning: 450,
    car: 450, taxi: 450, van: 450, bus: 650, tram: 650, waterTank: 600, stall: 450, stool: 220
}
const SECTOR = 300 // m, litoral
// Calles secundarias: farolas por cuadros de la planta; más allá de `lamp` metros queda su mancha de luz
const STREETS = { size: 350, lamp: 600 }
// Detalle de los edificios de toda la ciudad, por cuadros de la planta. Hasta dónde se dibuja lo decide la
// calidad gráfica (setQuality): `limit` es la clave de config/quality.js
const BUILDINGS = {
    Tiendas: { size: 200, limit: 'shops' },
    Fachadas: { size: 120, limit: 'facades', layer: 'details' },
    Azoteas: { size: 260, limit: 'roofs', layer: 'details', fromAbove: true }
}
/** Parte de su distancia a la que se dibujan las azoteas vistas desde la calle (allí casi todas quedan tapadas) y altura desde la que se dibujan enteras. */
const ROOFS_FROM_STREET = { share: 0.25, height: 50 }
// La escena principal (z −237…230) cabe entera en un sector: partirla por la mitad solo sumaría draw calls
const AVENUE_SECTOR = { size: 500, start: -250 }

export default class Streetscape {
    /**
     * @param {object} layout         resultado de CityPlanner
     * @param {object} plan           parámetros de la ciudad (entidades, avenida)
     * @param {PropLibrary} library   geometría y materiales (compartidos entre reconstrucciones)
     * @param {object} cityMaterials  roadLine, crosswalk
     */
    constructor(layout, plan, library, cityMaterials) {
        this.library = library
        this.group = new THREE.Group()
        this.group.name = 'Mobiliario urbano'
        this.layers = { lamps: new THREE.Group(), railings: new THREE.Group(), props: new THREE.Group(), volumes: new THREE.Group(), glow: new THREE.Group(), details: new THREE.Group() }
        this.layers.lamps.name = 'Farolas'
        this.layers.railings.name = 'Barandillas'
        this.layers.props.name = 'Mobiliario y señales'
        this.layers.volumes.name = 'Volúmenes del puerto'
        this.layers.glow.name = 'Luces del litoral' // capa propia: el mar las refleja; el resto de detalles, no
        this.layers.details.name = 'Fachadas y azoteas'
        this.group.add(...Object.values(this.layers))

        this.result = new StreetscapePlanner(layout, plan, streetscapeData, m).generate()
        this.sections = this.result.sections
        const waterfront = new WaterfrontPlanner(layout, streetscapeData.waterfront, m, plan.seed + 3).generate()
        const streets = new SideStreetPlanner(layout, streetscapeData.sideStreets, m, plan.seed + 4).generate()
        for (const key of ['placements', 'lamps', 'signs', 'markings']) this.result[key].push(...waterfront[key], ...(streets[key] ?? []))

        this.result.placements.push(...new ShopStreetPlanner(layout.buildings, streetscapeData.dressing, m).generate().placements)
        const volumes = new BuildingVolumes(layout.buildings, plan.signs)
        for (const planner of [new FacadePlanner(layout, volumes, streetscapeData.facades, m), new RoofPlanner(layout, volumes, streetscapeData.roofs, m)]) this.result.placements.push(...planner.generate().placements)

        /** Posiciones de las cabezas de farola (para las luces reales de Lighting). */
        this.lamps = this.result.lamps.map((p) => new THREE.Vector3(...p))

        this.#buildInstances()
        this.markings = this.#buildMarkings(cityMaterials)
        this.group.add(this.markings)
    }

    // ── Instancias ────────────────────────────────────────────────────

    #buildInstances() {
        // Un InstancedMesh se dibuja entero o nada (Three.js solo comprueba su esfera envolvente). Si el
        // litoral compartiera mesh con la avenida, se dibujaría también al mirar hacia la ciudad
        const isCoast = (p) => p.label === 'Litoral'
        const isStreetLamp = (p) => p.label === 'Calles' && p.type === 'lamp'
        const keyOf = (p) => {
            const building = BUILDINGS[p.label]
            if (building) return p.type === 'beacon' ? 'beacon|ciudad' : `${p.type}|${p.label.toLowerCase()} ${Math.floor(p.x / building.size)},${Math.floor(p.z / building.size)}`
            if (isStreetLamp(p)) return `lamp|calles ${Math.floor(p.x / STREETS.size)},${Math.floor(p.z / STREETS.size)}`
            const zone = isCoast(p) ? 'litoral' : 'ciudad'
            if (!DRAW_DISTANCE[p.type]) return `${p.type}|${zone}`
            const sector = isCoast(p) ? p.x / SECTOR : (p.z - AVENUE_SECTOR.start) / AVENUE_SECTOR.size
            return `${p.type}|${zone} ${Math.floor(sector)}`
        }
        const groups = Map.groupBy(this.result.placements, keyOf)
        const matrix = new THREE.Matrix4()
        const position = new THREE.Vector3()
        const rotation = new THREE.Quaternion()
        const scale = new THREE.Vector3()
        const up = new THREE.Vector3(0, 1, 0)
        const color = new THREE.Color()
        this.meshes = []
        this.distant = [] // meshes con distancia máxima de dibujo
        this.scalable = [] // ídem, con la que diga la calidad
        for (const [key, list] of groups) {
            const { type } = list[0]
            const parts = this.library.types[type]
            if (!parts) continue
            const building = BUILDINGS[list[0].label]
            const layer = this.layers[building?.layer ?? (isCoast(list[0]) && GLOW.has(type) ? 'glow' : LAYER_OF[type]) ?? 'props']
            // Semáforos: grupo y desfase por instancia para el shader de las lentes
            const signal = list[0].data?.group !== undefined
            for (const part of parts) {
                const mesh = new THREE.InstancedMesh(part.geometry, part.material, list.length)
                mesh.name = `${key} · ${part.name}`
                mesh.userData.group = key // sus partes se descartan juntas (helpers/CullingProbe)
                mesh.castShadow = part.castShadow && !isStreetLamp(list[0]) && building !== BUILDINGS.Tiendas // postes y pilares finos en calles laterales: no se nota
                mesh.receiveShadow = true
                list.forEach((p, i) => {
                    position.set(p.x, p.y, p.z)
                    rotation.setFromAxisAngle(up, p.rotY)
                    scale.set(...(p.scale ?? [1, 1, 1]))
                    mesh.setMatrixAt(i, matrix.compose(position, rotation, scale))
                    // Color por instancia: pintura/toldo/escaparate (× brillo) o intensidad de los faros
                    if (part.tint === 'color') mesh.setColorAt(i, color.set(p.color ?? '#ffffff').multiplyScalar(p.glow ?? 1))
                    if (part.tint === 'lights') mesh.setColorAt(i, color.setScalar(p.lights ? 5 : 0.25))
                })
                if (signal && part.material === this.library.materials.lens) {
                    // InstancedBufferAttribute: un valor por instancia (no por vértice)
                    mesh.geometry = part.geometry.clone()
                    mesh.geometry.setAttribute('aGroup', new THREE.InstancedBufferAttribute(new Float32Array(list.map((p) => p.data.group)), 1))
                    mesh.geometry.setAttribute('aPhase', new THREE.InstancedBufferAttribute(new Float32Array(list.map((p) => p.data.phase)), 1))
                    mesh.userData.ownGeometry = true
                }
                mesh.matrixAutoUpdate = false
                mesh.computeBoundingSphere()
                layer.add(mesh)
                this.meshes.push(mesh)
                const limit = isStreetLamp(list[0]) ? STREETS.lamp : DRAW_DISTANCE[type]
                if (type === 'beacon') continue // luces de balizamiento: se ven desde cualquier distancia
                if (building) this.scalable.push({ mesh, fromAbove: building.fromAbove, key: building.limit, cap: limit ?? Infinity, limit: levels.alta[building.limit] })
                else if (limit) this.distant.push({ mesh, limit })
            }
        }
    }

    // ── Marcas viales: pasos de cebra, líneas de detención, caja amarilla ──

    #buildMarkings(materials) {
        const group = new THREE.Group()
        group.name = 'Marcas viales'
        const byMaterial = Map.groupBy(this.result.markings, (k) => k.material)
        for (const [key, list] of byMaterial) {
            const pieces = list.map(({ x, z, w, d, rotY }) =>
                new THREE.PlaneGeometry(w, d)
                    .rotateX(-Math.PI / 2)
                    .rotateY(rotY)
                    .translate(x, 0.031, z)
            )
            const geometry = mergeGeometries(pieces)
            pieces.forEach((g) => g.dispose())
            const mesh = new THREE.Mesh(geometry, materials[key])
            mesh.name = `Marcas · ${key}`
            mesh.receiveShadow = true
            mesh.matrixAutoUpdate = false
            group.add(mesh)
        }
        return group
    }

    /** Oculta los sectores lejanos de detalles pequeños (distancia a su esfera envolvente). */
    update(camera) {
        const { share, height } = ROOFS_FROM_STREET
        const roofs = Math.min(1, share + ((1 - share) * camera.position.y) / height)
        for (const list of [this.distant, this.scalable]) for (const { mesh, limit, fromAbove } of list) mesh.visible = mesh.boundingSphere.distanceToPoint(camera.position) < limit * (fromAbove ? roofs : 1)
    }

    /** @param {{ shops: number, facades: number, roofs: number }} quality  config/quality.js */
    setQuality(quality) {
        for (const item of this.scalable) item.limit = Math.min(quality[item.key], item.cap)
    }

    /** Piezas que cuelgan de las formas talladas (City.showForms). */
    setDetails(on) {
        this.details = on
        this.#showDetails()
    }

    #showDetails() {
        this.layers.details.visible = Boolean(this.details && this.look?.streetscape)
    }

    // ── Look ──────────────────────────────────────────────────────────

    setLook(look) {
        this.look = look
        this.#showDetails()
        this.layers.lamps.visible = Boolean(look.streetLights)
        this.layers.props.visible = this.layers.glow.visible = Boolean(look.streetscape)
        this.library.setLook(look)
    }

    // ── Overlays de depuración ────────────────────────────────────────

    /** Etiqueta de texto que siempre mira a la cámara y mide lo mismo en pantalla a cualquier distancia. */
    static label(text, color = '#ffffff', size = 0.05) {
        const canvas = document.createElement('canvas')
        const ctx = canvas.getContext('2d')
        ctx.font = 'bold 40px sans-serif'
        canvas.width = Math.ceil(ctx.measureText(text).width) + 24
        canvas.height = 56
        ctx.font = 'bold 40px sans-serif'
        ctx.fillStyle = 'rgba(0, 0, 0, 0.65)'
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        ctx.fillStyle = color
        ctx.textBaseline = 'middle'
        ctx.fillText(text, 12, canvas.height / 2)
        const texture = new THREE.CanvasTexture(canvas)
        texture.colorSpace = THREE.SRGBColorSpace
        const material = new THREE.SpriteMaterial({ map: texture, depthTest: false, sizeAttenuation: false, toneMapped: false })
        const sprite = new THREE.Sprite(material)
        sprite.scale.set((size * canvas.width) / canvas.height, size, 1)
        sprite.renderOrder = 999
        return sprite
    }

    static disposeOverlay(group) {
        group?.traverse((o) => {
            o.geometry?.dispose()
            o.material?.map?.dispose()
            o.material?.dispose()
        })
        group?.removeFromParent()
    }

    /** ?sections=1 — contorno de cada sección, límites de franja y etiquetas S…/X…/franja. */
    buildSectionsOverlay() {
        const group = new THREE.Group()
        group.name = 'Overlay · secciones'
        const s = this.sections
        const strips = Object.values(s.strips)
        const x0 = Math.min(...strips.map((f) => f.x0))
        const x1 = Math.max(...strips.map((f) => f.x1))
        const points = []
        const y = 0.35
        const segment = (ax, az, bx, bz) => points.push(ax, y, az, bx, y, bz)
        for (const sec of s.sections) {
            segment(x0, sec.z0, x1, sec.z0)
            segment(x0, sec.z1, x1, sec.z1)
            const label = Streetscape.label(`${sec.id} · ${sec.name}`, '#ffd34d')
            label.position.set(x0 - 2, 6, (sec.z0 + sec.z1) / 2)
            group.add(label)
            for (const f of strips) {
                const tag = Streetscape.label(f.id, '#8fd3ff', 0.03)
                tag.position.set((f.x0 + f.x1) / 2, 1.5, (sec.z0 + sec.z1) / 2)
                group.add(tag)
            }
        }
        const [z0, z1] = s.scene.z
        for (const f of strips) segment(f.x0, z0, f.x0, z1)
        segment(x1, z0, x1, z1)
        for (const c of s.crossings) {
            const label = Streetscape.label(c.id, '#ff8a7a', 0.035)
            label.position.set(x0 - 2, 3, (c.z0 + c.z1) / 2)
            group.add(label)
        }
        const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
        group.add(new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: '#ffd34d', depthTest: false, toneMapped: false })))
        return group
    }

    /** ?ids=1 — el ID de cada edificio sobre su azotea. */
    static buildIdsOverlay(buildings) {
        const group = new THREE.Group()
        group.name = 'Overlay · IDs'
        for (const b of buildings) {
            if (!b.id) continue
            const top = Math.max(...b.masses.map((mass) => mass.y + mass.height))
            const [x0, z0, x1, z1] = b.masses[0].rect
            const label = Streetscape.label(b.id, b.id.startsWith('H') ? '#ffd34d' : '#9fe8a8', 0.04)
            label.position.set((x0 + x1) / 2, top + 4, (z0 + z1) / 2)
            group.add(label)
        }
        return group
    }

    dispose() {
        for (const mesh of this.meshes) {
            if (mesh.userData.ownGeometry) mesh.geometry.dispose()
            mesh.dispose()
        }
        this.markings.children.forEach((mesh) => mesh.geometry.dispose())
        this.group.removeFromParent()
    }
}
