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
        bollard: [0.3, 0.3],
        bin: [0.6, 0.6],
        bench: [1.9, 0.6],
        planter: [1.3, 0.7],
        signalPole: [0.4, 0.4],
        keepLeft: [0.5, 0.5]
    },

    // Zonas sin mobiliario alrededor de los pies de las entidades (radio en m)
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
    }
}

export default streetscape
