import m from './measurements.js'

/**
 * Plan de la ciudad: QUÉ hay y DÓNDE, organizado en las 3 zonas de profundidad.
 * Ver docs/METODOLOGIA_GREYBOX.md (pasos 4 a 6).
 *
 * Rectángulos: [x0, z0, x1, z1] en metros, con x0 < x1 y z0 < z1.
 * Coordenadas medidas por proyección inversa sobre public/reference/greybox.jpg
 * (tools/camera-match.mjs) con la cámara hero en (17.2, 22, 85).
 *
 * Planta (vista desde arriba; la cámara mira hacia -Z y ~31° a la izquierda):
 *
 *        x: -105 ……… -20   AVENIDA (8 carriles)   20 ……… 105
 *   z   ┌─────────────┐  │T│ ║ │ ║ │ ▓ │ ║   ┌─────────────┐
 *   140 │             │  │R│ ║ │ ║ │ ▓ │ ║   │             │
 *    69 └─────────────┘  │A│   KAIJU   CÁM  └─────────────┘
 *    60 ┌[torres + bajo]┐  │M│ ║ │ ║ │ ▓ │ ║   ┌─────────────┐
 *     9 └─────────────┘  │ │ ║ │ ║ │ ▓ │ ║   └─────────────┘
 *     0 ═══ calle transversal hero ══════════════════════════
 *    -9 ┌[torre][podio]┐  │ │ ║ │ ║ │ ▓ │ ║   ┌─────────────┐
 *   -79 └─────────────┘  │ │ ║ ROBOT ║ ▓ │ ║   └─────────────┘
 *        …   avenida abierta hasta z ≈ -1100 (de ahí viene el robot)   …
 *
 *   T = tranvía · ║ = mediana · ▓ = isla con parada (la última plataforma incluye la bahía de autobús)
 */
const cityPlan = {
    seed: 7,

    // ── Trama urbana ──────────────────────────────────────────────────
    grid: {
        // Sección transversal de la avenida, de izquierda (-X) a derecha (+X).
        // 4 plataformas de 2 carriles separadas por 3 medianas = 8 carriles.
        avenue: {
            bands: [
                { type: 'lanes', name: 'Plataforma 1 (tranvía)', width: 9.5, lanes: 2, tram: true },
                { type: 'median', name: 'Mediana con valla', width: 1.5, railing: true },
                { type: 'lanes', name: 'Plataforma 2', width: 2 * m.lane, lanes: 2 },
                { type: 'median', name: 'Mediana', width: 1.5 },
                { type: 'lanes', name: 'Plataforma 3', width: 2 * m.lane, lanes: 2 },
                { type: 'median', name: 'Isla de la parada', width: 4, tramStop: { z0: -62, z1: -44 } },
                // Incluye la bahía de autobús: en la referencia es una sola calzada hasta el bordillo,
                // con la línea discontinua en su centro (2 carriles de 5.05 m)
                { type: 'lanes', name: 'Plataforma 4 (con bahía)', width: 2 * m.lane + 3.1, lanes: 2 }
            ],
            sidewalkLeft: 11.5, // acera ancha bajo el podio (medida: fachada a -31.8)
            sidewalkRight: 5,
            railingLeft: true, // valla peatonal en el bordillo izquierdo (visible en la referencia)
            crosswalks: [{ z: -43, width: 6 }] // paso de cebra frente a la parada
        },
        streetRoad: m.street.road,
        // Ancho de cada columna de manzanas, desde la avenida hacia afuera (igual a ambos lados)
        columns: [85, 64, 64, 60, 60],
        // Calle transversal hero (frente al edificio de esquina): calzada de z = -9 a z = 9
        heroStreet: { z0: -9, z1: 9 },
        // Manzanas hacia la cámara (+Z), definidas a mano para encuadrar la toma
        nearRows: [
            [9, 60],
            [69, 140],
            [149, 230]
        ],
        // Manzanas hacia el fondo (-Z): regulares hasta farZ
        farRows: { depth: 70, farZ: -1100 }
    },

    // ── Zona HERO: medida en la referencia y colocada a mano ─────────
    // Cada masa se apila sobre la anterior (y = techo de la masa previa).
    hero: {
        buildings: [
            {
                name: 'Edificio de esquina',
                facade: '#968c7b', // crema en sombra con franjas oscuras (referencia a color)
                windows: 'office', // ventanas en franja, plantas encendidas
                masses: [
                    // Esquinas medidas: frente-izq. (-50.7, -13), esquina avenida (-31.5, -20.8), fondo (-34.3, -58.3)
                    { role: 'podium', rect: [-50.7, -58, -31.8, -13.5], height: 21 }, // techo medido: 21.2 m
                    { role: 'tower', rect: [-50.7, -45, -41, -14.5], height: 15 * m.floor.residential }, // techo medido: 67.5 m
                    { role: 'crown', rect: [-48.5, -33, -43, -24], height: 9 } // corona medida: 75.7 m
                ]
            },
            // Primer plano izquierdo. En una caja a la izquierda de la cámara, el borde izquierdo en
            // pantalla es la esquina (x0, z1), la arista visible es (x1, z1) y el borde derecho
            // es (x1, z0): de ahí se despejan los lados a partir de los píxeles medidos.
            {
                name: 'Torre de balcones (primer plano)',
                facade: '#bab8b5', // gris claro
                windows: 'balcony',
                masses: [
                    // Bordes en la imagen: 330 / 460 (arista) / 540 px
                    { role: 'tower', rect: [-61.3, 11.5, -42.2, 23.9], height: 40 * m.floor.residential },
                    { role: 'crown', rect: [-56, 14, -48, 21], height: 6 }
                ]
            },
            {
                name: 'Torre residencial blanca (primer plano)',
                facade: '#b3a89f', // blanco rosado
                windows: 'residential',
                masses: [
                    // Bordes en la imagen: 170 / 330 px; sale del cuadro por arriba
                    { role: 'tower', rect: [-91.7, 11.5, -62.3, 23.9], height: 42 * m.floor.residential },
                    { role: 'crown', rect: [-84, 14, -70, 21], height: 6 }
                ]
            },
            {
                name: 'Edificio bajo comercial (primer plano)',
                facade: '#d0c2a6', // crema
                masses: [
                    // Borde derecho (x1, z0) en 420 px y techo en y = 515 px → 17.8 m (4 pisos comerciales)
                    { role: 'podium', rect: [-90, 25, -44.7, 35], height: 4 * m.floor.commercial },
                    { role: 'crown', rect: [-70, 27, -58, 33], height: 3 }
                ]
            },
            {
                name: 'Torre cercana (borde izquierdo)',
                facade: '#a8998f', // rosado
                windows: 'residential',
                masses: [
                    // Ocupa x 0–170 px: borde derecho (x1, z0) en 170 px; la más cercana a la cámara
                    { role: 'podium', rect: [-104, 36, -70.9, 58], height: 2 * m.floor.commercial },
                    { role: 'tower', rect: [-104, 37, -71.5, 58], height: 36 * m.floor.residential }
                ]
            },
            {
                name: 'Torre tras la de balcones',
                facade: '#3c4048', // vidrio oscuro
                windows: 'curtain',
                masses: [
                    // Asoma entre 540 y 600 px, techo en y = 210 px → ~61 m
                    { role: 'podium', rect: [-92, -42, -68, -12], height: 3 * m.floor.commercial },
                    { role: 'tower', rect: [-90, -40, -70, -14], height: 16 * m.floor.residential },
                    { role: 'crown', rect: [-84, -32, -76, -22], height: 4 }
                ]
            },
            {
                name: 'Torre con aguja (fondo)',
                facade: '#4d5a6c', // vidrio azulado
                windows: 'curtain',
                masses: [
                    // x 930–1015 px, techo en y = 50 → ~228 m a z = -350
                    { role: 'tower', rect: [-86, -366, -58, -338], height: 175 },
                    { role: 'crown', rect: [-80, -360, -64, -344], height: 38 },
                    { role: 'spire', rect: [-73, -353, -71, -351], height: 15 }
                ]
            }
        ],
        // Zonas sin construcción procedural: manzanas encuadradas a mano
        reserved: [
            [-105.3, 9, -20.3, 60], // manzana del primer plano (torres cercanas y edificio bajo)
            [-105.3, -58, -20.3, -9] // manzana del edificio de esquina (deja ver el podio)
        ]
    },

    // ── Zona MEDIA: procedural ───────────────────────────────────────
    midground: {
        // Alturas [min, max] por anillo de manzanas (0 = frente a la avenida)
        // Calibradas con el overlay: detrás del podio la referencia deja ver cielo sobre y ≈ 300 px
        heightBands: [
            [35, 95],
            [35, 90],
            [30, 85],
            [25, 75],
            [20, 60]
        ],
        towerChance: 0.08, // torre destacada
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
            height: m.jaeger, // 79 m (canon), aunque en la ilustración aparezca más pequeño
            position: [-11, 0, -49], // pies medidos en la imagen original: sobre la avenida
            rotationY: 5, // avanza por la avenida hacia la cámara / la criatura
            clearance: 12
        },
        kaiju: {
            label: 'Kaiju (proxy)',
            shape: 'beast',
            height: m.kaiju,
            // Primer plano izquierdo. Con 62 m se aleja de la cámara ×1.41 (62/44) respecto a la
            // posición que encajaba a escala de la imagen: así conserva su tamaño en pantalla
            position: [-20.4, 0, 78],
            rotationY: 179, // mirando al robot
            clearance: 16
        }
    },

    // Camera-first: solo se construye lo que ve la cámara hero (con margen)
    cameraCulling: { enabled: true, fovScale: 1.2 }
}

export default cityPlan
