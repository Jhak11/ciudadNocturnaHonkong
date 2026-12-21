/**
 * Configuración global de la escena.
 *
 * Convenciones:
 *   - 1 unidad = 1 metro
 *   - Eje Y hacia arriba
 *   - Origen (0, 0, 0) en el centro de la avenida principal
 *   - La avenida avanza hacia -Z (hacia el fondo de la imagen)
 *
 * Ningún número "mágico" debería vivir dentro de las clases: si es un
 * valor que se quiere ajustar, va aquí (y se expone en la GUI).
 */
const config = {
    renderer: {
        clearColor: '#1b1f24',
        antialias: true
    },

    camera: {
        fov: 45, // apertura vertical en grados
        near: 0.5, // no usar 0.0001: se pierde precisión en el depth buffer
        far: 3000,
        // Presets: posición de la cámara y punto al que mira (target)
        presets: {
            inicial: { position: [6, 4, 8], target: [0, 0, 0] }
        },
        defaultPreset: 'inicial'
    }
}

export default config
