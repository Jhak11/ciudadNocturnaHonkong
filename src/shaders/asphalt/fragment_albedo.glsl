// ── Asfalto mojado · después de <map_fragment> ──────────────────────
// Máscaras: mojado (toda la superficie) y charco (fBm por encima de un umbral)
gWet = clamp(uWetness * uWetAmount, 0.0, 1.0);
float h = fbm(vWetPosition.xz * uPuddleScale);
float threshold = mix(0.78, 0.38, uPuddleAmount);
// Borde ancho: alrededor del charco la película de agua adelgaza poco a poco (sin manchas recortadas)
gPuddle = uWetness * smoothstep(threshold, threshold + 0.14, h) * step(0.001, uPuddleAmount);

// Una superficie mojada se OSCURECE: el agua llena los poros y la luz que entra rebota dentro
// y se absorbe en vez de salir difusa. En el charco casi todo es reflejo especular.
diffuseColor.rgb *= mix(1.0, 0.55, gWet);
diffuseColor.rgb *= mix(1.0, 0.35, gPuddle);
