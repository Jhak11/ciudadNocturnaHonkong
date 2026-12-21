/**
 * tools/camera-match.mjs — reconstrucción de la planta por proyección inversa.
 *
 * Con una cámara definida por (altura, yaw, pitch, FOV) se lanza un rayo desde
 * cada píxel de la referencia y se intersecta con el plano del suelo (y = 0):
 * así se obtiene la posición en metros de bordillos, fachadas y cruces.
 * Para alturas: dado un punto del suelo y el píxel de su techo, se resuelve la altura.
 *
 * Uso: node tools/camera-match.mjs
 */
import * as THREE from 'three'

export function makeCamera({ position, yawDeg, pitchDeg, fov, width, height }) {
    const camera = new THREE.PerspectiveCamera(fov, width / height, 0.5, 5000)
    const yaw = THREE.MathUtils.degToRad(yawDeg) // positivo = girar a la izquierda (hacia -X)
    const pitch = THREE.MathUtils.degToRad(pitchDeg) // positivo = mirar hacia arriba
    const dir = new THREE.Vector3(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch))
    camera.position.set(...position)
    camera.lookAt(camera.position.clone().add(dir.multiplyScalar(100)))
    camera.updateMatrixWorld()
    camera.userData.size = { width, height }
    return camera
}

/** Píxel → punto del plano horizontal y = planeY. */
export function pixelToGround(camera, [px, py], planeY = 0) {
    const { width, height } = camera.userData.size
    const ndc = new THREE.Vector2((px / width) * 2 - 1, 1 - (py / height) * 2)
    const ray = new THREE.Raycaster()
    ray.setFromCamera(ndc, camera)
    const hit = new THREE.Vector3()
    return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -planeY), hit) ? hit : null
}

/** Altura del punto (x, ?, z) que se proyecta en la fila py (búsqueda binaria). */
export function heightAt(camera, x, z, py) {
    const { height } = camera.userData.size
    let lo = 0, hi = 1000
    for (let i = 0; i < 60; i++) {
        const mid = (lo + hi) / 2
        const p = new THREE.Vector3(x, mid, z).project(camera)
        const y = ((1 - p.y) / 2) * height
        if (y > py) lo = mid; else hi = mid // más alto → menor y en pantalla
    }
    return (lo + hi) / 2
}

// ── Lecturas sobre public/reference/greybox.jpg (1309 × 736) ───────────
if (process.argv[1]?.endsWith('camera-match.mjs')) {
    // Cámara hero final: altura 22 m (decisión de escala, ver docs/METODOLOGIA_GREYBOX.md, paso 3c)
    const cam = makeCamera({ position: [17.2, 22, 85], yawDeg: 31.3, pitchDeg: 6.55, fov: 45, width: 1309, height: 736 })
    const f = (v) => `(${v.x.toFixed(1)}, ${v.z.toFixed(1)})`
    const points = {
        'Fachada podio a la avenida (abajo izq.)': [760, 645],
        'Fachada podio a la avenida (abajo der.)': [840, 605],
        'Esquina frontal izquierda del podio': [600, 640],
        'Bordillo derecho avenida (cerca)': [1255, 700],
        'Bordillo derecho avenida (lejos)': [1215, 560],
        'Barrera mediana (cerca)': [1000, 615],
        'Barrera mediana (lejos)': [1100, 535],
        'Parada del tranvía (cerca)': [1125, 665],
        'Parada del tranvía (lejos)': [1140, 585],
        'Paso de cebra der. (centro)': [1150, 650],
        'Cruce en X (centro)': [700, 695],
        'Base torre bandas (izq.)': [430, 700],
        'Base torre bandas (der.)': [560, 690],
        'Pies del robot (imagen original, reescalada)': [974, 626]
    }
    for (const [name, px] of Object.entries(points)) console.log(name.padEnd(42), f(pixelToGround(cam, px)))
}
