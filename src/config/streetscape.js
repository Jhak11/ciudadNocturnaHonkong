/**
 * Streetscape — DATOS del mobiliario urbano de la escena principal (Fase 11).
 * Plan completo: docs/PLAN_DETALLES.md. La lógica está en src/world/streetscape/placement/.
 *
 * Coordenadas en metros. Las secciones van a lo largo de la avenida (z). Las franjas se derivan de
 * la sección transversal de la avenida (cityPlan.grid.avenue.bands) más las dos aceras.
 */
const streetscape = {
    // Escena principal: aquí se colocan el mobiliario y la señalización detallada
    scene: { z: [-237, 230] },

    // Secciones (§3.2). Las calles transversales entre ellas son "cruces" (X…), detectados del plan
    sections: [
        { id: 'S6', name: 'Retaguardia', z: [149, 230], theme: 'cotidiano' },
        { id: 'S5', name: 'Kaiju', z: [69, 140], theme: 'destrucción' },
        { id: 'S1', name: 'Primer plano', z: [9, 60], theme: 'comercial' },
        { id: 'S0', name: 'Cruce hero', z: [-9, 9], theme: 'cruce' },
        { id: 'S2', name: 'Esquina', z: [-79, -9], theme: 'parada' },
        { id: 'S3', name: 'Tramo medio', z: [-158, -88], theme: 'obras' },
        { id: 'S4', name: 'Tramo fondo', z: [-237, -167], theme: 'evacuación' }
    ],

    // Franjas (§3.3): un ID por banda de la avenida, en el mismo orden que cityPlan.grid.avenue.bands
    bandStrips: ['TR', 'MV', 'P2', 'MC', 'P3', 'IP', 'P4'],

    // Huella de cada tipo en la rejilla de ocupación [ancho x, fondo z] en metros (antes de girar)
    footprints: {
        lamp: [0.4, 0.4],
        lampDouble: [0.4, 0.4],
        bollard: [0.3, 0.3],
        bin: [0.6, 0.6],
        bench: [1.9, 0.6],
        planter: [1.3, 0.7],
        signalPole: [0.4, 0.4],
        keepLeft: [0.5, 0.5],
        // Vehículos: largo a lo largo de z (su frente mira a +Z antes de girar)
        car: [1.9, 4.6],
        taxi: [1.8, 4.5],
        van: [1.95, 4.9],
        bus: [2.6, 12.2],
        tram: [2.5, 13.2]
    },

    // Zonas sin mobiliario alrededor de los pies de las entidades (radio en m; `footprint` en cityPlan.entities manda si existe)
    entityFeet: { jaeger: 7, kaiju: 9 },

    // ── Cruces (sprint D2) ───────────────────────────────────────────
    crossings: {
        // Paso a través de la avenida, junto a la esquina del lado +Z de la calle transversal
        avenueCrosswalk: { width: 4, gap: 1 }, // gap: separación desde el bordillo de la calle
        // Paso a través de la calle transversal: x desde el borde de la avenida (hacia fuera)
        sideCrosswalk: { left: { offset: 6, width: 4 }, right: { offset: 3, width: 3 } },
        // En el cruce hero hay pasos a ambos lados de la calle (los "4 pasos" del plan)
        bothSides: ['S0'],
        // Caja amarilla (yellow box junction) en el cruce hero
        yellowBox: { section: 'S0', inset: 1.5 },
        stopLine: { width: 0.4, gap: 1.5 },
        apron: 1, // margen libre en la acera a cada lado de un paso (sin barandilla ni mobiliario)
        // Semáforos: ciclo de 60 s; cada cruce desfasado `phaseStep` s
        signals: { phaseStep: 13 }
    },

    // ── Reglas base (sprint D1): en toda la escena ───────────────────
    base: {
        railings: {
            curbs: { AI: true, AD: true }, // AI: en toda la avenida (como antes); AD: solo en la escena
            medianMV: true,
            cornerLength: 10 // barandilla en las esquinas, a lo largo de la calle transversal
        },
        bollards: { perCorner: 3, spacing: 1.5 },
        bins: { spacing: 40, strips: ['AI', 'AD'] }
    },

    // ── Vehículos (sprint D3): ciudad evacuada, abandonados o mal aparcados ─
    // Por franja: { type, strip, at (0 = borde x0 de la franja, 1 = x1), z, dir (+1 hacia +Z, −1 hacia −Z),
    //               yaw (grados respecto a la marcha: torcidos = abandonados), lights (faros encendidos) }
    // Fuera de la avenida: { type, x, z, heading (grados; 0 = mira a +Z) }
    vehicles: {
        palette: {
            car: ['#c9ccd1', '#2b2f36', '#7a1f24', '#e4e2dc', '#3b4a5c', '#8a8f96', '#1d3b2f'],
            taxi: ['#c8202e'], // rojo: taxi urbano de Hong Kong
            van: ['#e8e6e0', '#c9ccd1', '#9ba3ab'],
            bus: ['#dcd4bc', '#c33b2a'],
            tram: ['#2d6a45', '#1e5aa0', '#b23a2c']
        },
        S0: [
            { type: 'taxi', strip: 'P3', at: 0.55, z: 1.5, dir: 1, yaw: 24, lights: true }, // atrapado en la caja amarilla
            { type: 'car', strip: 'P2', at: 0.3, z: 18.5, dir: -1, yaw: 0, lights: true } // detenido en la línea
        ],
        S1: [
            { type: 'taxi', strip: 'P4', at: 0.85, z: 24, dir: 1, yaw: 0 }, // cola de taxis junto al bordillo
            { type: 'taxi', strip: 'P4', at: 0.85, z: 30, dir: 1, yaw: 3 },
            { type: 'taxi', strip: 'P4', at: 0.8, z: 36, dir: 1, yaw: -6, lights: true },
            { type: 'bus', strip: 'P4', at: 0.45, z: 50, dir: 1, yaw: 2 },
            { type: 'car', strip: 'P3', at: 0.5, z: 32, dir: 1, yaw: 32 },
            { type: 'van', strip: 'P2', at: 0.4, z: 42, dir: -1, yaw: -12 }
        ],
        S2: [
            { type: 'tram', strip: 'TR', track: 0, z: -28, dir: -1, yaw: 0, lights: true }, // detenido en su vía
            { type: 'car', strip: 'P3', at: 0.4, z: -26, dir: 1, yaw: 48 },
            { type: 'car', strip: 'P4', at: 0.85, z: -20, dir: 1, yaw: -4 },
            { type: 'van', strip: 'P4', at: 0.82, z: -68, dir: 1, yaw: 0 },
            { type: 'car', strip: 'P2', at: 0.6, z: -66, dir: -1, yaw: -35, lights: true },
            { type: 'taxi', strip: 'P3', at: 0.3, z: -70, dir: 1, yaw: 10 }
        ],
        // Calle transversal del cruce hero (va a lo largo de x): coches aparcados
        street: [
            { type: 'car', x: -50, z: 3, heading: 90 },
            { type: 'van', x: -58, z: 3.2, heading: 90 },
            { type: 'car', x: -66, z: -3, heading: -90 },
            { type: 'taxi', x: 40, z: -3, heading: -90, lights: true }
        ]
    },

    // ── Planta baja y fachadas por ID (sprint D4): los ajustes están en cityPlan.buildingOverrides ─
    dressing: {
        shopGlass: ['#ffe6c4', '#fff2dc', '#ffd9a8', '#e8f0ff', '#ffe0ec'], // tonos de escaparate
        bands: ['#d6303c', '#e0457a', '#2f7fd6', '#f2b21e', '#3fae6a'], // franjas de rótulo sin texto
        shutters: ['#8b9097', '#6f7a72', '#9a9488'],
        portal: '#ffd9a0', // puerta de las viviendas
        shutteredShare: 0.4 // en 'shops': parte de los locales cerrados (ciudad evacuada)
    },

    // ── Fachadas con volumen en toda la ciudad (FacadePlanner) ─────────
    // Por tipología de ventana (config.facades.windows[].type). balcony: 'floor' corrido por planta, o la
    // proporción de vecinos que lo tienen. column: proporción de columnas con mirador. ac, laundry: por ventana
    facades: {
        clear: 1, // m libres sobre la planta baja: rótulos y toldos
        sides: 0.4, // m libres junto a las aristas (ahí va el contorno LED)
        kits: {
            0: { ac: 0.24, laundry: 0.03, pipes: true },
            1: { balcony: 'floor', depth: 1 },
            5: { ac: 0.22, laundry: 0.03, pipes: true },
            6: { column: 0.7, depth: 0.5, pipes: true },
            7: { balcony: 0.5, depth: 0.7, ac: 0.2, pipes: true },
            9: { ac: 0.24, laundry: 0.04, pipes: true }
        },
        podium: { ac: 0.16 },
        acColors: ['#d8d6d0', '#c4c2bc', '#b0aea8'],
        cloths: ['#d8d4c8', '#8a9fb0', '#b07a6c', '#a8a07c'],
        shades: [0.86, 1.08] // cada balcón, algo más claro u oscuro que su pared
    },

    // ── Azoteas de toda la ciudad (RoofPlanner) ────────────────────────
    // [mín, máx] por cada 150 m² de azotea; `chance`: probabilidad de que el edificio lo tenga
    roofs: {
        margin: 0.7, // m hasta el borde
        minArea: 24, // m²: más pequeña, se queda vacía
        homes: {
            roofTank: { chance: 0.7, amount: [0.6, 1.2] },
            roofGarden: { chance: 0.35, amount: [2, 5] },
            duct: { chance: 0.35, amount: [0.5, 1] },
            roofMast: { chance: 0.5, amount: [0.6, 1.6] },
            roofDish: { chance: 0.45, amount: [0.6, 1.8] }
        },
        office: {
            chiller: { chance: 0.85, amount: [1.2, 2.6] },
            duct: { chance: 0.7, amount: [0.8, 1.6] },
            roofGarden: { chance: 0.15, amount: [2, 4] },
            roofMast: { chance: 0.25, amount: [0.5, 1] }
        },
        most: 5, // por tipo y azotea
        rail: { chance: 0.4, inset: 0.15 }, // barandilla en lo más alto, si no hay pretil
        beacon: { minHeight: 75 } // m: a partir de aquí, luz roja en lo más alto
    },

    // ── Composición por sección (sprint D1: S0–S2; el resto, sprint D5) ─
    // rule: 'benches' (pareja de bancos + papelera) · 'planters' (hilera junto al bordillo)
    compositions: {
        S1: [
            { rule: 'benches', strip: 'AI', spacing: 16, start: 6 },
            { rule: 'planters', strip: 'AI', spacing: 8, start: 2 }
        ],
        S2: [
            { rule: 'benches', strip: 'AI', spacing: 20, start: 12 },
            { rule: 'planters', strip: 'AI', spacing: 10, start: 6 }
        ],
        S0: []
    },

    // ── Calles secundarias de toda la ciudad (SideStreetPlanner) ───────
    // Con mesura: acompañan a la avenida, no compiten con ella
    sideStreets: {
        avenueClear: 26, // m desde la avenida: su bocacalle ya está vestida
        line: { dash: 3, every: 9, width: 0.15, margin: 8 }, // margin: libre junto al cruce (paso y detención)
        crosswalk: { gap: 1, width: 3, stop: { gap: 1.4, width: 0.35 } },
        patch: { chance: 0.4, long: [2, 7], wide: [1.2, 2.4] },
        manhole: { chance: 0.6, size: 0.8 },
        lamps: { spacing: 36, setback: 0.6, pool: { radius: 8, color: '#ffc58f', glow: 0.16 } }
    },

    // ── Litoral: paseo, muelles, puerto y rompeolas (WaterfrontPlanner) ─
    // offset: metros desde el borde del agua hacia tierra; cada tipo tiene su franja
    waterfront: {
        pool: { radius: 11, color: '#ffc58f', glow: 0.22 }, // mancha de luz bajo cada farola
        promenade: {
            lamps: { spacing: 26, offset: 6.5 },
            palms: { spacing: 13, offset: 11.5 },
            benches: { spacing: 13, offset: 2.4 },
            planters: { spacing: 26, offset: 9 },
            bins: { spacing: 52, offset: 3.4 },
            lifebuoys: { spacing: 65, offset: 1 }
        },
        esplanade: { x: [-146, 88], axis: 27, // axis: semiancho libre en el eje de la avenida
             bollards: { spacing: 3, z: 248 }, palms: { spacing: 14, z: 255 } },
        road: { z: 239, x: [-855, 485], crosswalk: { width: 4, depth: 13 } },
        pier: { eave: 1.8, bay: 4.5, lampSpacing: 17, tower: { width: 5, height: 11 }, glass: '#ffdcae', glow: 1.1, sign: 'MUELLE DEL FERRI' },
        quay: { moorings: { spacing: 18, offset: 1.2 }, fenders: { spacing: 9, offset: -0.35 } },
        port: {
            craneInset: 4, // del borde a las patas delanteras
            craneColors: ['#c8452e', '#2f6fa8'],
            block: [3, 7], // contenedores a lo largo y a lo ancho de cada bloque
            lane: 9,
            maxLevels: 4,
            containerColors: ['#a83a2c', '#2f5f8f', '#3f7d58', '#c98a2b', '#8d9196', '#7a3b52', '#d8d4c8'],
            shipColors: ['#7d2a26', '#23425f'],
            flood: '#dfe9ff', // proyectores fríos: contrastan con las farolas cálidas del paseo
            floodGlow: 0.2
        },
        park: { lampSpacing: 22, treeScale: [0.75, 1.35], path: { lampSpacing: 26, setback: 0.6 } },
        market: {
            spacing: 6.6, gap: 0.12, // gap: proporción de puestos que faltan
            awnings: ['#b8322a', '#2f6f8f', '#c8a23a', '#3d7a52', '#d9d2c0', '#a8456b'],
            glows: ['#ffd9a0', '#ffe8c4', '#ffc98a', '#fff0d8'],
            signs: ['#d6303c', '#f2b21e', '#2fbf8f', '#e0457a', '#2f7fd6'],
            pool: { radius: 6, glow: 0.3 },
            lanternColors: ['#ff5a2a', '#ffb347', '#ff3d3d']
        },
        shelter: { hulls: ['#d9d4c6', '#7c2f2a', '#2c4a63', '#3d5a45', '#b98b3a'], lamps: ['#ffc27a', '#ffe2b8', '#ff8a5a'] },
        wheel: { pool: 34, color: '#7fb4ff', glow: 0.18 },
        // Rojo a babor y verde a estribor al entrar. El rojo necesita más brillo: el umbral del
        // bloom mide luminancia, y el rojo apenas aporta un 21 %
        channel: { port: { color: '#ff2a1a', glow: 26 }, starboard: { color: '#1aff6a', glow: 9 } },
        breakwater: { tetrapods: { spacing: 5, offsets: [6, 9.5] }, lanterns: { spacing: 45, offset: 0, color: '#ffc27a' } }
    }
}

export default streetscape
