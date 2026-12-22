// ── Haz de luz · fragment shader: volumen falso ────────────────────
// Un haz real es aire con gotas iluminado dentro de un cono: lo que se ve es proporcional a la
// longitud del rayo de visión que atraviesa el cono. Aquí solo hay una superficie, así que se
// aproxima: donde la superficie mira a la cámara (centro aparente del haz) el rayo cruza mucho
// cono; en la silueta (normal perpendicular a la vista) casi nada → bordes suaves.
// Es el fresnel "al revés": en vez de brillar en los bordes, se apaga en ellos.
#include <common>
#include <fog_pars_fragment>

uniform vec3 uColor;
uniform float uIntensity;
uniform vec3 uSource;        // posición de la fuente
uniform vec3 uDirection;     // eje del haz (unitario)

varying float vAlong;
varying vec3 vWorldNormal;
varying vec3 vWorldPosition;

void main() {
    vec3 view = normalize(cameraPosition - vWorldPosition);
    float facing = abs(dot(normalize(vWorldNormal), view)); // abs: igual por dentro y por fuera
    float volume = pow(facing, 3.0);

    // Dispersión hacia delante (como en la lluvia): mirando hacia la fuente, a lo largo del haz,
    // la luz llega casi de frente y se ve mucho más; de perfil, menos.
    float forward = max(dot(-uDirection, view), 0.0);
    float phase = 0.6 + 2.5 * pow(forward, 8.0);

    // A lo largo: nace de golpe en la fuente y se disipa (la luz se abre y la absorbe la lluvia)
    float along = smoothstep(0.0, 0.03, vAlong) * pow(1.0 - vAlong, 1.6);

    vec3 color = uColor * uIntensity * volume * along * phase;
    gl_FragColor = vec4(color, 1.0);

    // Aditivo: la niebla apaga el haz lejano en vez de teñirlo
    #if defined(USE_FOG) && defined(FOG_EXP2)
        float fogFactor = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
        gl_FragColor.rgb *= 1.0 - fogFactor;
    #endif
}
