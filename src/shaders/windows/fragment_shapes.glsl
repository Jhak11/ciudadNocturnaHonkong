// ── Formas de ventana ───────────────────────────────────────────────
// Una función por tipología (config.facades.windows). Todas trabajan en la celda de la ventana
// (f: 0–1, un módulo × un piso) y devuelven lo mismo: vidrio, marco y relieve de la pared.
//   meters: tamaño de la celda en metros · aa: ancho de un píxel en unidades de celda

struct WindowShape {
    float glass;     // 0 pared · 1 vidrio
    float frame;     // 0–1: marco y montantes
    float shade;     // multiplicador del albedo de la pared (losas, alféizar, huecos)
    float recess;    // sombra del dintel sobre el vidrio
    float coverage;  // fracción media de vidrio (filtrado lejano)
    float shadeMean; // valor medio de shade
};

const float FRAME = 0.07; // m, ancho del marco

bool isOfficeType(float type) { return (type > 1.5 && type < 3.5) || (type > 7.5 && type < 8.5); }

// Rectángulo con bordes suavizados: smoothstep sobre ±aa da un borde de 1 píxel, sin dientes de sierra
float windowBox(vec2 f, vec2 center, vec2 halfSize, vec2 aa) {
    vec2 d = abs(f - center) - halfSize;
    vec2 m = 1.0 - smoothstep(-aa, aa, d);
    return m.x * m.y;
}

// Listón fino. Si mide menos que un píxel se atenúa en proporción: no parpadea al alejarse
float bar(float x, float center, float halfWidth, float aa) {
    return (1.0 - smoothstep(-aa, aa, abs(x - center) - halfWidth)) * min(1.0, 2.0 * halfWidth / aa);
}

// Convierte en marco la parte del vidrio que tapa un montante
void mullion(inout WindowShape S, float amount) {
    S.frame += S.glass * amount;
    S.glass *= 1.0 - amount;
}

// Hueco con marco, alféizar que recoge luz, mancha de sombra debajo y dintel que oscurece el vidrio
void framedWindow(inout WindowShape S, vec2 f, vec2 center, vec2 halfSize, vec2 aa, vec2 meters) {
    vec2 t = min(FRAME / meters, halfSize * 0.5);
    float hole = windowBox(f, center, halfSize, aa);
    S.glass = windowBox(f, center, halfSize - t, aa);
    S.frame = hole - S.glass;
    float bottom = center.y - halfSize.y;
    vec2 sill = vec2(halfSize.x + t.x, 0.05 / meters.y);
    S.shade += 0.25 * windowBox(f, vec2(center.x, bottom - sill.y), sill, aa);
    float below = (bottom - 2.0 * sill.y - f.y) * meters.y; // m bajo el alféizar
    S.shade -= 0.2 * step(0.0, below) * (1.0 - smoothstep(0.0, 0.5, below)) * bar(f.x, center.x, halfSize.x, aa.x);
    S.recess = smoothstep(0.3, 0.0, (center.y + halfSize.y - f.y) * meters.y);
    S.coverage = 4.0 * (halfSize.x - t.x) * (halfSize.y - t.y);
}

WindowShape windowShape(float type, vec2 f, vec2 id, vec2 size, vec2 aa, vec2 meters, float salt) {
    WindowShape S = WindowShape(0.0, 0.0, 1.0, 0.0, size.x * size.y, 1.0);
    vec2 h = size * 0.5;
    vec2 t = FRAME / meters;

    if (type < 0.5) {             // 0 · residencial: ventanas sueltas
        framedWindow(S, f, vec2(0.5, 0.55), h, aa, meters);
    } else if (type < 1.5) {      // 1 · balcones corridos: losa clara y hueco oscuro con ventanas
        float slab = 1.0 - smoothstep(0.32 - aa.y, 0.32 + aa.y, f.y);
        S.shade = mix(0.62, 1.15, slab);
        S.shadeMean = mix(0.62, 1.15, 0.32);
        S.glass = windowBox(f, vec2(0.5, 0.64), h, aa);
    } else if (type < 2.5) {      // 2 · oficinas: ventanas en franja
        S.glass = windowBox(f, vec2(0.5, 0.55), h, aa);
        mullion(S, bar(f.x, 0.5, t.x * 0.5, aa.x));
    } else if (type < 3.5) {      // 3 · muro cortina: casi todo vidrio, montantes finos
        S.glass = windowBox(f, vec2(0.5), h, aa);
    } else if (type < 4.5) {      // 4 · pareadas: dos ventanas por habitación (misma celda, misma luz)
        float gap = 0.07;                     // montante entre las dos (fracción del módulo)
        float w = (size.x - gap) * 0.5;       // ancho de cada ventana
        float offset = (gap + w) * 0.5;
        S.glass = windowBox(f, vec2(0.5 - offset, 0.5), vec2(w * 0.5, h.y), aa)
                + windowBox(f, vec2(0.5 + offset, 0.5), vec2(w * 0.5, h.y), aa);
        S.coverage = 2.0 * w * size.y;
        // Revestimiento en bandas horizontales de 0.7 m; de lejos, su valor medio
        float s = f.y * meters.y / 0.7;
        float sw = aa.y * meters.y / 0.7;
        S.shade = mix(mix(0.86, 1.06, smoothstep(0.5 - sw, 0.5 + sw, fract(s))), 0.96, smoothstep(0.3, 0.6, sw));
        S.shadeMean = 0.96;
    } else if (type < 5.5) {      // 5 · dos hojas correderas, con una hoja fija encima
        framedWindow(S, f, vec2(0.5, 0.55), h, aa, meters);
        float transom = 0.55 + h.y * 0.45;
        mullion(S, bar(f.y, transom, t.y * 0.4, aa.y));
        mullion(S, bar(f.x, 0.5, t.x * 0.6, aa.x) * step(f.y, transom));
    } else if (type < 6.5) {      // 6 · mirador: caja clara que sobresale, con canto en sombra debajo
        vec2 box = h + vec2(0.06, 0.07);
        float body = windowBox(f, vec2(0.5, 0.55), box, aa);
        float shadow = windowBox(f, vec2(0.5, 0.55 - box.y - 0.05), vec2(box.x, 0.05), aa);
        S.shade = mix(1.0, 1.22, body) - 0.4 * shadow;
        S.shadeMean = 1.04;
        S.glass = windowBox(f, vec2(0.5, 0.55), h, aa);
        mullion(S, bar(abs(f.x - 0.5), size.x * 0.2, t.x * 0.6, aa.x));                 // tres hojas
        S.shade *= 1.0 - 0.3 * body * smoothstep(size.x * 0.38, size.x * 0.5, f.x - 0.5); // un costado, sin sol
    } else if (type < 7.5) {      // 7 · balcón cerrado: cada vecino lo cerró a su manera
        float own = random(id + salt + 21.0);
        float panes = 3.0 + floor(own * 4.0);
        float parapet = 1.0 - smoothstep(0.36 - aa.y, 0.36 + aa.y, f.y);
        S.shade = mix(0.7, 0.8 + 0.4 * random(id + salt + 22.0), parapet);
        S.shadeMean = 0.8;
        S.glass = windowBox(f, vec2(0.5, 0.42 + h.y), h, aa);
        float pane = abs(fract(f.x * panes) - 0.5);
        mullion(S, bar(pane, 0.5, t.x * panes * 0.5, aa.x * panes));
        S.recess = smoothstep(0.4, 0.0, (0.42 + size.y - f.y) * meters.y);
    } else if (type < 8.5) {      // 8 · oficinas con franjas verticales: el vidrio sube sin cortes entre aletas
        S.glass = bar(f.x, 0.5, h.x, aa.x);
        S.coverage = size.x * 0.9;
        mullion(S, bar(f.y, 0.0, t.y, aa.y) + bar(f.y, 1.0, t.y, aa.y));               // canto del forjado
        S.shade = 1.0 + 0.18 * bar(abs(f.x - 0.5), 0.5, 0.12, aa.x);                    // aleta
        S.shadeMean = 1.04;
    } else {                      // 9 · vivienda pública: ventana pequeña y, cada cuatro, un patio en sombra
        float shaft = step(abs(mod(id.x, 4.0) - 3.0), 0.5);
        framedWindow(S, f, vec2(0.5, 0.55), h * mix(1.0, 0.7, shaft), aa, meters);
        S.shade *= mix(1.0, 0.68, shaft);
        S.shadeMean = 0.92;
    }
    return S;
}
