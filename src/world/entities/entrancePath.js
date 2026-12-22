/**
 * Dónde está el cuerpo tras `phase` pasos de su llegada → [x, z]. Datos puros: lo usan Entrance (moverlo),
 * StreetscapePlanner (dejar libres las pisadas) y tools/stage-report.mjs (comprobar que no roza nada).
 *
 * Viene por `lane` (metros hacia +x respecto a su sitio), donde la avenida es más estrecha, y se
 * desvía en los últimos `merge` pasos.
 */
export default function entrancePath({ position, step, entrance }, phase) {
    const left = entrance.steps - phase
    const t = Math.min(1, left / entrance.merge)
    return [position[0] + entrance.lane * t * t * (3 - 2 * t), position[2] - left * step]
}
