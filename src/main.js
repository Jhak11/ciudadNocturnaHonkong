import './style.css'
import Engine from './core/Engine.js'
import Experience from './interaction/Experience.js'

// Punto de entrada: el motor sobre el canvas del index.html y, encima, la interacción (interfaz, teclas, sonido).
const engine = new Engine(document.querySelector('canvas.webgl'))
const experience = new Experience(engine)

// Recarga en caliente de Vite: destruir el motor viejo antes de crear uno nuevo
// (si no, quedarían dos bucles y dos contextos WebGL vivos).
if (import.meta.hot) {
    import.meta.hot.dispose(() => {
        experience.dispose()
        engine.destroy()
    })
}
