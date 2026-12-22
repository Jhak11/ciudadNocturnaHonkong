// ── Ventanas procedurales · declaraciones del fragment shader ────────
#include ../includes/random.glsl

uniform float uWindowsEnabled;  // 0 en el look greybox
uniform float uWindowIntensity; // brillo de una ventana encendida (lineal, HDR: > 1 alimenta el bloom)
uniform float uWindowLitScale;  // multiplica la proporción encendida (de madrugada / primera hora)
uniform float uTime;            // segundos: las ventanas se encienden y apagan poco a poco
uniform int uWindowDebug;       // 0 final · 1 celdas · 2 máscara · 3 encendidas · 4 filtrado por distancia
uniform vec3 uWarm;             // incandescente / LED cálido (viviendas)
uniform vec3 uCool;             // fluorescente / LED frío (oficinas)

varying vec3 vFacadePosition;
flat varying vec3 vFacadeNormal;
flat varying vec3 vFacadeSize;
flat varying vec4 vWindow;
flat varying vec4 vWindowStyle;

struct Facade {
    float mask;     // 0 pared · 1 vidrio (con antialiasing en el borde)
    vec3 emission;  // luz emitida por la ventana
    float shade;    // multiplicador del albedo de la pared (bandas de balcón, huecos)
    vec2 cell;      // coordenadas en celdas (depuración)
    float far;      // 0 cerca · 1 la celda ocupa menos de ~1.5 píxeles (depuración)
    float lit;      // 0/1 (depuración)
};
Facade gFacade;

// Rectángulo con bordes suavizados: `aa` es el ancho de un píxel en unidades de celda.
// smoothstep sobre ±aa da un borde de 1 píxel → sin dientes de sierra.
float windowBox(vec2 f, vec2 center, vec2 halfSize, vec2 aa) {
    vec2 d = abs(f - center) - halfSize;
    vec2 m = 1.0 - smoothstep(-aa, aa, d);
    return m.x * m.y;
}

Facade computeFacade() {
    Facade F;
    F.mask = 0.0; F.emission = vec3(0.0); F.shade = 1.0; F.cell = vec2(0.0); F.far = 0.0; F.lit = 0.0;

    float floorHeight = vWindow.x;
    // La normal llega INTERPOLADA: en una cara plana vale 0.99999 en un píxel y 1.0 en otro.
    // Para usarla en un hash (muy sensible a su entrada) hay que redondearla a ±1 / 0.
    vec3 normal = floor(vFacadeNormal + 0.5);
    // Sin ventanas: techos y suelos (normal vertical) y masas sin piso (coronas)
    if (uWindowsEnabled < 0.5 || floorHeight <= 0.0 || abs(normal.y) > 0.5) return F;

    // 1 · Coordenadas de fachada (m) → celdas. Se redondea el número de módulos y pisos
    //     para que cada cara tenga un número ENTERO de ventanas (ninguna cortada en las esquinas).
    bool alongZ = abs(normal.x) > 0.5;
    float faceWidth = alongZ ? vFacadeSize.z : vFacadeSize.x;
    float u = (alongZ ? vFacadePosition.z : vFacadePosition.x) + faceWidth * 0.5;
    float bays = max(1.0, floor(faceWidth / vWindow.y + 0.5));
    float type = vWindowStyle.z;
    // Tipología 4 (pareadas): la planta baja (vWindowStyle.w, en m) no lleva ventanas del shader
    // (la visten los escaparates de DressingPlanner) y los pisos tienen su alto EXACTO: lo que sobra
    // arriba es el antepecho del rótulo de cornisa
    bool paired = type > 3.5;
    float ground = paired ? vWindowStyle.w : 0.0;
    float floors = paired ? max(1.0, floor((vFacadeSize.y - ground) / floorHeight + 0.01))
                          : max(1.0, floor(vFacadeSize.y / floorHeight + 0.5));
    vec2 cell = paired ? vec2(u / faceWidth * bays, (vFacadePosition.y - ground) / floorHeight)
                       : vec2(u / faceWidth * bays, vFacadePosition.y / vFacadeSize.y * floors);
    bool outside = paired && (cell.y < 0.0 || cell.y >= floors);
    vec2 id = floor(cell);
    vec2 f = fract(cell);
    F.cell = cell;

    // 2 · Antialiasing. fwidth = cuánto cambia `cell` entre píxeles vecinos (celdas por píxel).
    //     Cerca: borde de 1 píxel. Lejos (la celda ocupa < ~1.5 px): el dibujo produciría
    //     moiré, así que se sustituye por su VALOR MEDIO (lo que hace un mipmap con una textura).
    vec2 aa = fwidth(cell);
    float far = smoothstep(0.35, 0.8, max(aa.x, aa.y));
    F.far = far;

    vec2 size = vWindowStyle.xy;
    float faceSalt = dot(normal, vec3(17.0, 0.0, 59.0)) + vWindow.w; // cada cara, su azar

    // 3 · Máscara según la tipología (medidas en docs/METODOLOGIA_VENTANAS.md)
    float mask;
    float coverage; // fracción media de vidrio de la celda (para el filtrado lejano)
    float shade = 1.0;
    float shadeMean = 1.0;
    if (type < 0.5) {             // 0 · residencial: ventanas sueltas
        mask = windowBox(f, vec2(0.5, 0.55), size * 0.5, aa);
        coverage = size.x * size.y;
    } else if (type < 1.5) {      // 1 · balcones corridos: losa clara y hueco oscuro con ventanas
        float slab = 1.0 - smoothstep(0.32 - aa.y, 0.32 + aa.y, f.y);
        shade = mix(0.62, 1.15, slab);
        shadeMean = mix(0.62, 1.15, 0.32);
        mask = windowBox(f, vec2(0.5, 0.64), size * 0.5, aa);
        coverage = size.x * size.y;
    } else if (type < 2.5) {      // 2 · oficinas: ventanas en franja
        mask = windowBox(f, vec2(0.5, 0.55), size * 0.5, aa);
        coverage = size.x * size.y;
    } else if (type < 3.5) {      // 3 · muro cortina: casi todo vidrio, montantes finos
        mask = windowBox(f, vec2(0.5), size * 0.5, aa);
        coverage = size.x * size.y;
    } else {                      // 4 · pareadas: dos ventanas por habitación (misma celda, misma luz)
        float gap = 0.07;                     // montante entre las dos (fracción del módulo)
        float w = (size.x - gap) * 0.5;       // ancho de cada ventana
        float offset = (gap + w) * 0.5;
        mask = windowBox(f, vec2(0.5 - offset, 0.5), vec2(w * 0.5, size.y * 0.5), aa)
             + windowBox(f, vec2(0.5 + offset, 0.5), vec2(w * 0.5, size.y * 0.5), aa);
        coverage = 2.0 * w * size.y;
        // Revestimiento en bandas horizontales de 0.7 m; de lejos, su valor medio
        float s = vFacadePosition.y / 0.7;
        float sw = fwidth(s);
        shade = mix(mix(0.86, 1.06, smoothstep(0.5 - sw, 0.5 + sw, fract(s))), 0.96, smoothstep(0.3, 0.6, sw));
        shadeMean = 0.96;
        if (outside) { mask = 0.0; coverage = 0.0; }
    }

    // 4 · ¿Encendida? Cada ventana tira su dado (hash de su celda). El dado se vuelve a tirar
    //     cada ~45 s, y cada ventana en un momento distinto: la ciudad "vive" sin parpadear.
    float r = random(id + faceSalt);
    float epoch = floor(uTime / 45.0 + r * 13.0);
    float roll = random(id * 1.37 + vec2(epoch, faceSalt));
    if (type > 1.5 && type < 2.5) roll = mix(roll, random(vec2(id.y, faceSalt)), 0.65); // oficinas: por plantas
    float litRatio = clamp(vWindow.z * uWindowLitScale, 0.0, 1.0);

    // Escaparates: la planta baja de un podio comercial, casi siempre encendida
    bool storefront = !paired && vWindowStyle.w > 0.5 && id.y < 0.5;
    if (storefront) {
        mask = windowBox(f, vec2(0.5, 0.4), vec2(0.46, 0.34), aa);
        coverage = 0.92 * 0.68;
        litRatio = 0.85;
    }
    float lit = step(roll, litRatio);
    F.lit = lit;

    // 5 · Color e intensidad: cálida o fría, y cada ventana con su brillo
    float coolChance = type > 1.5 ? 0.6 : 0.15;
    vec3 tint = mix(uWarm, uCool, step(1.0 - coolChance, random(id + faceSalt + 3.1)));
    float level = 0.45 + 0.9 * random(id + faceSalt + 7.7);
    vec3 emission = lit * tint * level;
    vec3 emissionMean = litRatio * mix(uWarm, uCool, coolChance) * 0.9;

    // 6 · Mezcla cerca/lejos
    F.mask = mix(mask, coverage, far);
    F.shade = mix(shade, shadeMean, far);
    F.emission = mix(emission * mask, emissionMean * coverage, far) * uWindowIntensity;
    return F;
}
