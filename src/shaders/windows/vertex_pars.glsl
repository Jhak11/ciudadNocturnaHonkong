// ── Ventanas procedurales · declaraciones del vertex shader ──────────
// Atributos POR INSTANCIA (InstancedBufferAttribute): uno por masa de edificio.
attribute vec4 aWindow;      // x: alto de piso (m) · y: ancho de módulo (m) · z: proporción encendida · w: semilla
attribute vec4 aWindowStyle; // x: ancho de ventana (0–1 del módulo) · y: alto (0–1 del piso) · z: tipología + 10 × marco · w: escaparate
attribute vec4 aWindowLight; // rgb: color de la luz · a: brillo del edificio
attribute vec4 aOutline;     // rgb: color del contorno LED · a: modo (0 = sin contorno)

uniform vec3 uBlackout;      // apagón: centro (x, z) y radio de la zona sin luz (m); radio 0 = con luz

// `flat`: el valor NO se interpola entre vértices. Los datos por instancia son constantes, pero
// la interpolación con corrección de perspectiva los entrega con error de redondeo (381.3 →
// 381.29997), y para un hash eso ya es otro número: ruido dentro de cada ventana.
varying vec3 vFacadePosition; // posición del fragmento en METROS, local a la masa (origen: centro de la base)
flat varying vec3 vFacadeNormal;   // normal local: la caja está alineada a los ejes, así que es ±X, ±Y o ±Z
flat varying vec3 vFacadeSize;     // ancho, alto y fondo de la masa en metros
flat varying vec4 vWindow;
flat varying vec4 vWindowStyle;
flat varying vec4 vWindowLight;
flat varying vec4 vOutline;
