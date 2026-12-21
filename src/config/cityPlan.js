import m from './measurements.js'

/**
 * Plan de la ciudad: QUÉ hay y DÓNDE, organizado en las 3 zonas de profundidad.
 * Ver docs/METODOLOGIA_GREYBOX.md (pasos 4 a 6).
 *
 * Rectángulos: [x0, z0, x1, z1] en metros, con x0 < x1 y z0 < z1.
 *
 * Planta (vista desde arriba; la cámara hero está en (3.6, 31, 162) mirando hacia -Z y a la izquierda):
 *
 *     x: -95 ……………… -10   avenida   10 ……………… 95
 *   z  ┌─────────────────┐ │         │ ┌─────────────────┐
 *  137 │  (procedural)   │ │  CÁMARA │ │                 │
 *      └─────────────────┘ │    ▲    │ └─────────────────┘
 *  128 ══ calle ═══ KAIJU ═══════════════════════════════
 *      ┌──[torre oscura]─┐ │         │ ┌─────────────────┐
 *   59 └─────────────────┘ │         │ └─────────────────┘
 *   50 ════════════════════════════════════════════════════
 *      ┌[podio+torre]plaza┐│         │ ┌─────────────────┐
 *    8 └─────────────────┘ │         │ └─────────────────┘
 *    0 ════ ROBOT ════ calle transversal hero (16 m) ══════
 *   -8 ┌──[bloque]───────┐ │         │ ┌─────────────────┐
 *      …   la avenida continúa hasta z ≈ -1100   …
 */
const cityPlan = {
    seed: 7,

    // ── Trama urbana ──────────────────────────────────────────────────
    grid: {
        avenueRoad: m.avenue.road, // calzada de la avenida (x de -10 a 10)
        streetRoad: m.street.road,
        // Ancho de cada columna de manzanas, desde la avenida hacia afuera (igual a ambos lados)
        columns: [85, 64, 64, 60, 60],
        // Calle transversal hero (donde está el robot): calzada de z = -8 a z = 8
        heroStreet: { z0: -8, z1: 8 },
        // Manzanas hacia la cámara (+Z), definidas a mano para encuadrar la toma
        nearRows: [
            [8, 50],
            [59, 128],
            [137, 230]
        ],
        // Manzanas hacia el fondo (-Z): regulares hasta farZ
        farRows: { depth: 70, farZ: -1100 }
    },

    // ── Zona HERO: colocada a mano con el overlay ────────────────────
    // Cada masa se apila sobre la anterior (y = techo de la masa previa).
    hero: {
        buildings: [
            {
                name: 'Edificio de esquina',
                masses: [
                    // Fachada frontal en z = 30: así su base cae en y ≈ 770 de la imagen (profundidad ≈ 153 m)
                    { role: 'podium', rect: [-88, 10.5, -50, 30], height: 6 * m.floor.commercial }, // 27 m
                    { role: 'tower', rect: [-88, 12, -64, 28], height: 22 * m.floor.residential }, // techo a 93 m → y ≈ 140
                    { role: 'crown', rect: [-82, 15, -70, 25], height: 2 * m.crown.floorHeight }
                ]
            },
            {
                name: 'Torre oscura (izquierda)',
                masses: [
                    { role: 'podium', rect: [-92, 70, -52, 125], height: 4 * m.floor.commercial },
                    { role: 'tower', rect: [-90, 86, -60, 122], height: 38 * m.floor.residential },
                    { role: 'crown', rect: [-82, 96, -68, 112], height: 2 * m.crown.floorHeight }
                ]
            },
            {
                name: 'Bloque iluminado (detrás del robot)',
                masses: [
                    { role: 'podium', rect: [-92, -60, -55, -12], height: 4 * m.floor.commercial },
                    { role: 'tower', rect: [-88, -56, -64, -28], height: 19 * m.floor.residential },
                    { role: 'crown', rect: [-82, -50, -72, -38], height: m.crown.floorHeight }
                ]
            }
        ],
        // Zonas sin construcción procedural: plaza frente al robot y manzanas encuadradas a mano
        reserved: [
            [-95, 8, -10, 50], // manzana del edificio de esquina + plaza delante (calle mojada de la imagen)
            [-95, 59, -10, 128] // manzana de la torre oscura (deja ver a la criatura)
        ]
    },

    // ── Zona MEDIA: procedural ───────────────────────────────────────
    midground: {
        // Alturas [min, max] por anillo de manzanas (0 = frente a la avenida)
        heightBands: [
            [50, 125], // fachada de la avenida: en la imagen no pasan de y ≈ 250
            [45, 120],
            [30, 100],
            [25, 80],
            [20, 65]
        ],
        towerChance: 0.12, // torre destacada
        towerMultiplier: 1.4,
        emptyChance: 0.03 // solar vacío
    },

    // ── Zona HORIZONTE: siluetas altas en el cono de visión de la cámara hero ──
    skyline: {
        count: 45,
        distance: [1150, 1900], // metros desde la cámara hero
        height: [150, 320],
        footprint: [26, 46],
        angleMargin: 8 // grados extra a cada lado del FOV horizontal
    },

    // ── Proxies de los modelos de Blender (paso 6) ───────────────────
    // rotationY en grados; el frente del proxy mira hacia +Z local.
    entities: {
        jaeger: {
            label: 'Jaeger (proxy)',
            shape: 'humanoid',
            height: m.jaeger,
            position: [-32, 0, 0],
            rotationY: -3, // mirando a la criatura
            clearance: 16
        },
        kaiju: {
            label: 'Kaiju (proxy)',
            shape: 'beast',
            height: m.kaiju,
            // Cabeza a ~54 m de la cámara, con el ojo en (600, 355) de la imagen (tools/project.mjs)
            position: [-34, 0, 155],
            rotationY: 179, // mirando al robot
            clearance: 22
        }
    },

    // Camera-first: solo se construye lo que ve la cámara hero (con margen)
    cameraCulling: { enabled: true, fovScale: 1.2 }
}

export default cityPlan
