// ── Chispas · fragment shader ──────────────────────────────────────
varying vec2 vUv;
varying vec3 vColor;

void main() {
    vec2 p = vUv * 2.0 - 1.0;
    gl_FragColor = vec4(vColor * exp(-dot(p, p) * 3.0) * step(dot(p, p), 1.0), 1.0);
}
