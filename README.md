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
- `?preset=hero|aerea|planta|peaton|avenida|suelo|esquina|mar|malecon|contraplano|puerto|refugio|paseo|mercado` — encuadre inicial de la cámara (`suelo`: calzada de cerca, charcos y ondas de lluvia; `esquina`: fachada de H01 hacia la avenida; `mar`, `malecon`, `contraplano`, `puerto`, `refugio` y `paseo`: litoral)
- `?ref=0.5` — superpone la imagen de referencia con esa opacidad (camera match)
- `?refimg=greybox|color|original` — qué referencia superponer (por defecto `greybox`)
- `?proxies=0` — oculta los proxies del robot y la criatura
- `?instancing=0` — un mesh por masa, en vez de un `InstancedMesh` (comparación de la Fase 3)
- `?culling=1` — genera solo lo que ve la cámara hero (por defecto se genera la ciudad completa, para poder recorrerla)
- `?look=noche|greybox` — aspecto nocturno (por defecto) o el greybox de la Fase 2
- `?windowDebug=1|2|3|4` — vistas de depuración del shader de ventanas: celdas, máscara, encendidas, filtrado lejano
- `?rain=0`, `?searchlights=0`, `?clouds=0`, `?bloom=0` — apagan un efecto (para comparar aspecto o coste)
- `?sections=1` — contorno y etiquetas de las secciones (S0–S6), franjas (AI…AD) y cruces (X…) de la escena principal
- `?ids=1` — ID de cada edificio sobre su azotea (H01…, AI-xx, AD-xx); ambos también en **Ciudad** en la GUI
- `?nav=vuelo` — empieza en vuelo libre (también con la tecla **F** o **Cámara → Navegación**)
- `?bench` — mide 200 frames al cargar (también con el botón **Render → Medir 200 frames** de la GUI)

Herramientas (Node):
- `node tools/camera-match.mjs` — proyección inversa: píxeles de la referencia → metros
- `node tools/streetscape-report.mjs` — IDs de edificio, secciones, cruces y mobiliario por tipo y sección (y lo que la rejilla descartó)
- `node tools/coast-report.mjs` — comprueba que la ciudad queda en tierra firme y los muelles, rompeolas e islas en el agua
- `node tools/project.mjs` — proyección directa: proxies y edificios hero → píxeles
- `python tools/compare-regions.py captura.png [--stat mean]` — luminancia por regiones frente a la referencia a color (requiere Pillow; `mean` incluye las ventanas)

## Controles
Órbita (por defecto):
- Clic izquierdo + arrastrar: rotar
- Rueda: zoom (se frena al acercarse al objetivo: el dolly avanza una fracción de la distancia)
- Clic derecho + arrastrar: desplazar

Vuelo libre (tecla **F**; clic para capturar el ratón, Esc para soltarlo):
- Ratón: mirar · W/A/S/D o flechas: moverse · E/Espacio: subir · Q/C: bajar
- Shift: ×4 · Rueda: velocidad (2–1500 m/s, constante a cualquier distancia)
