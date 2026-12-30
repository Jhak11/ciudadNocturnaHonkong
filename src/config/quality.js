/**
 * Calidad gráfica: cuánto trabajo se le pide a la GPU. `alta` es la imagen de diseño; las otras bajan lo
 * que más cuesta por píxel sin cambiar la escena.
 *   maxPixelRatio  tope de píxeles físicos por píxel CSS     scale     fracción de esa resolución
 *   samples        muestras de MSAA (bordes suaves)          reflection  fracción del reflejo del mar
 *   shadowMap      lado del mapa de sombras (0: sin sombras) droneShadows  sombras de los focos de los drones
 *   shops          m hasta los que se dibujan las tiendas de toda la ciudad; más lejos las pinta el shader
 *   facades, roofs  ídem para balcones, miradores y aires, y para las azoteas
 *   interiors      habitaciones tras las ventanas encendidas, de cerca
 */
export const levels = {
    alta: { label: 'Alta', maxPixelRatio: 2, scale: 1, samples: 4, shadowMap: 2048, droneShadows: true, reflection: 1, shops: 250, facades: 160, roofs: 380, interiors: true },
    media: { label: 'Media', maxPixelRatio: 1, scale: 1, samples: 2, shadowMap: 1024, droneShadows: true, reflection: 0.7, shops: 160, facades: 110, roofs: 260, interiors: false },
    baja: { label: 'Baja', maxPixelRatio: 1, scale: 0.7, samples: 0, shadowMap: 0, droneShadows: false, reflection: 0.5, shops: 90, facades: 60, roofs: 150, interiors: false }
}

const KEY = 'calidad'

/** La elegida la última vez en este navegador; `alta` si no hay o si no se puede leer. */
export function savedQuality() {
    try {
        const name = localStorage.getItem(KEY)
        return Object.hasOwn(levels, name) ? name : 'alta'
    } catch {
        return 'alta'
    }
}

export function saveQuality(name) {
    try {
        localStorage.setItem(KEY, name)
    } catch {
        // navegación privada: la elección dura lo que la visita
    }
}
