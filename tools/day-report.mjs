/**
 * Comprobación del ciclo de día y noche, sin navegador:
 *   node tools/day-report.mjs
 *
 * Fases en orden y completas, la fase `noche` igual al look calibrado, el sol sale por el este y se pone por el
 * oeste, y la luz clave está apagada cuando pasa del sol a la luna. Termina con código 1 si algo falla.
 */
import daytime from '../src/config/daytime.js'
import config from '../src/config/config.js'
import DayCycle from '../src/world/DayCycle.js'

const errors = []
const check = (ok, message) => ok || errors.push(message)
const cycle = new DayCycle(daytime)
const { phases } = daytime
const night = phases.find((p) => p.id === 'noche').values
const look = config.looks.noche

phases.forEach((p, i) => i && check(p.hour > phases[i - 1].hour, `${p.label} no va después de ${phases[i - 1].label}`))
for (const p of phases) check(Object.keys(p.values).sort().join() === Object.keys(night).sort().join(), `${p.label}: faltan o sobran valores`)
for (const { id } of daytime.shortcuts) check(phases.some((p) => p.id === id), `acceso directo a una fase que no existe: ${id}`)

const expected = {
    zenith: look.sky.zenith, middle: look.sky.middle, horizon: look.sky.horizon, fog: look.fog.color,
    cloudLit: look.clouds.lit, cloudShadow: look.clouds.shadow,
    hemiSky: look.hemisphere.sky, hemiGround: look.hemisphere.ground, hemi: look.hemisphere.intensity,
    key: look.key.color, keyLight: look.key.intensity, exposure: look.renderer.exposure,
    seaDeep: look.sea.deep, seaScatter: look.sea.scatter, foam: look.sea.foamColor, seaLights: look.sea.lights, seaReflect: look.sea.reflectance,
    rain: look.rain.ambient, windows: 1, lamps: 1, neon: 1, beams: 1, land: 1, day: 0
}
for (const [key, value] of Object.entries(expected)) check(night[key] === value, `noche.${key} = ${night[key]}, y el look dice ${value}`)
check(String(daytime.moon) === String(look.key.direction), 'la luna no está en la dirección de la luz clave del look')
// Con cualquier clima, de noche la luz es la del look
for (const cover of [0.16, 0.62, 0.82]) check(cycle.light(20.5, cover).keyLight === look.key.intensity, `el clima (${cover}) cambia la luna`)

check(cycle.sun(8)[0] > 0 && cycle.sun(16)[0] < 0, 'el sol no va de este (+X) a oeste (−X)')
check(cycle.sun(12)[2] > 0, 'a mediodía el sol no está al sur (+Z)')
let previous = cycle.light(0, 0)
for (let m = 1; m <= 1440; m++) {
    const now = cycle.light((m / 60) % 24, 0)
    const jump = Math.hypot(...now.keyDirection.map((v, i) => v - previous.keyDirection[i]))
    if (jump > 0.1) check(now.keyLight + previous.keyLight < 1e-9, `salto de la luz clave a las ${(m / 60).toFixed(2)} con intensidad ${now.keyLight}`)
    previous = now
}

for (const p of phases) {
    const elevation = (Math.asin(cycle.sun(p.hour)[1]) * 180) / Math.PI
    const h = Math.floor(p.hour)
    console.log(`${String(h).padStart(2)}:${String(Math.round((p.hour - h) * 60)).padStart(2, '0')}  sol ${elevation.toFixed(0).padStart(4)}°  ${p.label}`)
}
errors.forEach((e) => console.error('✗', e))
console.log(errors.length ? `${errors.length} errores` : 'todo en orden')
process.exitCode = errors.length ? 1 : 0
