# Ciudad nocturna bajo la lluvia · Three.js

Una ciudad inspirada en Hong Kong y en *Pacific Rim*, en tiempo real en el navegador: lluvia, neón, mar y dos gigantes
que se enfrentan en la avenida. Proyecto del curso de Computación Gráfica, hecho con Three.js y shaders GLSL.

La ciudad se genera por código. De fuera solo vienen los dos personajes (`.glb` de Blender) y una canción.

![Imagen de referencia del proyecto](public/reference/reference.jpg)

*Imagen de referencia de la que parte la escena; no es una captura del proyecto.*

## Qué incluye
- **Ciudad procedural:** 1027 edificios con formas propias, ventanas por shader, tiendas, balcones, azoteas y letreros.
- **Calles y litoral:** mobiliario, semáforos, arboledas, puerto, paseo con noria, mercado nocturno y mar con oleaje.
- **Día y noche:** ciclo de 24 horas con 15 fases.
- **Clima:** lluvia, llovizna, tormenta, niebla y despejado, con relámpagos y apagón.
- **Personajes:** Gipsy Danger llega caminando, pelea 24 s con Otachi y también se puede manejar en tercera persona.
- **Drones** con reflectores que siguen a los personajes.
- **Cámaras:** órbita, vuelo libre, a pie, siguiendo a un dron y detrás del Jaeger.
- **Para aprender:** comparador con el greybox, minimapa del *frustum culling* y botones para quitar cada efecto.
- **Calidad gráfica** alta, media o baja.

## Requisitos
- Node.js 20.19 o superior, o 22.12 o superior (lo exige Vite)
- Un navegador con WebGL 2

## Uso
```bash
git clone https://github.com/Jhak11/ciudadNocturnaHonkong.git
cd ciudadNocturnaHonkong
npm install      # instala dependencias
npm run dev      # servidor de desarrollo (http://localhost:5173)
npm run build    # compila a dist/
npm run preview  # sirve lo compilado
```

En Windows también se puede abrir `iniciar.bat`: instala lo que falte y arranca el servidor.

Si va lento, se puede bajar la calidad gráfica desde la interfaz.

## Controles
La barra inferior y el panel **Ambiente** lo hacen todo con el ratón; `?` abre la ayuda.

| Tecla | Acción |
|---|---|
| O | Siguiente fase del día (el control de hora está en *Ambiente*) |
| 1–9 | Viajar a una vista |
| P | A pie: ratón, WASD, Shift correr, Espacio saltar, C agacharse, L linterna |
| F | Vuelo libre: ratón, WASD, E/Espacio subir, Q/C bajar, Shift ×4, rueda velocidad |
| C | Manejar al Jaeger: W avanzar, A/S/D girar, Shift correr, rueda acercar; otra vez C lo suelta |
| N | Seguir al siguiente dron |
| G | Comparar greybox y noche con una cortina deslizante |
| V | Minimapa del *frustum culling*: qué mobiliario se dibuja y cuál se descarta según la cámara |
| T | Edificios: antes (cajas) y después (formas propias) |
| J | Ver caminar al Jaeger desde el fondo de la avenida hasta su sitio, con música |
| I | Animar o congelar al Kaiju (reposo); se activa solo con J y con K |
| R · B · K · M | Relámpago · apagón · combate (pelea de 24 s y retirada; otra vez K la cancela) · sonido |
| H · ? · Esc | Ocultar interfaz · ayuda · soltar el ratón o salir |

Órbita (por defecto):
- Clic izquierdo + arrastrar: rotar
- Rueda: zoom (se frena al acercarse al objetivo: el dolly avanza una fracción de la distancia)
- Clic derecho + arrastrar: desplazar
- Doble clic: enfocar · Clic en un dron: seguirlo

Vuelo libre (tecla **F**; clic para capturar el ratón, Esc para soltarlo):
- Ratón: mirar · W/A/S/D o flechas: moverse · E/Espacio: subir · Q/C: bajar
- Shift: ×4 · Rueda: velocidad (2–1500 m/s, constante a cualquier distancia)

## Estructura
```text
public/            modelos .glb, música e imágenes de referencia
src/
├── config/        medidas, plano de la ciudad, looks, climas y coreografía de la pelea
├── core/          motor: render, cámaras, carga de recursos
├── world/         ciudad, mobiliario, entorno, personajes y efectos
├── materials/     materiales que extienden los de Three.js
├── shaders/       GLSL: ventanas, asfalto, mar, lluvia, cielo…
├── postprocessing/ bloom y comparador greybox
├── interaction/   teclas, clics y conexión entre escena e interfaz
├── ui/ · audio/   interfaz y sonido
tools/             comprobaciones por línea de comandos
docs/              documentación
```

## Documentación
| Documento | Contenido |
|---|---|
| [PROYECTO.md](PROYECTO.md) | Alcance, arquitectura y plan por fases |
| [CONSTRUCCION_CIUDAD.md](docs/CONSTRUCCION_CIUDAD.md) | Historia de la ciudad, de cero a hoy |
| [SISTEMAS.md](docs/SISTEMAS.md) | Cada sistema y cómo reutilizarlo |
| [MODELOS_GLB.md](docs/MODELOS_GLB.md) | Jaeger y Kaiju: importación, carga, texturas e interacción con el entorno |
| [PLAN_PELEA.md](docs/PLAN_PELEA.md) | Coreografía de la pelea |
| [RENDIMIENTO.md](docs/RENDIMIENTO.md) | Instanciado y medidas |
| [GUIA_ESTUDIO.html](docs/GUIA_ESTUDIO.html) · [PRESENTACION.html](docs/PRESENTACION.html) | Guía de estudio y presentación (descargar y abrir en el navegador) |

Metodología de cada técnica: [greybox](docs/METODOLOGIA_GREYBOX.md) · [iluminación](docs/METODOLOGIA_ILUMINACION.md) ·
[ventanas](docs/METODOLOGIA_VENTANAS.md) · [asfalto](docs/METODOLOGIA_ASFALTO.md) · [neón](docs/METODOLOGIA_NEON.md) ·
[bloom](docs/METODOLOGIA_POSTPROCESADO.md) · [lluvia](docs/METODOLOGIA_LLUVIA.md) · [atmósfera](docs/METODOLOGIA_ATMOSFERA.md) ·
[día y noche](docs/METODOLOGIA_DIA_NOCHE.md) · [litoral](docs/METODOLOGIA_GREYBOX_MAR.md) · [mar](docs/METODOLOGIA_MAR.md)

## Desarrollo
Abrir con `#debug` al final de la URL (`http://localhost:5173/#debug`) para ver el panel de ajustes y los FPS.

Parámetros de URL:
- `?preset=hero|aerea|planta|peaton|avenida|suelo|esquina|mar|malecon|contraplano|puerto|refugio|paseo|mercado|llegada|pelea|combate` — encuadre inicial de la cámara (`suelo`: calzada de cerca, charcos y ondas de lluvia; `esquina`: fachada de H01 hacia la avenida; `mar`, `malecon`, `contraplano`, `puerto`, `refugio` y `paseo`: litoral; `llegada`, `pelea` y `combate`: personajes)
- `?ref=0.5` — superpone la imagen de referencia con esa opacidad (camera match)
- `?refimg=greybox|color|original` — qué referencia superponer (por defecto `greybox`)
- `?proxies=0` — oculta al robot y la criatura
- `?instancing=0` — un mesh por masa, en vez de un `InstancedMesh` (comparación de la Fase 3)
- `?culling=1` — genera solo lo que ve la cámara hero (por defecto se genera la ciudad completa, para poder recorrerla)
- `?hora=17.5` — abre la escena a esa hora (0–24; por defecto, 20:30)
- `?look=noche|greybox` — aspecto nocturno (por defecto) o el greybox de la Fase 2
- `?windowDebug=1|2|3|4` — vistas de depuración del shader de ventanas: celdas, máscara, encendidas, filtrado lejano
- `?rain=0`, `?searchlights=0`, `?clouds=0`, `?bloom=0`, `?sea=0` — apagan un efecto (para comparar aspecto o coste)
- `?sections=1` — contorno y etiquetas de las secciones (S0–S6), franjas (AI…AD) y cruces (X…) de la escena principal
- `?ids=1` — ID de cada edificio sobre su azotea (H01…, AI-xx, AD-xx); ambos también en **Ciudad** en la GUI
- `?nav=vuelo|caminar` — empieza en vuelo libre o a pie
- `?bench` — mide 200 frames al cargar (también con el botón **Render → Medir 200 frames** de la GUI)

Herramientas:
- `node tools/camera-match.mjs` — proyección inversa: píxeles de la referencia → metros
- `node tools/streetscape-report.mjs` — IDs de edificio, secciones, cruces y mobiliario por tipo y sección (y lo que la rejilla descartó)
- `node tools/day-report.mjs` — comprueba las 15 fases del día, la trayectoria del sol y que la noche es la calibrada
- `node tools/forms-report.mjs` — comprueba las formas de los edificios: que no se salgan de su volumen ni parpadeen
- `node tools/details-report.mjs` — comprueba balcones, aires y azoteas: que no choquen, ni floten, ni invadan la calzada
- `node tools/coast-report.mjs` — comprueba que la ciudad queda en tierra firme y los muelles, rompeolas e islas en el agua
- `node tools/project.mjs` — proyección directa: proxies y edificios hero → píxeles
- `python tools/compare-regions.py captura.png [--stat mean]` — luminancia por regiones frente a la referencia a color (requiere Pillow; `mean` incluye las ventanas)
- `node tools/stage-report.mjs` — comprueba que los personajes caben entre los edificios: en su sitio, al llegar, en la pelea y manejados
