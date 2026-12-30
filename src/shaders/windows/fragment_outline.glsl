// ── Contorno LED de los edificios ──────────────────────────────────
// Una línea de luz a menos de unos centímetros del borde de cada cara. No hay geometría: la posición
// del fragmento en metros ya dice a qué distancia está del borde.
uniform float uOutlinesEnabled;  // botón «Luces de contorno»: 0 = la ciudad sin ellas
uniform float uOutlineEnergy;    // según la hora
uniform float uOutlineIntensity;
flat varying vec4 vOutline;      // color · modo: estilo (1 aristas, 2 cornisa, 3 plantas) + 10 × movimiento

// Al menos ~1 píxel de ancho: de lejos no parpadea ni desaparece
float ledLine(float distanceToEdge, float pixel) {
    float width = max(0.3, pixel * 0.8);
    return 1.0 - smoothstep(width, width + pixel, distanceToEdge);
}

vec3 buildingOutline() {
    vec3 pixel = fwidth(vFacadePosition); // fuera de los if: las derivadas lo exigen
    float energy = uOutlineEnergy * uOutlineIntensity * uOutlinesEnabled * uWindowsEnabled;
    vec3 normal = floor(vFacadeNormal + 0.5);
    if (vOutline.w < 0.5 || energy <= 0.0 || normal.y < -0.5) return vec3(0.0);

    float style = mod(vOutline.w, 10.0);
    float motion = floor(vOutline.w / 10.0 + 0.01);
    vec3 toEdge = vec3(vFacadeSize.x * 0.5 - abs(vFacadePosition.x), vFacadeSize.y - vFacadePosition.y, vFacadeSize.z * 0.5 - abs(vFacadePosition.z));
    float light;
    if (normal.y > 0.5) { // azotea: su perímetro
        light = max(ledLine(toEdge.x, pixel.x), ledLine(toEdge.z, pixel.z));
    } else {
        light = ledLine(toEdge.y, pixel.y);
        bool alongZ = abs(normal.x) > 0.5;
        if (style < 1.5 || style > 2.5) light = max(light, alongZ ? ledLine(toEdge.z, pixel.z) : ledLine(toEdge.x, pixel.x));
        if (style > 2.5) {
            float gap = vWindow.x > 0.0 ? vWindow.x * 5.0 : 16.0; // una línea cada 5 plantas
            float t = mod(toEdge.y, gap);
            float bands = ledLine(min(t, gap - t), pixel.y);
            light = max(light, 0.6 * bands * (1.0 - smoothstep(0.1, 0.3, pixel.y / gap)));
        }
    }

    vec3 color = vOutline.rgb;
    float seed = vWindow.w;
    if (motion > 2.5) color = mix(color, color.gbr, 0.5 + 0.5 * sin(uTime * 0.25 + seed));                // cambia de color
    else if (motion > 1.5) {                                                                              // una onda sube
        float wave = fract(vFacadePosition.y / vFacadeSize.y - uTime * 0.07 + seed * 0.137);
        light *= 0.25 + 0.95 * smoothstep(0.6, 1.0, wave);
    } else if (motion > 0.5) light *= 0.6 + 0.4 * sin(uTime * 0.7 + seed);                                // respira
    return color * light * energy;
}
