// ── Neón · después de <map_fragment> ───────────────────────────────
#ifdef USE_MAP
    diffuseColor.rgb *= neonFlicker(vMapUv) * uEnergy;
#endif
