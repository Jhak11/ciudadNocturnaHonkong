// Color del cielo en una dirección, sin nubes. Lo usan la cúpula (Sky) y el vidrio de las fachadas
// (WindowMaterial), que así reflejan siempre el cielo de la hora. Uniforms: materials/skyUniforms.js
uniform vec3 uZenith;
uniform vec3 uMiddle;
uniform vec3 uHorizon;
uniform float uMiddleAt;     // elevación (seno) en la que se alcanza cada color
uniform float uZenithAt;
uniform vec3 uGlow;          // resplandor del lado del sol
uniform vec3 uSun;           // hacia el sol (unitario)

vec3 skyGradient(vec3 dir) {
    float e = max(dir.y, 0.0);
    vec3 color = e < uMiddleAt ? mix(uHorizon, uMiddle, smoothstep(0.0, uMiddleAt, e))
                               : mix(uMiddle, uZenith, smoothstep(uMiddleAt, uZenithAt, e));
    // El aire dispersa hacia delante: más claro cerca del sol, y pegado al horizonte cuando está bajo
    float toward = max(dot(dir, uSun), 0.0);
    float low = exp(-4.0 * max(e - max(uSun.y, 0.0), 0.0));
    return color + uGlow * (0.3 * pow(toward, 3.0) + 0.7 * pow(toward, 20.0)) * low;
}
