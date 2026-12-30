// ── Ventanas procedurales · declaraciones del fragment shader ────────
#include ../includes/random.glsl
#include ../includes/sky.glsl

uniform float uWindowsEnabled;  // 0 en el look greybox
uniform float uGlassReflection; // escala del cielo reflejado en el vidrio
uniform float uWindowIntensity; // brillo de una ventana encendida (lineal, HDR: > 1 alimenta el bloom)
uniform float uWindowLitScale;  // multiplica la proporción encendida (de madrugada / primera hora)
uniform float uTime;            // segundos: las ventanas se encienden y apagan poco a poco
uniform vec3 uWindowFrames[WINDOW_FRAMES]; // colores de marco (config.facades.frames)
uniform int uWindowDebug;       // 0 final · 1 celdas · 2 máscara · 3 encendidas · 4 filtrado por distancia

varying vec3 vFacadePosition;
flat varying vec3 vFacadeNormal;
flat varying vec3 vFacadeSize;
flat varying vec4 vWindow;
flat varying vec4 vWindowStyle;
flat varying vec4 vWindowLight;  // rgb: color propio del edificio · a: su brillo
#include ./fragment_outline.glsl
#include ./fragment_shapes.glsl
#include ./fragment_interior.glsl

struct Facade {
    float mask;     // 0 pared · 1 vidrio (con antialiasing en el borde)
    vec3 emission;  // luz emitida por la ventana
    float frame;    // 0–1: marco y montantes
    vec3 frameColor;
    float curtain;  // 0–1: cortina o estor sobre el vidrio
    float recess;   // 0–1: sombra del dintel sobre el vidrio
    float shade;    // multiplicador del albedo de la pared (bandas de balcón, huecos)
    vec2 cell;      // coordenadas en celdas (depuración)
    float far;      // 0 cerca · 1 la celda ocupa menos de ~1.5 píxeles (depuración)
    float lit;      // 0/1 (depuración)
};
Facade gFacade;

// Tipología y marco viajan juntos en un solo número: tipo + 10 × marco (BuildingInstances)
float windowType() { return mod(vWindowStyle.z, 10.0); }

// Cielo reflejado en el vidrio. Un vidrio apagado se ve por lo que refleja: sin esto las torres de
// oficinas eran manchas negras. No hay environment map: basta el gradiente del cielo.
//   normal, view: en espacio de mundo; view va hacia la cámara
vec3 glassReflection(vec3 normal, vec3 view) {
    // Fresnel (Schlick). El vidrio de oficina lleva una capa reflectante: refleja más de frente
    float f0 = isOfficeType(windowType()) ? 0.2 : 0.08;
    float fresnel = f0 + (1.0 - f0) * pow(1.0 - clamp(dot(normal, view), 0.0, 1.0), 5.0);
    vec3 dir = reflect(-view, normal);
    // Hacia abajo no hay cielo sino calle y otros edificios: más oscuro
    vec3 sky = skyGradient(dir) * mix(0.35, 1.0, smoothstep(-0.25, 0.3, dir.y));
    // Cada hoja está colocada un poco distinta
    float pane = mix(0.8 + 0.4 * random(floor(gFacade.cell) + vWindow.w), 1.0, gFacade.far);
    return sky * fresnel * pane * (1.0 - 0.6 * gFacade.recess) * (1.0 - 0.7 * gFacade.curtain) * uGlassReflection;
}

// view: hacia la cámara, en espacio de mundo
Facade computeFacade(vec3 view) {
    Facade F;
    F.mask = 0.0; F.emission = vec3(0.0); F.shade = 1.0; F.frame = 0.0; F.curtain = 0.0; F.recess = 0.0; F.cell = vec2(0.0); F.far = 0.0; F.lit = 0.0;

    F.frameColor = uWindowFrames[int(vWindowStyle.z / 10.0 + 0.01)];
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
    float type = windowType();
    // Tipología 4 (pareadas): la planta baja (vWindowStyle.w, en m) no lleva ventanas del shader
    // (la visten los escaparates de DressingPlanner) y los pisos tienen su alto EXACTO: lo que sobra
    // arriba es el antepecho del rótulo de cornisa
    bool paired = type > 3.5 && type < 4.5;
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

    // 3 · Forma según la tipología (fragment_shapes.glsl)
    vec2 meters = vec2(faceWidth / bays, paired ? floorHeight : vFacadeSize.y / floors); // tamaño de la celda
    WindowShape S = windowShape(type, f, id, size, aa, meters, faceSalt);
    if (outside) { S.glass = 0.0; S.coverage = 0.0; }
    bool office = isOfficeType(type);

    // 4 · ¿Encendida? Cada ventana tira su dado (hash de su celda). El dado se vuelve a tirar
    //     cada ~45 s, y cada ventana en un momento distinto: la ciudad "vive" sin parpadear.
    float r = random(id + faceSalt);
    float epoch = floor(uTime / 45.0 + r * 13.0);
    float roll = random(id * 1.37 + vec2(epoch, faceSalt));
    if (office && type < 2.5) roll = mix(roll, random(vec2(id.y, faceSalt)), 0.65); // oficinas: por plantas
    float litRatio = clamp(vWindow.z * uWindowLitScale, 0.0, 1.0);

    // Escaparates: la planta baja de un podio comercial, casi siempre encendida
    bool storefront = !paired && vWindowStyle.w > 0.5 && id.y < 0.5;
    if (storefront) {
        S = WindowShape(windowBox(f, vec2(0.5, 0.4), vec2(0.46, 0.34), aa), 0.0, 1.0, 0.0, 0.92 * 0.68, 1.0);
        litRatio = 0.85 * min(0.3 + 0.7 * uWindowLitScale, 1.0); // de día, menos luces a la vista
    }
    float lit = step(roll, litRatio);
    F.lit = lit;

    // 5 · Color e intensidad: el del edificio, con pequeñas diferencias entre ventanas (más cálida o
    //     más fría), alguna blanca y, en las viviendas, alguna con el azul de un televisor
    vec3 own = vWindowLight.rgb;
    vec3 tint = own * mix(vec3(0.9, 1.0, 1.1), vec3(1.1, 1.0, 0.88), random(id + faceSalt + 5.3));
    float odd = random(id + faceSalt + 3.1);
    const vec3 white = vec3(0.66, 0.6, 0.52); // misma luminancia que los colores de los edificios
    if (storefront) tint = mix(own, white, 0.6);
    else if (odd > 0.86) tint = white;
    else if (!office && odd < 0.05) tint = vec3(0.3, 0.55, 1.1);
    float level = 0.45 + 0.9 * random(id + faceSalt + 7.7);
    // De cerca, detrás del vidrio hay una habitación y cortinas (fragment_interior.glsl)
    float seed = random(id + faceSalt + 11.9);
    if (!storefront) F.curtain = windowCurtain(f, size, aa, seed, office) * (1.0 - far);
    float detail = uWindowDetail * (1.0 - smoothstep(0.02, 0.07, max(aa.x, aa.y)));
    if (detail > 0.0 && lit > 0.5) {
        vec3 ray = vec3(alongZ ? -view.z : -view.x, -view.y, dot(view, normal));
        float room = roomLight(f, meters, ray, seed, office);
        level *= mix(1.0, mix(room * room, 0.8, F.curtain) * 0.8, detail); // al cuadrado: más contraste entre paredes
    }
    vec3 emission = lit * tint * level * vWindowLight.a;
    vec3 emissionMean = litRatio * own * 0.9 * vWindowLight.a;

    // 6 · Mezcla cerca/lejos
    F.mask = mix(S.glass, S.coverage, far);
    F.frame = S.frame * (1.0 - far);
    F.recess = S.recess * (1.0 - far);
    F.shade = mix(S.shade, S.shadeMean, far);
    F.emission = mix(emission * S.glass, emissionMean * S.coverage, far) * uWindowIntensity;
    return F;
}
