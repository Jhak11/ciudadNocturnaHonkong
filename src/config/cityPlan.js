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

    // ── Costa: el mar cierra el escenario detrás del Kaiju ────────────
    // docs/METODOLOGIA_GREYBOX_MAR.md. El mar está SOLO al sur (+Z) y el litoral es ASIMÉTRICO:
    //   oeste (−X) industrial: puerto de contenedores, colinas altas y rompeolas largo
    //   este  (+X) de ocio: noria, refugio de barcos y un cabo con faro
    // Puntos [x, z] de oeste a este, con la tierra a la izquierda; cada tramo empieza donde acaba
    // el anterior. edge: 'promenade' (paseo) | 'quay' (muelle de carga) | 'rocks' (escollera)
    coast: {
        inlandZ: -6000, // cierre del polígono de tierra, más allá de camera.far
        shore: [
            { name: 'Costa oeste', edge: 'rocks', points: [[-6000, 330], [-2600, 380], [-1650, 285], [-1050, 300], [-860, 262]] },
            { name: 'Puerto', edge: 'quay', points: [[-860, 262], [-430, 262]] },
            {
                // De oeste a este: explanada de la avenida, plataforma de la noria y ensenada del refugio
                name: 'Paseo marítimo', edge: 'promenade',
                points: [
                    [-430, 262], [-170, 262], [-150, 276], [90, 276], [112, 262], [240, 262], [256, 302], [352, 302], [368, 262],
                    [496, 262], [524, 188], [748, 180], [790, 262], [840, 270]
                ]
            },
            { name: 'Cabo este', edge: 'rocks', points: [[840, 270], [1100, 380], [1400, 520], [1700, 455], [2600, 330], [6000, 280]] }
        ],
        // El eje de la avenida queda libre entre los dos muelles
        piers: [
            { name: 'Terminal', rect: [-122, 276, -100, 356], shed: { rect: [-118, 288, -104, 348], height: 7 } },
            { name: 'Embarcadero', rect: [56, 276, 63, 318] } // sin edificio: barcas y paseantes
        ],
        // Rompeolas: brazo largo al oeste y uno corto y oblicuo al este; la bocana mira a la avenida
        breakwaters: [
            { name: 'Rompeolas largo', points: [[-430, 430], [-250, 515], [-62, 545]], beacon: [-68, 544] },
            { name: 'Rompeolas corto', points: [[92, 505], [190, 462], [285, 448]], beacon: [98, 502] }
        ],
        lighthouse: [1400, 500],
        ports: [{ yard: [-850, 160, -440, 232], cranes: [-775, -690, -585, -500], ship: -665 }],
        shelter: { rect: [540, 200, 735, 256], count: 26 }, // barcos amarrados en la ensenada
        wheel: [304, 276],
        // Zonas verdes [x0, z0, x1, z1]: el parque de la ensenada y los bordes de las colinas. `paths`: ejes de los caminos (ver lawnPaths.js)
        lawns: [
            { rect: [408, 153, 448, 188], trees: 9 }, { rect: [456, 153, 496, 188], trees: 9 }, // parque: 4 parterres y dos paseos en cruz
            { rect: [408, 196, 448, 230], trees: 9 }, { rect: [456, 196, 484, 222], trees: 6 },
            { rect: [545, -70, 900, 136], trees: 130, paths: { x: [655, 780], z: [0, 75] } }, // arboleda al pie de la colina este
            { rect: [812, 152, 900, 244], trees: 24, paths: { x: [856], z: [198] } },
            { rect: [-850, 88, -608, 146], trees: 55, paths: { x: [-690, -770], z: [117] } } // detrás del puerto
        ],
        market: { x: [536, 734], rows: [{ z: 151, facing: 1 }, { z: 163, facing: -1 }] }, // mercado nocturno, dos hileras enfrentadas
        // Siluetas: islas en el horizonte marino y colinas que cierran los lados por tierra
        islands: [
            { position: [-1500, 900], radius: [300, 200], height: 130 },
            { position: [-560, 1080], radius: [300, 170], height: 125 },
            { position: [430, 1300], radius: [210, 120], height: 70 },
            { position: [1230, 1130], radius: [330, 240], height: 185 }
        ],
        hills: [
            { position: [-1380, 40], radius: [330, 170], height: 150 },
            { position: [-1000, -280], radius: [260, 270], height: 215 },
            { position: [-1180, -950], radius: [400, 400], height: 290 },
            { position: [1330, 285], radius: [210, 90], height: 75 }, // cabo del faro
            { position: [960, -430], radius: [260, 330], height: 125 },
            { position: [1500, -1050], radius: [450, 420], height: 230 }
        ]
    },

    // ── Barrios laterales: la ciudad baja de altura hacia las colinas ──
    flanks: {
        columns: { west: [60, 60, 60], east: [60, 60] },
        gap: m.street.road,
        maxZ: 140, // más cerca del mar están el puerto y la ensenada
        heightBands: [[18, 52], [14, 38], [8, 24]],
        towerChance: 0.04,
        towerMultiplier: 1.4,
        emptyChance: 0.1
    },

    // ── Zona HERO: medida en la referencia y colocada a mano ─────────
    // Cada masa se apila sobre la anterior (y = techo de la masa previa).
    hero: {
        buildings: [
            {
                id: 'H01',
                name: 'Edificio de esquina',
                facade: '#968c7b', // crema en sombra con franjas oscuras (referencia a color)
                windows: 'office', // ventanas en franja, plantas encendidas
                masses: [
                    // Esquinas medidas: frente-izq. (-50.7, -13), esquina avenida (-31.5, -20.8), fondo (-34.3, -58.3)
                    // Podio: planta baja de 5 m + 3 pisos de ventanas pareadas + antepecho con el rótulo de cornisa
                    { role: 'podium', rect: [-50.7, -58, -31.8, -13.5], height: 21, windows: 'paired' }, // techo medido: 21.2 m
                    { role: 'tower', rect: [-50.7, -45, -41, -14.5], height: 15 * m.floor.residential }, // techo medido: 67.5 m
                    { role: 'crown', rect: [-48.5, -33, -43, -24], height: 9 } // corona medida: 75.7 m
                ]
            },
            // Primer plano izquierdo. En una caja a la izquierda de la cámara, el borde izquierdo en
            // pantalla es la esquina (x0, z1), la arista visible es (x1, z1) y el borde derecho
            // es (x1, z0): de ahí se despejan los lados a partir de los píxeles medidos.
            {
                id: 'H02',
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
                id: 'H03',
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
                id: 'H04',
                name: 'Edificio bajo comercial (primer plano)',
                facade: '#d0c2a6', // crema
                masses: [
                    // Borde derecho (x1, z0) en 420 px y techo en y = 515 px → 17.8 m (4 pisos comerciales)
                    { role: 'podium', rect: [-90, 25, -44.7, 35], height: 4 * m.floor.commercial },
                    { role: 'crown', rect: [-70, 27, -58, 33], height: 3 }
                ]
            },
            {
                id: 'H05',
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
                id: 'H06',
                name: 'Torre tras la de balcones',
                facade: '#59616c', // vidrio oscuro
                windows: 'curtain',
                masses: [
                    // Asoma entre 540 y 600 px, techo en y = 210 px → ~61 m
                    { role: 'podium', rect: [-92, -42, -68, -12], height: 3 * m.floor.commercial },
                    { role: 'tower', rect: [-90, -40, -70, -14], height: 16 * m.floor.residential },
                    { role: 'crown', rect: [-84, -32, -76, -22], height: 4 }
                ]
            },
            {
                id: 'H07',
                name: 'Torre con aguja (fondo)',
                facade: '#4d5a6c', // vidrio azulado
                windows: 'curtain',
                outline: { color: '#2fd6ff', style: 'edges', motion: 'breathe' }, // contorno LED (BuildingLights)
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

    // ── Personalización por ID (Fase 11 · docs/PLAN_DETALLES.md §4) ────
    // IDs: H01–H07 (hero, arriba), AI-xx / AD-xx (frente a la avenida, izquierda / derecha;
    // los asigna layout/BuildingIds.js). Campos admitidos hoy: facade, windows.
    //   groundFloor: 'shops' | 'bank' | 'restaurant' | 'shutters' | 'lobby'  (planta baja, sprint D4)
    //   faces: caras a vestir ('+x', '-x', '+z', '-z'); por defecto la que da a la avenida
    //   shopNames: textos de los rótulos con letra (lightbox), uno por local, en orden
    //   awning: { color, depth }   acUnits: densidad 0–1 (acFaces: caras; por defecto `faces`)
    //   roof: ['waterTank', 'antennas', 'dish']
    // Ejemplo: 'AD-03': { facade: '#7c8a96', windows: 'office' }
    buildingOverrides: {
        // H01: la cara +z ya tiene sus rótulos medidos (signs): ahí solo escaparates (signFaces)
        H01: {
            groundFloor: 'shops', faces: ['+x', '+z'], signFaces: ['+x'], mullion: true, ledge: { depth: 1.3 },
            shopNames: ['FARMACIA CENTRAL', 'ASADOS KIM', 'FERRETERÍA', 'MODAS'], acUnits: 0.45, acFaces: ['+x', '+z'], roof: ['waterTank']
        },
        H02: { groundFloor: 'restaurant', faces: ['-z'], shopNames: ['FIDEOS NUEVOS'], awning: { color: '#b8322a', depth: 1.6 }, acUnits: 0.5, acFaces: ['-z', '+x'], roof: ['antennas'] },
        H03: { groundFloor: 'shutters', faces: ['-z'], acUnits: 0.35, roof: ['waterTank', 'dish'] },
        H04: { groundFloor: 'shops', faces: ['+x', '-z'], shopNames: ['ABARROTES', 'ELECTRÓNICA'], awning: { color: '#2f6f8f', depth: 1.2 }, roof: ['antennas'] },
        H05: { groundFloor: 'lobby', faces: ['+x'], acUnits: 0.45, acFaces: ['+x', '-z'], roof: ['antennas', 'waterTank'] },
        'AD-03': { groundFloor: 'bank', shopNames: ['BANCO ORIENTAL'], acUnits: 0.15, roof: ['dish'] },
        'AD-04': { groundFloor: 'restaurant', shopNames: ['CAFÉ DRAGÓN', 'LA FORTUNA'], awning: { color: '#c8a23a', depth: 1.4 }, acUnits: 0.4, roof: ['waterTank', 'antennas'] }
    },
    // Escena principal para numerar AI/AD: de la sección S5 (z 140) a la S4 (z −237)
    // ── Plantas bajas del resto de la ciudad (layout/ShopFronts) ───────
    // kinds: peso de cada negocio · closed: parte de los locales con la persiana echada · awnings: con toldo
    shopFronts: {
        reach: 14, // m: una cara más cerca que esto del borde de su manzana da a la calle
        bay: 5.2, // m: ancho aproximado de un local
        commercial: 160, // m a cada lado del eje de la avenida
        port: 90, // z a partir de la cual el barrio es portuario
        districts: {
            commercial: { kinds: { shops: 6, restaurant: 2, bank: 1, lobby: 1 }, closed: 0.25, awnings: 0.4 },
            residential: { kinds: { shops: 5, restaurant: 1, lobby: 3, shutters: 1 }, closed: 0.45, awnings: 0.3 },
            port: { kinds: { shutters: 5, shops: 3, restaurant: 2 }, closed: 0.6, awnings: 0.15 }
        },
        // Franjas de rótulo: cada edificio usa dos de estos colores. Apagados, y no en todos los locales, para
        // que la calle no compita con los letreros de la avenida
        bands: { share: 0.7, glow: 0.4, colors: ['#8f2f33', '#2c5a7d', '#a8822f', '#3c6b4d', '#6d4a78', '#b9b2a2', '#9a5a34', '#4a5560'] },
        awnings: ['#b8322a', '#2f6f8f', '#c8a23a', '#3d7a4f', '#8a8f94']
    },
    // ── Forma de los edificios (layout/BuildingForms y RoofForms). Los números son pesos ──
    forms: {
        low: 25, // m: por debajo, bloque bajo
        shapes: {
            tower: { cross: 4, H: 2, notched: 2, stepped: 1, plain: 1 }, // vivienda sobre podio
            office: { stepped: 4, notched: 3, plain: 2 },
            slab: { L: 3, U: 2, row: 2, stepped: 2, H: 1, plain: 1 },
            low: { row: 5, L: 2, plain: 2 }
        },
        roofs: {
            homes: { hut: 3, twin: 3, terrace: 4, tiered: 2, flat: 1 },
            office: { plant: 4, tiered: 3, twin: 2, hut: 1 },
            wingHut: 0.35, // probabilidad de caseta en la azotea de un ala
            painted: 0.5 // edificios con las casetas del color de la fachada
        }
    },
    ids: { range: [-237, 140], frontage: 4 },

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

    // ── Letreros (Fase 7) ────────────────────────────────────────────
    // Posición = rayo de la cámara hero por el píxel del letrero ∩ plano de su fachada.
    // facing: hacia dónde mira el letrero. kind: lightbox | neon | emblem | poster.
    // Texto genérico (sin marcas reales). light: PointLight de su color (solo los grandes).
    signs: [
        // Azotea del edificio de esquina: banda roja de un banco (píxeles 625–675 × 125–135)
        { name: 'Banco (azotea)', kind: 'lightbox', text: 'BANCO DEL PUERTO', color: '#ffffff', background: '#d01a22',
          position: [-45.2, 68.2, -14.3], size: [8, 3.1], facing: 'z', intensity: 1.3,
          light: { color: '#ff2a2a', intensity: 160, distance: 30, offset: 4 } },
        { name: 'Caja dorada (azotea)', kind: 'neon', text: 'ORO', color: '#ffb21e',
          position: [-39.9, 68.5, -14.3], size: [2.4, 3.4], facing: 'z', flicker: 'buzz' },
        // Azotea del podio: emblema amarillo y rótulo azul (en pie sobre el techo, z = -17)
        { name: 'Emblema', kind: 'emblem', text: '★', color: '#ffd21a',
          position: [-36, 25.1, -17], size: [4.3, 4.3], facing: 'z', intensity: 3.5, flicker: 'buzz',
          light: { color: '#ffc21a', intensity: 90, distance: 22, offset: 2 } },
        { name: 'Rótulo azul', kind: 'neon', text: 'EL DRAGÓN', color: '#3aa0ff', frame: true,
          position: [-29.6, 24, -17], size: [6.1, 2.9], facing: 'z', intensity: 3.5, flicker: 'broken',
          light: { color: '#3a8cff', intensity: 90, distance: 22, offset: 2 } },
        // Fachada del podio (z = -13.5): dos carteles y los rótulos de las tiendas
        // Rótulo de cornisa del podio, en el antepecho sobre el tercer piso (cara de la avenida)
        { name: 'Cornisa H01', kind: 'lightbox', text: 'EDIFICIO AURORA', color: '#2a2a2a', background: '#e9e4d8',
          position: [-31.7, 19.3, -24], size: [13, 2.4], facing: 'x', intensity: 1.2 },
        { name: 'Cartel 1', kind: 'poster', text: 'NUEVO', background: '#f2d18c', color: '#8a4a2a',
          position: [-43.2, 11.9, -13.4], size: [7.2, 7.2], facing: 'z', intensity: 1.4 },
        { name: 'Cartel 2', kind: 'poster', text: '¡QUÉ RICO!', background: '#f5c36e', color: '#6b2f24',
          position: [-35.8, 12.3, -13.4], size: [6.7, 7], facing: 'z', intensity: 1.4 },
        { name: 'Tienda 1', kind: 'lightbox', text: 'JOYERÍA ORO', color: '#ffffff', background: '#e0457a',
          position: [-43.3, 3.4, -13.4], size: [5.8, 1.4], facing: 'z', intensity: 1.8 },
        { name: 'Tienda 2', kind: 'lightbox', text: 'CAFÉ SABOR', color: '#ffffff', background: '#e0457a',
          position: [-36.4, 4, -13.4], size: [5.4, 1.3], facing: 'z', intensity: 1.8 },
        // Lado de la avenida: caja de luz vertical blanca (en bandera, perpendicular a la fachada)
        { name: 'Caja vertical blanca', kind: 'lightbox', text: 'FARMACIA', color: '#c0262a', background: '#f4f1ea',
          position: [-30.6, 13.9, -56.6], size: [5.2, 15.3], facing: 'z', intensity: 0.8,
          light: { color: '#fff1dc', intensity: 90, distance: 22, offset: 2 } },
        // Torres medias (manzana 4). Sus posiciones salen de trazar el rayo del píxel de la referencia
        // contra las cajas que genera CityPlanner (mismo seed → mismas torres):
        // vertical verde en bandera en la esquina de la avenida del lote 2,1
        { name: 'Vertical verde', kind: 'lightbox', text: 'GRAN HOTEL', color: '#eaffea', background: '#0b6e22',
          position: [-30.6, 52, -95.5], size: [3.6, 30], facing: 'z', intensity: 1.3, flicker: 'buzz' },
        // neón rosa sobre la azotea del lote 1,1 (techo 78.2 m)
        { name: 'Azotea rosa', kind: 'neon', text: 'BAR', color: '#ff3d7f', frame: true,
          position: [-64.3, 82.2, -95.5], size: [7, 7], facing: 'z', intensity: 4, flicker: 'broken' },
        // franja magenta en la fachada del lote 2,1
        { name: 'Franja magenta', kind: 'neon', text: 'CABARET', color: '#ff40e0',
          position: [-42, 40, -94.4], size: [7, 1.6], facing: 'z', intensity: 4, flicker: 'buzz' }
    ],

    // ── Personajes: volumen (paso 6) y modelo de Blender (Fase 12) ───
    // `model` describe el .glb; si no está en public/models se ve el volumen.
    // `step`: metros por paso. `footprint`: rectángulo [x0, z0, x1, z1] que cubren los pies (o una lista), sin
    // mobiliario. `clips.idle` va en bucle; `clips.walk` avanza con los pasos.
    // `envelope`: lo que ocupa caminando, por décimas de su altura de abajo arriba y en fracciones de
    // ella: [x mín, x máx, atrás, delante]. La usa tools/stage-report.mjs para ver si roza edificios.
    // rotationY en grados; el frente del proxy mira hacia +Z local.
    entities: {
        jaeger: {
            label: 'Jaeger',
            shape: 'humanoid',
            height: m.jaeger, // 79 m (canon), aunque en la ilustración aparezca más pequeño
            position: [-11, 0, -49], // pies medidos en la imagen original: sobre la avenida
            rotationY: 5, // avanza por la avenida hacia la cámara / la criatura
            clearance: 12,
            step: 19.3, // medido en Blender: 0.5 m con el modelo a 2.05 m
            footprint: [-17, -10, 17, 14],
            // Llegada por la avenida. `foot`: dónde apoya respecto al cuerpo, [x0, z0, x1, z1] del pie izquierdo
            // (el derecho, en espejo). `pace`: segundos por paso, los del clip.
            // `lane` y `merge`: ver entrancePath.js
            entrance: { steps: 16, pace: 2, lane: 5.2, merge: 2.2, foot: [3.6, 5.8, 16.1, 26.8] },
            envelope: [
                [-0.204, 0.206, -0.247, 0.334], [-0.171, 0.168, -0.188, 0.306], [-0.168, 0.349, -0.142, 0.217],
                [-0.161, 0.345, -0.091, 0.396], [-0.332, 0.332, -0.072, 0.369], [-0.335, 0.335, -0.086, 0.257],
                [-0.321, 0.321, -0.121, 0.204], [-0.326, 0.326, -0.142, 0.15], [-0.279, 0.279, -0.103, 0.132],
                [-0.244, 0.244, -0.057, 0.121]
            ],
            model: {
                source: 'jaegerModel', // config/sources.js
                clips: { walk: 'Caminar', fight1: 'Pelea1', fight2: 'Pelea2', fight3: 'Pelea3' },
                parts: { sword: 'L_Sword' }, // oculta hasta que la pelea la saca
                hide: ['PlasmaCannon'], // superpuesto al antebrazo derecho: son piezas intercambiables
                feet: ['Puppet_L_Foot', 'Puppet_R_Foot'],
                footRadius: 7,
                surface: { metalness: 0.45, roughness: 0.42 }, // metal pintado y mojado
                // Reactor del pecho. Centro y eje medidos en Blender (m, con el modelo a 79 m y sin girar)
                motor: {
                    mesh: 'GipsyDanger_Chest_Leaf',
                    bone: 'Puppet_Chest_Leaf',
                    center: [0, 59.88, 8.86],
                    axis: [0, -0.298, 0.954],
                    speed: 2.4, // rad/s
                    color: '#d56700', // tono medio de su textura
                    glow: 1.5,
                    light: { intensity: 800, distance: 90, ahead: 8 }
                }
            }
        },
        kaiju: {
            label: 'Kaiju',
            shape: 'quadruped',
            height: m.kaiju,
            // El origen está entre las patas traseras: la cabeza queda 52 m por delante y la cola, 77 m por detrás.
            // Al moverlo, comprobar con tools/stage-report.mjs: el hueco es estrecho
            position: [-12, 0, 116],
            rotationY: 180, // mirando al robot
            clearance: 24,
            // Centro del hueco sin edificios (por defecto, `position`). Va aparte porque quitar otra parcela
            // rebaraja toda la ciudad
            clearingAt: [-13, 90],
            step: 3.2,
            aim: [0, 0, -28], // los drones le apuntan a los hombros, no a la cadera
            footprint: [[-34, -65, 34, -32], [-16, -13, 16, 13]], // manos y patas traseras
            model: {
                source: 'kaijuModel',
                clips: { idle: 'Reposo', fight1: 'Pelea1', fight2: 'Pelea2', fight3: 'Pelea3' }, // sin clip de caminar: en el combate no se mueve del sitio
                feet: ['L_Foot', 'R_Foot', 'L_Hand', 'R_Hand'],
                footRadius: 6,
                tilt: 0, // inclinar un cuerpo tan largo hundiría las manos en el suelo
                surface: { roughness: 0.55 } // piel mojada
            }
        }
    },

    // Recorte en la generación: construir solo lo que ve la cámara hero. Desactivado: el escenario
    // se recorre en vuelo libre y desde otras vistas. La ciudad completa cuesta poco gracias al
    // instanciado (mismas draw calls, +30 % de triángulos). `?culling=1` lo activa para comparar.
    cameraCulling: { enabled: false, fovScale: 1.2 }
}

export default cityPlan
