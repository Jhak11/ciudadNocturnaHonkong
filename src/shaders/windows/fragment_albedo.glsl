// ── Ventanas procedurales · después de <map_fragment> ────────────────
// El albedo de la pared (color por instancia) se modula: bandas de balcón y vidrio oscuro.
gFacade = computeFacade();
vec3 glass = diffuseColor.rgb * 0.32 + vec3(0.004, 0.006, 0.01); // vidrio apagado: oscuro y frío
diffuseColor.rgb = mix(diffuseColor.rgb * gFacade.shade, glass, gFacade.mask);
