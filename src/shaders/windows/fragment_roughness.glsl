// ── Ventanas procedurales · después de <roughnessmap_fragment> ───────
// El vidrio es liso: brillos especulares nítidos (y reflejos cuando haya environment map, Fase 6)
roughnessFactor = mix(roughnessFactor, 0.12, gFacade.mask);
