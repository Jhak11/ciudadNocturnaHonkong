/**
 * Medidas reales (1 unidad = 1 metro).
 *
 * Referencia: ciudad densa del sudeste asiático (Hong Kong, Kowloon).
 * Ver docs/METODOLOGIA_GREYBOX.md, paso 2.
 * Ninguna dimensión de la escena debería inventarse: se deriva de aquí.
 */
const measurements = {
    floor: {
        residential: 3.0, // altura piso a piso en torres residenciales
        office: 3.8,
        commercial: 4.5 // planta baja / podios con tiendas
    },

    // Calles: `road` es la calzada; las aceras forman parte de la manzana (losa elevada)
    lane: 3.5, // ancho de un carril
    street: { road: 9, sidewalk: 2.5 }, // calle secundaria: 14 m entre fachadas
    railing: { height: 1.1, width: 0.12 }, // valla peatonal / de mediana
    median: { height: 0.25 }, // las medianas e islas van más altas que la acera
    tram: { gauge: 1.435, trackSpacing: 3.8, rail: 0.08 }, // trocha estándar y separación entre vías
    tramStop: { length: 18, width: 2.4, height: 3 }, // marquesina de la parada
    curb: 0.15, // altura del bordillo / acera

    // Costa (greybox del mar). La calle está en y = 0; el agua, unos metros por debajo, como en los
    // muelles de Victoria Harbour. `footing`: lo que se hunden muros y taludes bajo el agua
    coast: {
        seaLevel: -3,
        footing: 2,
        promenade: 14, // ancho del paseo marítimo
        quay: 112, // fondo del muelle de carga
        parapet: { height: 0.35, width: 0.4 }, // murete; encima va la barandilla
        edgeLight: { drop: 0.35, height: 0.18 }, // línea de luz bajo la coronación del muro
        rocks: { width: 9, step: 12, jitter: 1.2 }, // talud de escollera
        pier: { deck: 0.8, pile: 1, pileSpacing: 9 },
        breakwater: { crest: 6, slope: 11, height: 4, step: 12, jitter: 0.8, beacon: { radius: 2, height: 14 } } // slope: semiancho en la base
    },

    // Puerto y litoral (detalle). Contenedor de 40 pies y grúa pórtico de muelle (STS)
    port: {
        container: { length: 12.2, height: 2.6, width: 2.44 },
        crane: { gauge: 18, width: 17, portal: 34, boom: [-28, 42], apex: 56 }, // boom: de tierra a mar (z)
        ship: { length: 170, beam: 26, freeboard: 10 },
        mast: { height: 28 }
    },
    wheel: { radius: 27, hub: 32, cabins: 24 }, // noria del paseo
    boat: { length: 12, beam: 3.8 },
    lawnPath: { width: 5, height: 0.04 }, // camino de las arboledas; `height`: lo que sobresale del césped
    tree: { height: 7.5, crown: 2.9 },
    stall: { width: 5, depth: 3, height: 2.7 }, // puesto del mercado nocturno
    lighthouse: { radius: 3, height: 24 },
    palm: { height: 8.5, crown: 2.8 },
    lifebuoy: { radius: 0.38, at: 1.2 },
    tetrapod: 1.7, // semialtura

    // Rangos de la gramática de masas (paso 5)
    podium: { floors: [3, 6], fill: [0.92, 1.0] }, // ocupa casi todo el lote
    tower: { footprint: [0.6, 0.85] }, // fracción del podio, por eje
    crown: { floors: [1, 2], floorHeight: 4, footprint: [0.3, 0.55] }, // cuarto de máquinas
    lot: { size: [22, 40], gap: 1.2 }, // frente de lote (evita torres "lápiz" demasiado esbeltas) y separación

    // Mobiliario urbano (Fase 11 · docs/PLAN_DETALLES.md §5). Medidas habituales en Hong Kong.
    props: {
        lamp: { height: 9, arm: 2.2, spacing: 32 },
        railing: { module: 2 }, // la altura y el grosor están en `railing`
        bollard: { radius: 0.08, height: 0.9 },
        bin: { radius: 0.25, height: 1.0 },
        bench: { length: 1.8, depth: 0.45, seat: 0.45 },
        planter: { length: 1.2, width: 0.6, height: 0.6 },
        signalPole: { height: 3.6, radius: 0.07 },
        vehicleHead: { width: 0.32, height: 0.95, depth: 0.25, at: 2.9 }, // `at`: altura del centro
        pedHead: { width: 0.3, height: 0.6, depth: 0.2, at: 2.2 },
        keepLeft: { height: 1.25, width: 0.4 }, // baliza iluminada "keep left" en la punta de las medianas
        // Planta baja y fachada (sprint D4)
        groundFloor: { height: 4.5, bay: 4.5, glass: 3.0, band: 0.8 }, // bay: ancho de un local
        acUnit: { width: 0.8, height: 0.5, depth: 0.3 },
        waterTank: { radius: 1.3, height: 2.2, legs: 1.4 },
        antenna: { height: 6, radius: 0.05 },
        dish: { radius: 0.7 },
        // Fachadas y azoteas de toda la ciudad
        balcony: { height: 1.05 },
        laundry: { width: 1.5, height: 0.9, depth: 0.7 },
        chiller: { width: 2.4, height: 1.7, depth: 1.5 },
        duct: { width: 0.5, height: 0.8 },
        roofRail: { module: 8, height: 1.05 }
    },

    // Dron de carga con reflector (Fase 10, revisión): envergadura entre motores en diagonal
    drone: { span: 3, bodyRadius: 0.55, rotor: 0.75 },

    // Referencias de escala
    human: 1.75,
    car: { width: 1.8, height: 1.5, length: 4.5 },
    taxi: { width: 1.7, height: 1.5, length: 4.4 }, // Toyota Crown Comfort, el taxi rojo de Hong Kong
    van: { width: 1.85, height: 1.95, length: 4.8 },
    bus: { width: 2.5, height: 4.4, length: 12 }, // autobús de dos pisos
    tramCar: { width: 2.4, height: 4.3, length: 13 }, // tranvía de dos pisos (Ding Ding)

    // Personajes (proxies). Decisión de diseño: el robot conserva su altura canónica de 79 m.
    // La ciudad usa la escala de la imagen (cámara a 22 m), donde el robot dibujado mediría ~56 m,
    // así que en la escena el robot se ve 1.4 veces más grande que en la ilustración.
    // Ver docs/METODOLOGIA_GREYBOX.md, paso 3.
    jaeger: 79,
    kaiju: 50 // Otachi agazapado (a 62 m, sus brazos y su cola no caben en la avenida)
}

export default measurements
