// ── Ventanas procedurales · al final del fragment shader ─────────────
// Vistas de depuración: se ve cada paso del shader por separado.
if (uWindowDebug == 1) {        // celdas: fract en rojo/verde, cada celda con su tono
    vec2 id = floor(gFacade.cell);
    gl_FragColor = vec4(fract(gFacade.cell), random(id) * 0.6, 1.0);
} else if (uWindowDebug == 2) { // máscara: blanco = vidrio
    gl_FragColor = vec4(vec3(gFacade.mask), 1.0);
} else if (uWindowDebug == 3) { // encendidas
    gl_FragColor = vec4(vec3(gFacade.lit * gFacade.mask), 1.0);
} else if (uWindowDebug == 4) { // filtrado: rojo = se usa el valor medio (celda < ~1.5 px)
    gl_FragColor = vec4(gFacade.far, 0.15, 1.0 - gFacade.far, 1.0);
}
