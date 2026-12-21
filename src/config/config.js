/**
 * Configuración del motor y de las herramientas.
 *
 * Convenciones de la escena:
 *   - 1 unidad = 1 metro (medidas en config/measurements.js)
 *   - Eje Y hacia arriba
 *   - Eje de la avenida principal: x = 0, avanzando hacia -Z
 *   - z = 0: calle transversal donde está el robot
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
            // Camera match de la referencia (docs/METODOLOGIA_GREYBOX.md, paso 3)
            hero: { position: [3.6, 31, 162], target: [-75.6, 44.9, 35.4], fov: 45 },
            aerea: { position: [420, 650, 520], target: [-40, 0, -250], fov: 45 },
            planta: { position: [-60, 1400, -300], target: [-60, 0, -301], fov: 45 },
            peaton: { position: [-6, 1.7, 30], target: [-32, 25, -20], fov: 60 }
        },
        defaultPreset: 'hero'
    },

    // Imagen de referencia para el overlay (utils/ReferenceOverlay.js)
    reference: {
        image: '/reference/reference.jpg',
        size: { width: 1599, height: 899 },
        horizonY: 550, // medido en la imagen
        vanishingPoint: [1465, 545] // punto de fuga de la avenida
    },

    // Colores del greybox: dos modos para validar la composición
    greybox: {
        ground: '#4a4e54',
        sidewalk: '#7b7f85',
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
