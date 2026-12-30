// ── Ventanas procedurales · después de <map_fragment> ────────────────
// El albedo de la pared (color por instancia) se modula: relieve, marcos, cortinas y vidrio oscuro.
gFacade = computeFacade(inverseTransformDirection(normalize(vViewPosition), viewMatrix));
vec3 glass = diffuseColor.rgb * 0.32 + vec3(0.004, 0.006, 0.01); // vidrio apagado: oscuro y frío
glass = mix(glass, vec3(0.3, 0.28, 0.25), 0.7 * gFacade.curtain); // la tela sí refleja la luz de la calle
vec3 facadeWall = mix(diffuseColor.rgb * gFacade.shade, gFacade.frameColor, clamp(gFacade.frame, 0.0, 1.0));
diffuseColor.rgb = mix(facadeWall, glass, gFacade.mask);
