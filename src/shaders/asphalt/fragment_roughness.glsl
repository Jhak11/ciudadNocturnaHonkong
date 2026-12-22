// ── Asfalto mojado · después de <roughnessmap_fragment> ─────────────
// Rugosidad baja = reflejo nítido. Mojado: película de agua en el grano; charco: espejo.
roughnessFactor = mix(roughnessFactor, 0.2, gWet);
roughnessFactor = mix(roughnessFactor, 0.05, gPuddle);
