/**
 * Configuración del motor y de las herramientas.
 *
 * Convenciones de la escena:
 *   - 1 unidad = 1 metro (medidas en config/measurements.js)
 *   - Eje Y hacia arriba
 *   - Eje de la avenida principal: x = 0, avanzando hacia -Z
 *   - z = 0: calle transversal frente al edificio de esquina
 *
 * El plan de la ciudad (qué edificios y dónde) está en config/cityPlan.js.
 */
const config = {
    renderer: {
        // Greybox: fondo claro para leer bien los volúmenes. La noche llega en la Fase 4.
        clearColor: '#a9b4bf',
        antialias: true
    },

    camera: {
        fov: 45, // FOV vertical; el de la cámara hero sale del camera match
        near: 0.5, // no usar 0.0001: se pierde precisión en el depth buffer
        far: 4000,
        presets: {
            // Camera match de la referencia (docs/METODOLOGIA_GREYBOX.md, paso 3):
            // altura 22 m, yaw 31.3° a la izquierda del eje de la avenida, pitch 6.55° hacia arriba
            hero: { position: [17.2, 22, 85], target: [-60.2, 39.1, -42.3], fov: 45 },
            aerea: { position: [380, 560, 460], target: [-40, 0, -250], fov: 45 },
            planta: { position: [-40, 1400, -300], target: [-40, 0, -301], fov: 45 },
            peaton: { position: [-26, 1.7, 2], target: [-10, 20, -80], fov: 60 },
            avenida: { position: [0, 7, -95], target: [0, 5, -500], fov: 50 }, // a ras de calle, delante del robot
            suelo: { position: [8, 1.8, 20], target: [2, 0, 8], fov: 55 }, // calzada de cerca: charcos, grano y ondas de lluvia
            // Fachada de H01 hacia la avenida (planta baja, saliente, ventanas pareadas, rótulos)
            esquina: { position: [4, 7, 4], target: [-32, 9, -32], fov: 50 },
            // Greybox del mar
            mar: { position: [0, 60, 720], target: [0, 35, 0], fov: 45 }, // desde la bocana hacia la ciudad
            malecon: { position: [-24, 9, 222], target: [10, 4, 400], fov: 60 }, // final de la avenida, hacia el mar
            contraplano: { position: [70, 150, -230], target: [-15, 20, 130], fov: 50 }, // robot y criatura con el mar detrás
            llegada: { position: [10, 9, 46], target: [-11, 34, -50], fov: 62 }, // el Jaeger llega de frente por la avenida
            pelea: { position: [21, 64, 200], target: [-14, 28, 45], fov: 50 }, // sobre la cola del Kaiju, con el Jaeger enfrente
            combate: { position: [-62, 56, 44], target: [-8, 50, 54], fov: 84 }, // modo combate: desde aquí ningún edificio tapa a los dos
            puerto: { position: [-395, 30, 330], target: [-600, 14, 235], fov: 55 }, // oeste: grúas y buque
            refugio: { position: [800, 38, 345], target: [430, 14, 225], fov: 55 }, // este: barcos, noria y ciudad
            mercado: { position: [553, 2.6, 158.6], target: [640, 2.6, 155.5], fov: 60 }, // mercado nocturno de la ensenada
            paseo: { position: [140, 2.6, 255], target: [290, 16, 285], fov: 60 } // a pie, hacia la noria
        },
        defaultPreset: 'hero'
    },

    // Imágenes de referencia para el overlay (utils/ReferenceOverlay.js).
    // Mismo encuadre; horizonte y punto de fuga medidos en cada una.
    reference: {
        default: 'greybox',
        images: {
            greybox: { image: '/reference/greybox.jpg', size: { width: 1309, height: 736 }, horizonY: 470, vanishingPoint: [1195, 468] },
            color: { image: '/reference/color.jpg', size: { width: 1309, height: 736 }, horizonY: 470, vanishingPoint: [1195, 468] },
            original: { image: '/reference/reference.jpg', size: { width: 1599, height: 899 }, horizonY: 550, vanishingPoint: [1465, 545] }
        }
    },

    // Colores del greybox: dos modos para validar la composición
    greybox: {
        ground: '#4a4e54',
        sidewalk: '#7b7f85',
        median: '#8a8e94',
        tramLane: '#575b61',
        trackBed: '#3c4045', // balasto bajo los rieles
        railing: '#2f3236',
        rail: '#9aa0a8',
        tramStop: '#c9c2b0',
        roadLine: '#d8d8d8',
        crosswalk: '#d8d8d8', // amarillo en el look nocturno (como en la referencia)
        patch: '#404449', // asfalto reparado
        manhole: '#2e3034',
        // Mar y frente marítimo
        sea: '#5b7d93',
        promenade: '#8f8b80',
        quay: '#7c7d7b',
        hill: '#66705f',
        grass: '#6f8560',
        seawall: '#6d6a63',
        rock: '#585b57',
        pier: '#77705f',
        pierShed: '#c4b48a',
        // Modo "masas": un tono por tipo de masa (regla de las 3 masas)
        roles: { podium: '#c4b48a', body: '#9297a0', tower: '#9297a0', crown: '#62676f', spire: '#62676f' },
        // Modo "zonas": un tono por zona de profundidad
        zones: { hero: '#d9a441', mid: '#8d939b', skyline: '#5f6e80' },
        jaeger: '#3d7bd6',
        kaiju: '#d6603d'
    },

    /**
     * Looks: TODO lo que define el aspecto de la escena en un solo objeto.
     * `?look=greybox` conserva el greybox de la Fase 2 (para el camera match).
     * Los colores son hex sRGB; THREE.Color los convierte al espacio lineal.
     * Guion de luz y medidas: docs/METODOLOGIA_ILUMINACION.md
     */
    looks: {
        default: 'noche',

        greybox: {
            renderer: { toneMapping: 'No', exposure: 1, shadows: false },
            background: '#a9b4bf',
            sky: null,
            fog: null,
            hemisphere: { sky: '#e8f0ff', ground: '#3a3530', intensity: 1.6 },
            key: { color: '#ffffff', intensity: 2.2, direction: [180, 300, 120], shadows: false },
            streetLights: null,
            cityColors: 'masas',
            windows: false,
            wetness: 0,
            reflections: null,
            bloom: null,
            rain: null,
            searchlights: null,
            sea: null, // plano de color
            signs: false,
            streetscape: false, // Fase 11: mobiliario y semáforos (las barandillas se ven siempre)
            surfaces: {}, // los colores de config.greybox
            scaleReferences: true
        },

        noche: {
            renderer: { toneMapping: 'ACESFilmic', exposure: 2.4, shadows: true },
            background: null,
            // Capa 1: cielo con contaminación lumínica (más claro y cálido en el horizonte)
            sky: { zenith: '#05060a', middle: '#232533', horizon: '#5c555c', middleAt: 0.3, zenithAt: 0.6 },
            // La niebla tiene el color del horizonte: lo lejano se ACLARA (luz de la ciudad dispersada)
            fog: { color: '#4c4752', density: 0.0012 },
            // Capa 2: ambiente. Cielo azul violáceo arriba, rebote cálido de la calle abajo
            hemisphere: { sky: '#6f7685', ground: '#615544', intensity: 0.7 },
            // Capa 3: luz clave fría y débil (resplandor del cielo) con sombras sobre la zona hero
            key: {
                color: '#b8c2e8',
                intensity: 0.6,
                direction: [220, 380, 160], // desde arriba, del lado de la avenida
                shadows: true,
                shadowSize: 320 // m: lado del área con sombras, delante de la cámara. De día y desde el aire, mayor (Lighting)
            },
            // Capa 4: farolas. Todas emisivas (falsas) y solo las más cercanas al foco son luces reales
            streetLights: { color: '#ffd2a6', intensity: 260, distance: 55, count: 8, focusDistance: 95 }, // foco: 95 m delante de la cámara
            cityColors: 'realista',
            windows: true, // Fase 5
            // Fase 6: calle mojada y reflejo de la ciudad capturado desde la avenida
            wetness: 1,
            reflections: { position: [0, 2.5, -45], intensity: 1, followDistance: 150 },
            signs: true, // Fase 7
            streetscape: true, // Fase 11
            // Fase 8: umbral en luz LINEAL antes de la exposición (neón 2–4, farolas 4, ventanas ~1)
            bloom: { strength: 0.45, radius: 0.45, threshold: 2 },
            // Fase 9: lluvia en un volumen de 70 × 40 × 70 m que sigue a la cámara (más allá, la niebla
            // y el ancho subpíxel las harían invisibles: mejor concentrar las gotas cerca).
            // Una gota media cae a ~9 m/s; con una exposición de ~1/20 s deja una estría de ~0.45 m.
            // Brillo: ambiente (cielo y ciudad) + luz dispersada de las lámparas cercanas
            // Mar (docs/METODOLOGIA_MAR.md). angle: hacia dónde avanza la ola (90 = +Z, −90 = hacia la
            // ciudad); length y amplitude en metros. Las largas solo se notan fuera del rompeolas
            sea: {
                waves: [
                    { angle: -78, length: 74, amplitude: 0.62 },
                    { angle: -112, length: 47, amplitude: 0.36 },
                    { angle: -52, length: 29, amplitude: 0.2 },
                    { angle: -128, length: 17, amplitude: 0.11 },
                    { angle: -28, length: 10.5, amplitude: 0.065 },
                    { angle: -96, length: 6.7, amplitude: 0.04 }
                ],
                swell: 1,
                chop: 0.11, // pendiente media del rizado: viento flojo de tormenta
                distortion: 0.6,
                reflectance: 1.25,
                lights: 3, // refuerzo de ventanas, farolas y neones en el reflejo
                reflectionScale: 0.5, // fracción de la resolución de pantalla
                foam: 1,
                deep: '#070d12',
                scatter: '#16282d',
                foamColor: '#6c6d74' // iluminada solo por el resplandor del cielo
            },
            // Fase 10: techo de nubes iluminado desde abajo por la ciudad (contaminación lumínica)
            clouds: {
                cover: 0.62,
                scale: 0.9,
                wind: [0.004, 0.0015],
                lit: '#6b5a55',
                shadow: '#1a1b22',
                opacity: 0.85
            },
            // Fase 10 (revisión): reflectores llevados por drones que orbitan la pelea y apuntan
            // al Jaeger y al Kaiju. Cada dron toma su radio, altitud y periodo dentro de los rangos
            searchlights: {
                orbit: { radius: [90, 140], altitude: [105, 140], period: [150, 210] }, // m, m, s por vuelta
                wander: { amplitude: 5, period: 23 }, // deriva lenta del punto de mira (m, s)
                smoothing: 1.2, // s: constante de tiempo del amortiguado (más = más estable)
                swapPeriod: 40, // s: el dron 'swap' alterna de entidad
                obstacleZone: [-160, -240, 140, 230], // [x0, z0, x1, z1]: edificios que cortan la luz y que los drones sobrevuelan
                clearance: 12, // m sobre el techo más alto bajo el dron
                beam: { spread: 2.6, length: 420, color: '#d8ecff', intensity: 0.35 },
                spot: { intensity: 40000, angle: 4.5, penumbra: 0.6, distance: 320, color: '#e6f0ff' }, // cd, grados, m
                drones: [
                    { target: 'jaeger', phase: 0 },
                    { target: 'kaiju', phase: 2.1 },
                    { target: 'swap', phase: 4.2 }
                ]
            },
            rain: {
                count: 24000,
                volume: [70, 40, 70],
                speed: 9,
                wind: [1.2, -0.6],
                length: 0.45,
                width: 0.008,
                ambient: '#5a5e6a',
                scatter: 0.2,
                opacity: 1
            },
            // Albedos de las superficies (el color propio, sin luz)
            surfaces: {
                ground: '#3a3835',
                sidewalk: '#6b665e',
                median: '#77736c',
                tramLane: '#403d39',
                trackBed: '#2c2a28',
                railing: '#2a2c2f',
                tramStop: '#b9b2a2',
                roadLine: '#cfcbc2',
                crosswalk: '#d9b04a',
                patch: '#2a2927',
                manhole: '#1b1a19',
                sea: '#0f1a22',
                promenade: '#5f5b54',
                quay: '#4b4a47',
                hill: '#20261f',
                grass: '#27331f',
                seawall: '#45433f',
                rock: '#2b2d2c',
                pier: '#4a453c',
                pierShed: '#8d8570'
            },
            scaleReferences: false
        }
    },

    /**
     * Albedos de fachada para el modo de color 'realista'. Cada edificio elige uno con
     * un hash de su nombre: el color es estable aunque cambie la semilla de la ciudad.
     * Los edificios hero pueden fijar el suyo con `facade` en cityPlan.js.
     */
    facades: {
        residential: ['#c4b8ad', '#b4ada6', '#cbbfb3', '#a7a29c', '#c0b1a6', '#b9b4ae'],
        office: ['#6b7480', '#5d6672', '#7b828b', '#56606c'],
        podium: ['#c9b999', '#baab90', '#ab9f8b', '#c2b5a3'],
        crown: ['#5c5f65', '#4f5258'],
        officeChance: { hero: 0, mid: 0.45, skyline: 0.75 }, // probabilidad de torre de oficinas (vidrio oscuro)

        // Luz de las ventanas: cada edificio elige un color (BuildingLights). Repetir uno lo hace más frecuente
        lights: {
            level: [0.6, 1.1], // brillo relativo [mín, máx]
            residential: ['#ffa646', '#ffa646', '#ffbf73', '#ffd9a0', '#ffc933', '#ff8040', '#b4f090', '#ff9a90'],
            office: ['#a4c4ff', '#dfe9ff', '#74b4ff', '#ffe6bd', '#8ff0cc', '#ffc266']
        },
        // Contornos LED. share: proporción de edificios altos que lo llevan, según dónde están
        outlines: {
            minHeight: 45, // m
            front: { sea: 60, avenue: 110 }, // frente: z mayor que `sea` o a menos de `avenue` m del eje
            share: { front: 0.28, city: 0.12, skyline: 0.35 },
            colors: ['#2fd6ff', '#3a7bff', '#ff3fa4', '#a24dff', '#ffb020', '#25ffa0', '#ff4a3a', '#f2f6ff'],
            styles: ['edges', 'edges', 'crown', 'crown', 'bands'], // aristas · solo cornisa · cada 5 plantas
            motions: ['still', 'still', 'still', 'breathe', 'climb', 'cycle']
        },

        /**
         * Tipologías de ventana (Fase 5), medidas en la referencia a color:
         * docs/METODOLOGIA_VENTANAS.md. floor y bay en metros; width y height como fracción
         * del módulo y del piso; lit = proporción de ventanas encendidas.
         *   type: 0 residencial · 1 balcones corridos · 2 oficinas en franja · 3 muro cortina
         *         4 pareadas (dos ventanas por habitación; `ground`: alto de la planta baja sin
         *           ventanas del shader, la viste DressingPlanner; asignación por masa: `mass.windows`)
         *         5 dos hojas correderas · 6 mirador · 7 balcón cerrado · 8 franjas verticales · 9 vivienda pública
         * Asignación: podio → commercial; corona → sin ventanas; torre → `windows` del edificio
         * hero o, si no, la que reparte WindowStyles según `styles`.
         */
        windows: {
            residential: { type: 0, floor: 3.0, bay: 2.4, width: 0.42, height: 0.45, lit: 0.13 },
            balcony: { type: 1, floor: 3.3, bay: 3.2, width: 0.32, height: 0.26, lit: 0.05 },
            office: { type: 2, floor: 3.4, bay: 3.0, width: 0.9, height: 0.5, lit: 0.25 },
            curtain: { type: 3, floor: 3.8, bay: 1.6, width: 0.94, height: 0.88, lit: 0.15 },
            commercial: { type: 0, floor: 4.5, bay: 4.0, width: 0.55, height: 0.4, lit: 0.12, storefront: true },
            paired: { type: 4, floor: 4.2, bay: 4.45, width: 0.6, height: 0.42, lit: 0.22, ground: 5 }, // podio de H01
            sliding: { type: 5, floor: 3.0, bay: 2.9, width: 0.62, height: 0.5, lit: 0.14 },
            bayWindow: { type: 6, floor: 3.0, bay: 3.4, width: 0.56, height: 0.48, lit: 0.13 },
            enclosed: { type: 7, floor: 3.1, bay: 3.8, width: 0.94, height: 0.46, lit: 0.12 },
            fins: { type: 8, floor: 3.8, bay: 2.2, width: 0.58, height: 0.9, lit: 0.18 },
            publicHousing: { type: 9, floor: 2.8, bay: 2.0, width: 0.44, height: 0.4, lit: 0.17 }
        },
        // Qué tipologías puede llevar un edificio procedural (WindowStyles evita que dos vecinos repitan)
        styles: {
            lowRise: 40, // m: por debajo, bloque viejo
            low: ['enclosed', 'sliding', 'residential', 'balcony'],
            high: ['sliding', 'bayWindow', 'publicHousing', 'residential', 'enclosed', 'balcony'],
            office: ['office', 'curtain', 'fins']
        },
        bayVariation: 0.12, // el ancho del módulo cambia hasta ±12 % entre edificios
        frames: ['#8f959b', '#d8d5cc', '#3a3027', '#2b2e31', '#33463c'] // aluminio, blanco, bronce, negro, verde. El primero, el de los edificios a mano
    }
}

export default config
