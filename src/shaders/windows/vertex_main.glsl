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
vWindowLight = aWindowLight;
vOutline = aOutline;
#ifdef USE_INSTANCING
    // Apagón: la onda alcanza a cada masa según su distancia; la semilla rompe el borde del círculo
    if (uBlackout.z > 0.0 && distance(instanceMatrix[3].xz, uBlackout.xy) + 90.0 * fract(aWindow.w * 7.13) < uBlackout.z) {
        vWindow.z = 0.0;
        vOutline.w = 0.0;
        if (abs(mod(vWindowStyle.z, 10.0) - 4.0) > 0.5) vWindowStyle.w = 0.0; // en las pareadas, w es el alto de la planta baja
    }
#endif
