import { defineConfig } from 'vite'
import glsl from 'vite-plugin-glsl'

// Vite: servidor de desarrollo con recarga instantánea y empaquetado para producción.
// vite-plugin-glsl: permite `import fragment from './fragment.glsl'` (llega como string)
// y usar `#include ../includes/noise.glsl` dentro de los shaders.
export default defineConfig({
    root: '.',
    publicDir: 'public',
    server: {
        host: true, // accesible desde otros dispositivos de la red (útil para probar en móvil)
        open: true
    },
    build: {
        outDir: 'dist',
        emptyOutDir: true,
        sourcemap: false
    },
    plugins: [glsl()]
})
