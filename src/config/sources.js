/**
 * Lista de recursos externos que Resources debe cargar antes de construir el mundo.
 *
 * Formato:
 *   { name: 'jaegerModel', type: 'gltf',    path: '/models/jaeger.glb' }
 *   { name: 'asphaltColor', type: 'texture', path: '/textures/asphalt/color.jpg' }
 *
 * Tipos soportados: 'texture', 'gltf'
 * Las rutas son relativas a /public.
 *
 * `optional: true`: si el archivo no está, la escena arranca igual (los personajes, con su volumen).
 *
 * La ciudad se genera por código; lo único externo son los personajes.
 */
export default [
    { name: 'jaegerModel', type: 'gltf', path: '/models/jaeger.glb', optional: true },
    { name: 'kaijuModel', type: 'gltf', path: '/models/kaiju.glb', optional: true }
]
