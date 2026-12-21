# Ciudad nocturna bajo la lluvia · Three.js

Proyecto del curso de Computación Gráfica. Ver [PROYECTO.md](PROYECTO.md) para el alcance y el plan.

## Requisitos
- Node.js 18 o superior

## Uso
```bash
npm install      # instala dependencias
npm run dev      # servidor de desarrollo (http://localhost:5173)
npm run build    # compila a dist/
```

Abrir con `#debug` al final de la URL (`http://localhost:5173/#debug`) para ver el panel de ajustes y los FPS.

Parámetros de URL:
- `?preset=hero|aerea|planta|peaton|avenida` — encuadre inicial de la cámara
- `?ref=0.5` — superpone la imagen de referencia con esa opacidad (camera match)
- `?refimg=greybox|color|original` — qué referencia superponer (por defecto `greybox`)
- `?proxies=0` — oculta los proxies del robot y la criatura

Herramientas (Node):
- `node tools/camera-match.mjs` — proyección inversa: píxeles de la referencia → metros
- `node tools/project.mjs` — proyección directa: proxies y edificios hero → píxeles

## Controles
- Clic izquierdo + arrastrar: rotar
- Rueda: zoom
- Clic derecho + arrastrar: desplazar
