// ── Ventanas procedurales · después de <begin_vertex> ────────────────
// La geometría es la caja unitaria compartida: la escala de cada masa está en su instanceMatrix.
// La longitud de cada columna de la matriz es la escala en ese eje. Multiplicando la posición
// local por la escala se obtienen METROS: las ventanas miden lo mismo en una masa de 10 m que
// en una de 200 m (con UV de 0 a 1 se estirarían con la caja).
#ifdef USE_INSTANCING
    vFacadeSize = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
#else
    vFacadeSize = vec3(1.0);
#endif
vFacadePosition = position * vFacadeSize;
vFacadeNormal = normal;
vWindow = aWindow;
vWindowStyle = aWindowStyle;
