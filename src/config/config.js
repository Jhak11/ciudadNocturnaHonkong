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
            avenida: { position: [0, 7, -95], target: [0, 5, -500], fov: 50 } // a ras de calle, delante del robot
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
        // Modo "masas": un tono por tipo de masa (regla de las 3 masas)
        roles: { podium: '#c4b48a', body: '#9297a0', tower: '#9297a0', crown: '#62676f', spire: '#62676f' },
        // Modo "zonas": un tono por zona de profundidad
        zones: { hero: '#d9a441', mid: '#8d939b', skyline: '#5f6e80' },
        jaeger: '#3d7bd6',
        kaiju: '#d6603d'
    }
}

export default config
