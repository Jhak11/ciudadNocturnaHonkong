// ── Asfalto mojado · después de <begin_vertex> ──────────────────────
// Posición de mundo calculada aquí (Three.js solo la calcula con ciertos mapas activos).
vec4 wetWorld = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
    wetWorld = instanceMatrix * wetWorld;
#endif
vWetPosition = (modelMatrix * wetWorld).xyz;
