/**
 * Las 15 fases del día (docs/PLAN_DIA_NOCHE.md). DayCycle interpola entre las dos vecinas a la hora actual.
 *
 * Colores hex sRGB; intensidades en las mismas unidades que config.looks. `noche` repite el look `noche`
 * calibrado: tools/day-report.mjs lo comprueba. Las demás parten de ella y dicen solo lo que cambia.
 *
 *   zenith, middle, horizon   gradiente del cielo          glow       resplandor del lado del sol
 *   fog                       color de la niebla           cloudLit, cloudShadow   nubes
 *   hemiSky, hemiGround, hemi luz ambiente                 key, keyLight   sol o luna: color e intensidad
 *   exposure                  exposición de la cámara      day        0 noche … 1 pleno día
 *   windows                   × proporción de ventanas encendidas
 *   lamps, neon, beams        × farolas y escaparates, letreros, focos de los drones
 *   stars                     brillo de las estrellas      land       × color de colinas y vegetación
 *   seaDeep, seaScatter, foam, seaLights, seaReflect       mar        rain   color de las gotas
 */
const noche = {
    zenith: '#05060a', middle: '#232533', horizon: '#5c555c', glow: '#000000', fog: '#4c4752',
    cloudLit: '#6b5a55', cloudShadow: '#1a1b22',
    hemiSky: '#6f7685', hemiGround: '#615544', hemi: 0.7,
    key: '#b8c2e8', keyLight: 0.6,
    exposure: 2.4, day: 0, windows: 1, lamps: 1, neon: 1, beams: 1, stars: 0.35, land: 1,
    seaDeep: '#070d12', seaScatter: '#16282d', foam: '#6c6d74', seaLights: 3, seaReflect: 1.25,
    rain: '#5a5e6a'
}

const dia = {
    ...noche,
    zenith: '#2a69bd', middle: '#6ba3de', horizon: '#c0d8ec', glow: '#6b5a45', fog: '#b0c6d8',
    cloudLit: '#f4f6f8', cloudShadow: '#9aa5b3',
    hemiSky: '#bcd6f5', hemiGround: '#8c8273', hemi: 2,
    key: '#fff1dc', keyLight: 4.6,
    exposure: 0.9, day: 1, windows: 0.1, lamps: 0, neon: 0.35, beams: 0.04, stars: 0, land: 3,
    seaDeep: '#0c3444', seaScatter: '#1d5a66', foam: '#dfe8ea', seaLights: 0, seaReflect: 1,
    rain: '#8a929c'
}

const azul = {
    ...noche,
    zenith: '#14295c', middle: '#3f5f9c', horizon: '#9385a4', glow: '#80483f', fog: '#777a98',
    cloudLit: '#a57f98', cloudShadow: '#39436a',
    hemiSky: '#7f9ad6', hemiGround: '#665c5c', hemi: 1.3,
    keyLight: 0,
    exposure: 1.8, day: 0.35, beams: 0.75, stars: 0.05, land: 1.6,
    seaDeep: '#0a1c30', seaScatter: '#1c3c50', foam: '#8f93a6', seaLights: 1.5, seaReflect: 1.1,
    rain: '#6c7488'
}

export default {
    latitude: 22.3, // Hong Kong. Se supone un equinoccio: sale a las 6:00 y se pone a las 18:00
    moon: [220, 380, 160], // hacia la luna: la dirección de la luz clave del look `noche`
    start: 20.5, // hora al abrir la página (?hora= la cambia)
    travel: 3, // s que tarda en ir a una fase elegida con un botón

    // Hora → fase. En orden
    phases: [
        { id: 'profunda', label: 'Noche profunda', hour: 0, values: { ...noche, zenith: '#030409', middle: '#161925', horizon: '#3f3c45', fog: '#35333d', hemi: 0.55, keyLight: 0.55, windows: 0.35, neon: 0.8, stars: 1 } },
        { id: 'alba-astronomica', label: 'Alba astronómica', hour: 4.92, values: { ...noche, zenith: '#050813', middle: '#1b2138', horizon: '#48485a', glow: '#10131f', fog: '#3c3d4c', hemi: 0.65, keyLight: 0.35, windows: 0.3, neon: 0.65, stars: 0.65 } },
        { id: 'alba-nautica', label: 'Alba náutica', hour: 5.33, values: { ...azul, zenith: '#0a1330', middle: '#25345c', horizon: '#6b6f8c', glow: '#3a3040', fog: '#565b74', cloudLit: '#5c5c78', cloudShadow: '#1e2440', hemiSky: '#6d82b0', hemi: 0.95, exposure: 2.2, day: 0.1, windows: 0.45, neon: 0.65, stars: 0.25, seaLights: 2.5 } },
        { id: 'azul-matinal', label: 'Hora azul matinal', hour: 5.78, values: { ...azul, windows: 0.7, neon: 0.65 } },
        { id: 'amanecer', label: 'Amanecer', hour: 6, values: { ...azul, zenith: '#2b4f8f', middle: '#8b9dc0', horizon: '#efa679', glow: '#ff7a30', fog: '#c59b8c', cloudLit: '#ffb08a', cloudShadow: '#6a6488', hemiSky: '#a9b6dc', hemiGround: '#80685a', hemi: 1.5, key: '#ff8a4a', keyLight: 1.2, exposure: 1.35, day: 0.6, windows: 0.5, lamps: 0.35, neon: 0.5, beams: 0.35, stars: 0, land: 2.2, foam: '#c9b0a8', seaLights: 0.4 } },
        { id: 'dorada-matinal', label: 'Hora dorada matinal', hour: 6.43, values: { ...dia, zenith: '#3a6fb5', middle: '#8cb2da', horizon: '#f4ce9e', glow: '#ffb060', fog: '#d2bca2', cloudLit: '#ffe2bd', cloudShadow: '#8d8a9c', hemiGround: '#94806a', hemi: 1.7, key: '#ffc07a', keyLight: 3, exposure: 1.1, day: 0.85, windows: 0.22, land: 2.6 } },
        { id: 'manana', label: 'Mañana', hour: 9, values: dia },
        { id: 'mediodia', label: 'Mediodía', hour: 12, values: { ...dia, zenith: '#2464ba', middle: '#649ddb', glow: '#4d463c', hemi: 2.1, key: '#ffffff', keyLight: 5, exposure: 0.85 } },
        { id: 'tarde', label: 'Tarde', hour: 15, values: { ...dia, horizon: '#d2dbe2', fog: '#bcc6cc', key: '#ffeac8' } },
        { id: 'dorada-vespertina', label: 'Hora dorada vespertina', hour: 17.57, values: { ...dia, zenith: '#3b68aa', middle: '#93a9cc', horizon: '#f6c184', glow: '#ff9c48', fog: '#d2b194', cloudLit: '#ffd3a0', cloudShadow: '#8b8298', hemiGround: '#967c62', hemi: 1.6, key: '#ffb35c', keyLight: 3, exposure: 1.1, day: 0.85, windows: 0.25, neon: 0.5, land: 2.6 } },
        { id: 'atardecer', label: 'Atardecer', hour: 18, values: { ...azul, zenith: '#2c3f7c', middle: '#9c7a9e', horizon: '#f48a54', glow: '#ff5a1c', fog: '#b38070', cloudLit: '#ff966a', cloudShadow: '#5f5079', hemiSky: '#a89cc8', hemiGround: '#80604f', hemi: 1.4, key: '#ff6a30', keyLight: 1.2, exposure: 1.4, day: 0.6, windows: 0.6, lamps: 0.5, neon: 0.9, beams: 0.4, stars: 0, land: 2.2, foam: '#c9a39a', seaLights: 0.5 } },
        { id: 'azul-vespertina', label: 'Hora azul vespertina', hour: 18.22, values: { ...azul, horizon: '#8c7298', glow: '#803850', windows: 0.85 } },
        { id: 'crepusculo-nautico', label: 'Crepúsculo náutico', hour: 18.67, values: { ...azul, zenith: '#0b1230', middle: '#2b3259', horizon: '#74657f', glow: '#3c2438', fog: '#5c546c', cloudLit: '#6a586c', cloudShadow: '#20223c', hemiSky: '#6f7da8', hemi: 1, exposure: 2.2, day: 0.1, windows: 1.05, beams: 0.95, stars: 0.15, land: 1.2, seaLights: 2.6 } },
        { id: 'crepusculo-astronomico', label: 'Crepúsculo astronómico', hour: 19.08, values: { ...noche, zenith: '#080a1a', middle: '#26243f', horizon: '#5d5063', glow: '#120a14', fog: '#4e4658', hemi: 0.8, keyLight: 0.35, windows: 1.15, stars: 0.25 } },
        { id: 'noche', label: 'Noche de ciudad', hour: 20.5, values: noche }
    ],

    // Botones de acceso directo (ids de arriba)
    shortcuts: [
        { id: 'amanecer', label: 'Amanecer' },
        { id: 'mediodia', label: 'Mediodía' },
        { id: 'atardecer', label: 'Atardecer' },
        { id: 'azul-vespertina', label: 'Hora azul' },
        { id: 'noche', label: 'Noche' }
    ],

    // Minutos reales que dura un día con el ciclo en marcha
    speeds: [2, 5, 10]
}
