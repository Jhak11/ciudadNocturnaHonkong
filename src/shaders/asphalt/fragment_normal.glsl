// ── Asfalto mojado · después de <normal_fragment_maps> ──────────────
// Normal procedural: se inclina según la pendiente del grano (solo en caras horizontales).
// El agua del charco es plana: ahí no hay relieve. Lejos, el grano mide menos de un píxel
// y produciría brillos que parpadean ("specular aliasing"): se desvanece con fwidth.
vec3 worldNormal = inverseTransformDirection(normal, viewMatrix);
if (worldNormal.y > 0.9) {
    float footprint = length(fwidth(vWetPosition.xz)) * GRAIN; // celdas del grano por píxel
    // En seco el grano no produce brillos visibles: el relieve depende de la humedad
    float bump = uBumpStrength * gWet * (1.0 - gPuddle) * (1.0 - smoothstep(0.4, 1.2, footprint));
    vec2 slope = asphaltSlope(vWetPosition.xz) * bump;
    // Ondas de lluvia: solo en el agua (charcos) y solo cerca (lejos son menores que un píxel)
    float rippleFade = gPuddle * uRipples * (1.0 - smoothstep(0.02, 0.06, length(fwidth(vWetPosition.xz))));
    if (rippleFade > 0.0) slope += rippleSlope(vWetPosition.xz) * 0.25 * rippleFade;
    vec3 bumped = normalize(vec3(-slope.x, 1.0, -slope.y));
    normal = normalize((viewMatrix * vec4(bumped, 0.0)).xyz); // de mundo a espacio de vista
}
