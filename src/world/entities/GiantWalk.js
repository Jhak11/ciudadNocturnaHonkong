/**
 * GiantWalk — cómo se mueve un gigante manejado por la persona, sin meterse en los edificios. Datos puros, sin Three.js
 * (se prueba con tools/stage-report.mjs).
 *
 * El cuerpo no es un círculo como el de WalkMap: mide 53 m de hombro a hombro y casi toda la avenida. Se
 * usa `envelope` (cityPlan.entities), una caja por cada décimo de su altura, girada con él: los brazos pasan por
 * encima de lo que solo tapa las piernas. No sale de la avenida: en las demás calles no cabe.
 *
 * Solo camina hacia delante: para volver, se gira. Así sirve el clip que ya tiene y los pies no patinan.
 */
const SPEED = { walk: 9.65, run: 15.4 } // m/s: un paso (19.3 m) en 2 s, como en la llegada, o en 1.25 s
const ACCELERATION = 7
const TURN = 0.75 // rad/s
const TURN_STEP = Math.PI / 3 // al girar en el sitio, un paso cada 60°
const SIDESTEP = 6 // m/s con los que se aparta de una fachada para poder girar
const REACH = 16 // m que se busca hueco a los lados
// m por lado que se perdonan. En los tramos estrechos no cabe girado: al darse la vuelta roza un poco las fachadas,
// o se quedaría atascado (medido con tools/stage-report.mjs)
const SLACK = { walk: 2, turn: 4.5 }
const CELL = 60

const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle))

export default class GiantWalk {
    /**
     * @param {object} params     cityPlan.entities.<nombre>: height, step, envelope
     * @param {object[]} buildings  CityPlanner
     * @param {object} limits     { x: [min, max], z: [min, max] } del centro del cuerpo
     */
    constructor({ height, step, envelope }, buildings, limits) {
        this.step = step
        this.limits = limits
        this.slices = envelope.map((slice, i) => {
            const [x0, x1, z0, z1] = slice.map((v) => v * height)
            return { y0: (i / envelope.length) * height, y1: ((i + 1) / envelope.length) * height, x: (x0 + x1) / 2, z: (z0 + z1) / 2, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2 }
        })
        this.radius = Math.max(...this.slices.map((s) => Math.hypot(Math.abs(s.x) + s.hx, Math.abs(s.z) + s.hz)))
        this.cells = new Map()
        for (const { masses } of buildings) for (const { rect, y, height: tall } of masses) this.#add({ rect, y0: y, y1: y + tall })
        this.reset(0, 0, 0)
    }

    /** Por dónde puede ir su centro: la avenida, del fondo a `front`. */
    static limitsOf({ bands, z0 }, front) {
        return { x: [bands[0].x0, bands.at(-1).x1], z: [z0 + 40, front] }
    }

    #add(box) {
        const [x0, z0, x1, z1] = box.rect
        for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++)
            for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
                const key = `${i},${j}`
                if (!this.cells.has(key)) this.cells.set(key, [])
                this.cells.get(key).push(box)
            }
    }

    reset(x, z, yaw) {
        Object.assign(this, { x, z, yaw, speed: 0, phase: 0, gait: 0, blocked: false })
    }

    /** ¿Cabe el cuerpo en (x, z) mirando hacia `yaw` (0 = +Z)? */
    fits(x, z, yaw, slack = SLACK.walk) {
        const { limits } = this
        if (x < limits.x[0] || x > limits.x[1] || z < limits.z[0] || z > limits.z[1]) return false
        const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)]
        for (let i = Math.floor(x / CELL) - 1; i <= Math.floor(x / CELL) + 1; i++)
            for (let j = Math.floor(z / CELL) - 1; j <= Math.floor(z / CELL) + 1; j++)
                for (const box of this.cells.get(`${i},${j}`) ?? []) {
                    const [x0, z0, x1, z1] = box.rect
                    if (Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)) > this.radius) continue // la mayoría: lejos
                    if (this.slices.some((slice) => GiantWalk.#overlap(slice, box, x, z, cos, sin, slack))) return false
                }
        return true
    }

    /** Caja girada contra caja recta: si algún eje de las dos las separa, no se tocan (SAT). */
    static #overlap(slice, { rect, y0, y1 }, x, z, cos, sin, slack) {
        if (y1 <= slice.y0 || y0 >= slice.y1) return false
        const [hx, hz] = [slice.hx - slack, slice.hz - slack]
        const [ex, ez] = [(rect[2] - rect[0]) / 2, (rect[3] - rect[1]) / 2]
        const dx = (rect[0] + rect[2]) / 2 - (x + slice.x * cos + slice.z * sin)
        const dz = (rect[1] + rect[3]) / 2 - (z - slice.x * sin + slice.z * cos)
        const [c, s] = [Math.abs(cos), Math.abs(sin)]
        return (
            Math.abs(dx) < ex + hx * c + hz * s &&
            Math.abs(dz) < ez + hx * s + hz * c &&
            Math.abs(dx * cos - dz * sin) < hx + ex * c + ez * s &&
            Math.abs(dx * sin + dz * cos) < hz + ex * s + ez * c
        )
    }

    /** ¿Está este punto fuera de los edificios, a `margin` metros? (la cámara que lo sigue) */
    isOpen(x, y, z, margin = 2) {
        for (let i = Math.floor((x - margin) / CELL); i <= Math.floor((x + margin) / CELL); i++)
            for (let j = Math.floor((z - margin) / CELL); j <= Math.floor((z + margin) / CELL); j++)
                for (const { rect, y0, y1 } of this.cells.get(`${i},${j}`) ?? [])
                    if (y > y0 - margin && y < y1 + margin && x > rect[0] - margin && x < rect[2] + margin && z > rect[1] - margin && z < rect[3] + margin) return false
        return true
    }

    /**
     * @param {number} delta
     * @param {{ x: number, z: number, run: boolean }} wish  hacia dónde quiere ir la persona (0, 0: parar)
     * @returns {boolean} si acaba de apoyar un pie
     */
    update(delta, wish) {
        const wants = Math.hypot(wish.x, wish.z) > 0
        const [fromX, fromZ, fromYaw, last] = [this.x, this.z, this.yaw, Math.floor(this.phase)]
        let ahead = 0
        if (wants) {
            const off = wrap(Math.atan2(wish.x, wish.z) - this.yaw)
            this.#turn(Math.sign(off) * Math.min(Math.abs(off), TURN * delta), delta)
            ahead = Math.max(0, Math.cos(off)) ** 3 // de espaldas o de lado gira antes de avanzar
        }
        const goal = ahead * (wish.run ? SPEED.run : SPEED.walk)
        this.speed += Math.sign(goal - this.speed) * Math.min(Math.abs(goal - this.speed), ACCELERATION * delta)
        this.#advance(this.speed * delta, delta)

        // Los pasos salen de lo recorrido de verdad: contra una pared no camina en el sitio
        const moved = Math.hypot(this.x - fromX, this.z - fromZ)
        const turned = Math.abs(wrap(this.yaw - fromYaw))
        this.phase += Math.max(moved / this.step, turned / TURN_STEP)
        const walking = delta > 0 && (moved / delta > 0.8 || turned / delta > 0.1) ? 1 : 0
        this.gait += (walking - this.gait) * (1 - Math.exp(-delta / 0.25))
        return Math.floor(this.phase) !== last
    }

    /** Gira; si los hombros darían contra una fachada, antes se aparta hacia donde haya sitio. */
    #turn(angle, delta) {
        const yaw = this.yaw + angle
        if (this.fits(this.x, this.z, yaw, SLACK.turn) || this.#sidestep(this.z, yaw, delta, SLACK.turn)) this.yaw = yaw
    }

    /** Avanza; si la avenida se estrecha, se aparta sin dejar de mirar al frente. */
    #advance(distance, delta) {
        this.blocked = false
        if (distance < 1e-4) return
        const [x, z] = [this.x + Math.sin(this.yaw) * distance, this.z + Math.cos(this.yaw) * distance]
        // A medio giro ya roza: con la holgura de caminar no podría dar ni un paso
        const slack = this.fits(this.x, this.z, this.yaw) ? SLACK.walk : SLACK.turn
        for (const tx of [x, this.x]) {
            if (!this.fits(tx, z, this.yaw, slack)) continue
            this.x = tx
            this.z = z
            return
        }
        if (this.#sidestep(z, this.yaw, delta, slack)) return void (this.z = z)
        this.speed = Math.min(this.speed, 2) // frena mientras se aparta
        this.blocked = true
    }

    /** Un poco hacia el hueco más cercano donde quepa en (z, yaw). @returns {boolean} si ya cabe */
    #sidestep(z, yaw, delta, slack) {
        for (let d = 0.25; d <= REACH; d += 0.25)
            for (const side of [-d, d]) {
                if (!this.fits(this.x + side, z, yaw, slack)) continue
                const x = this.x + Math.sign(side) * Math.min(d, SIDESTEP * delta)
                if (this.fits(x, this.z, this.yaw, slack)) this.x = x
                return this.fits(this.x, z, yaw, slack)
            }
        return false
    }
}
