// ── Semáforos · declaraciones del vertex shader ────────────────────
// Ciclo de 60 s, igual en todos los cruces salvo el desfase de cada uno (aPhase):
//   avenida:            verde 0–25 · ámbar 25–28 · rojo 28–60
//   calle transversal:  verde 30–52 · ámbar 52–55 · rojo el resto
//   peatones que cruzan la avenida (con la transversal):  verde 30–47, parpadeo 47–52
//   peatones que cruzan la transversal (con la avenida):  verde 0–17, parpadeo 17–22
attribute float aLens;   // por vértice: 0 rojo · 1 ámbar · 2 verde · 3 peatón rojo · 4 peatón verde
attribute float aGroup;  // por instancia: 0 avenida · 1 transversal · 2 peatón avenida · 3 peatón transversal
attribute float aPhase;  // por instancia: desfase del cruce (s)
uniform float uTime;
varying float vOn;

float vehicleState(float t, float group) {
    if (group < 0.5) return t < 25.0 ? 2.0 : (t < 28.0 ? 1.0 : 0.0);
    return (t >= 30.0 && t < 52.0) ? 2.0 : ((t >= 52.0 && t < 55.0) ? 1.0 : 0.0);
}

float signalOn(float lens, float group, float t) {
    if (lens < 2.5) return 1.0 - step(0.5, abs(lens - vehicleState(t, group)));
    float start = group < 2.5 ? 30.0 : 0.0;
    float walk = step(start, t) * (1.0 - step(start + 17.0, t));
    float blink = step(start + 17.0, t) * (1.0 - step(start + 22.0, t)) * step(0.5, fract(uTime * 2.0));
    float red = 1.0 - step(start, t) * (1.0 - step(start + 22.0, t));
    return lens < 3.5 ? red : max(walk, blink);
}
