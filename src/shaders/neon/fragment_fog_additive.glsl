// ── Neón aditivo · sustituye a <fog_fragment> ──────────────────────
// Con mezcla ADITIVA el color se suma a lo que hay detrás. La niebla estándar mezcla hacia el
// color de la niebla: sumaría niebla extra y el letrero lejano se vería como un rectángulo
// claro. Una luz que se aleja en la niebla se APAGA: se multiplica por (1 − factor).
#ifdef USE_FOG
    #ifdef FOG_EXP2
        float neonFog = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
    #else
        float neonFog = smoothstep(fogNear, fogFar, vFogDepth);
    #endif
    gl_FragColor.rgb *= 1.0 - neonFog;
#endif
