/**
 * Capas de Three.js (Object3D.layers) con significado en el proyecto.
 *
 * Un objeto se dibuja con una cámara si comparten al menos una capa. Todo vive en la 0 (la cámara
 * principal); las demás sirven para que una cámara concreta vea solo una parte de la escena.
 *
 *   entityShadow  lo que proyecta sombra con los focos de los drones: las entidades (Jaeger,
 *                 Kaiju). Las cámaras de sombra de esos focos SOLO ven esta capa, así cada shadow
 *                 map dibuja unos cientos de triángulos en vez de la ciudad entera
 *                 (WebGLShadowMap usa las capas de la cámara de sombra si no son solo la 0).
 */
const Layers = {
    entityShadow: 2
}

export default Layers
