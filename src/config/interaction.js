/**
 * Datos de la interacción (docs/PLAN_INTERACCION_UI.md): vistas, climas y textos.
 *
 * Clima: valores que Atmosphere interpola. `lluvia` es el look calibrado de config.looks.noche; los
 * demás se definen respecto a él.
 *   rain       fracción de las gotas        streak     largo de la estría (m)   drops   brillo
 *   wind       m/s en x, z                  ripples    ondas en charcos y mar   wet     suelo mojado
 *   fog        densidad de la niebla        haze       cuánto tapa la niebla el cielo
 *   cover      cobertura de nubes           clouds     su opacidad
 *   swell, chop, foam   mar                 bolts      segundos medios entre relámpagos (0: ninguno)
 */
const lluvia = { rain: 1, streak: 0.45, drops: 1, fall: 9, windX: 1.2, windZ: -0.6, ripples: 1, wet: 1, fog: 0.0012, haze: 0, cover: 0.62, clouds: 0.85, swell: 1, chop: 0.11, foam: 1, bolts: 0 }

export default {
    weather: {
        lluvia: { label: 'Lluvia', values: lluvia },
        llovizna: { label: 'Llovizna', values: { ...lluvia, rain: 0.35, streak: 0.25, drops: 0.75, fall: 6, windX: 0.4, windZ: -0.2, ripples: 0.4, wet: 0.85, fog: 0.0016, haze: 0.12, swell: 0.6, chop: 0.08, foam: 0.6 } },
        tormenta: { label: 'Tormenta', values: { ...lluvia, streak: 0.8, drops: 1.7, fall: 12, windX: 6, windZ: -3, ripples: 1.6, fog: 0.0018, haze: 0.2, cover: 0.82, clouds: 1, swell: 2, chop: 0.18, foam: 1.6, bolts: 9 } },
        niebla: { label: 'Niebla', values: { ...lluvia, rain: 0, windX: 0.3, windZ: 0, ripples: 0, wet: 0.7, fog: 0.0062, haze: 0.95, swell: 0.4, chop: 0.05, foam: 0.4 } },
        despejado: { label: 'Despejado', values: { ...lluvia, rain: 0, windX: 0.6, windZ: -0.3, ripples: 0, wet: 0.25, fog: 0.0006, cover: 0.16, clouds: 0.6, swell: 0.5, chop: 0.07, foam: 0.5 } }
    },
    transition: 3, // s entre climas

    // «Ver sin…»: qué se pierde al quitar cada técnica. `how` explica cómo está hecha
    effects: {
        reflections: { label: 'Reflejos', how: 'La calle refleja un cubemap de la ciudad; el mar, la escena vuelta a dibujar del revés' },
        bloom: { label: 'Bloom', how: 'Post-procesado: lo que pasa del umbral de brillo se desenfoca y se suma' },
        rain: { label: 'Lluvia', how: '24 000 gotas instanciadas que se mueven en el vertex shader, y sus ondas en el agua' },
        fog: { label: 'Niebla', how: 'Exponencial: cada píxel se mezcla con el color del horizonte según su distancia' }
    },

    // Barra de vistas, en el orden de las teclas 1–9 (nombres de config.camera.presets)
    views: [
        { preset: 'hero', label: 'Principal' },
        { preset: 'avenida', label: 'Avenida' },
        { preset: 'pelea', label: 'Pelea' },
        { preset: 'mar', label: 'Mar' },
        { preset: 'puerto', label: 'Puerto' },
        { preset: 'paseo', label: 'Noria' },
        { preset: 'mercado', label: 'Mercado' },
        { preset: 'refugio', label: 'Refugio' },
        { preset: 'aerea', label: 'Aérea' }
    ],

    // Minimapa del frustum culling (tecla V). bounds: [x0, z0, x1, z1] en metros; rate: veces por segundo
    cullingMap: {
        bounds: [-920, -1130, 920, 560],
        width: 264, // px
        rate: 10,
        colors: {
            sea: '#0d1a24', land: '#20242b', building: '#3b424d', cone: 'rgba(255, 181, 71, 0.13)', camera: '#ffb547',
            drawn: '#4fe08c', far: '#ffcf5a', outside: '#ff5f57'
        }
    },

    modes: {
        orbita: { label: 'Órbita', help: 'Arrastra: girar · Rueda: acercar · Botón derecho: desplazar · Doble clic: enfocar · Clic en un dron: seguirlo' },
        vuelo: { label: 'Vuelo', key: 'F', help: 'Ratón: mirar · WASD: moverse · E/Q: subir y bajar · Shift: ×4 · Rueda: velocidad · Esc: soltar el ratón' },
        caminar: { label: 'A pie', key: 'P', help: 'Ratón: mirar · WASD: caminar · Shift: correr · Espacio: saltar · C: agacharse · L: linterna · Esc: soltar el ratón' },
        piloto: { label: 'Jaeger', key: 'C', help: 'W: avanzar hacia donde miras · A, S, D: girar hacia ese lado · Ratón: mirar · Shift: correr · Rueda: acercar · C: soltar al Jaeger' },
        dron: { label: 'Dron', key: 'N', help: 'La cámara sigue al dron · N: siguiente dron · Esc: volver a la órbita' }
    },

    // Música de la llegada del Jaeger (en public/). `level`: volumen inicial de su control
    music: { path: '/audio/entrada.mp3', level: 0.55 },

    // Combate: dónde se encuentran (sobre la avenida) y ritmo
    combat: {
        approach: 12, // s hasta encontrarse
        retreat: 12,
        round: 5.2, // s por intercambio de golpes
        // El Jaeger da cuatro pasos justos (4 × 19.3 m) en la dirección a la que mira: así no patina
        clash: { jaeger: [-4.2, 0, 27.8], kaiju: [-12, 0, 116] }, // el Kaiju espera en su sitio
        start: { jaeger: 0, kaiju: 0 } // fracción del avance en la que sale cada uno
    }
}
