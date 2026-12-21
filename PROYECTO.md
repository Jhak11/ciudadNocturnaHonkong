# Proyecto 3D: Ciudad nocturna bajo la lluvia (inspirada en Pacific Rim)

> Curso de Computación Gráfica · Unidad 2
> Stack: **Three.js · WebGL 2 · GLSL · Vite · JavaScript (ES Modules)**

---

## 1. Definición del proyecto

Escena 3D en tiempo real, en el navegador, que recrea una **metrópolis asiática de noche bajo una tormenta**:
rascacielos con ventanas iluminadas, letreros de neón, calles mojadas que reflejan las luces,
lluvia, niebla y haces de reflectores que cortan la atmósfera.

La ciudad se **genera por procedimientos** (código + semilla aleatoria), no se modela a mano.
Se construye **de lo simple a lo complejo**: primero cajas grises (blockout) y al final materiales,
shaders y post-procesado.

El código se escribe pensando en que **más adelante se importarán modelos de Blender (.glb)**
de un robot gigante y una criatura. Esos modelos no entran en esta etapa, pero la arquitectura
ya tiene su lugar (carga de recursos, entidades, animación).

Objetivo doble: **(a)** tener una escena terminada y **(b)** entender cada técnica que se usa.

---

## 2. Alcance funcional

### 2.1 Funcionalidades indispensables (MVP: el mínimo que hay que alcanzar)

| # | Funcionalidad | Criterio de "terminado" |
|---|---------------|-------------------------|
| F1 | Motor base (escena, cámara, render, bucle, resize) | La escena se adapta a la ventana sin deformarse y anima con `deltaTime` |
| F2 | Cámara con `OrbitControls` | Se puede rotar, hacer zoom y desplazarse con límites razonables |
| F3 | Ciudad procedimental | Cuadrícula de calles y manzanas con edificios de alturas y anchos variables, reproducible con una semilla |
| F4 | Calle principal en perspectiva | Una avenida larga que se pierde hacia el fondo, como en la imagen |
| F5 | Iluminación nocturna | Luz ambiental/hemisférica tenue + luz direccional fría + luces puntuales cálidas |
| F6 | Niebla atmosférica | `FogExp2` que da profundidad y oculta el final de la ciudad |
| F7 | Ventanas iluminadas por shader | Patrón de ventanas generado en GLSL con algunas encendidas al azar |
| F8 | Letreros de neón | Al menos 3 letreros emisivos de colores (rojo, verde, cian) |
| F9 | Bloom (post-procesado) | Los neones y ventanas "brillan" |
| F10 | Lluvia | Sistema de partículas animado en la GPU |
| F11 | Suelo mojado | Asfalto con baja rugosidad que refleja (aunque sea de forma aproximada) las luces |
| F12 | Panel de depuración | `lil-gui` + `Stats` activables con `#debug` en la URL |
| F13 | Cargador de recursos listo para `.glb` | `Resources` carga una lista de assets y avisa con un evento `ready` |

### 2.2 Funcionalidades opcionales (si hay tiempo)

| # | Funcionalidad |
|---|---------------|
| O1 | Reflectores volumétricos (conos de luz con shader aditivo y fresnel) |
| O2 | Charcos con reflexión real (`Reflector`) o *Screen Space Reflections* |
| O3 | Neón con parpadeo y texto generado con `CanvasTexture` (caracteres chinos) |
| O4 | Salpicaduras de lluvia en el suelo y gotas en la "lente" de la cámara |
| O5 | Humo / vapor en la calle (sprites con ruido) |
| O6 | Tráfico lejano (luces de coches como estelas instanciadas) |
| O7 | Detalle de edificios: retranqueos, azoteas, antenas, aires acondicionados, LOD |
| O8 | Cielo con nubes de tormenta (shader de ruido fBm) y relámpagos |
| O9 | Recorrido de cámara cinemático (spline) |
| O10 | Integración del robot y la criatura (.glb con animaciones, Draco) |
| O11 | Sonido ambiental (lluvia, ciudad) con `PositionalAudio` |

---

## 3. Análisis de la escena de referencia

### 3.1 Objetos principales

| Elemento | Qué se ve en la imagen | Cómo lo haremos |
|----------|------------------------|-----------------|
| Rascacielos | Torres altas y estrechas, densas, fachadas con cuadrícula de ventanas | `BoxGeometry` → `InstancedMesh` → shader de ventanas |
| Edificio protagonista | Edificio de esquina más bajo, con letreros y pantallas | Edificio "hecho a mano" por código, con letreros propios |
| Avenida | Calle larga y recta hacia el horizonte, con carriles y aceras | `PlaneGeometry` + material de asfalto mojado |
| Letreros de neón | Rojos, verdes, cian, amarillos; con texto | Planos/tubos emisivos + bloom |
| Ventanas | Cálidas (amarillo) y frías (cian), encendidas al azar | Fragment shader con `fract()` y ruido por celda |
| Lluvia | Trazos verticales finos en toda la escena | Partículas (`Points` o líneas instanciadas) animadas en vertex shader |
| Niebla / bruma | Fondo lavado, luces difusas | `FogExp2` + bloom + gradiente de cielo |
| Reflectores | Haces de luz blanca/azulada que salen del robot y del cielo | Conos con material aditivo (opcional) |
| Escombros / humo | Junto a la base del robot | Opcional (partículas) |
| Robot y criatura | Primer plano y centro | **Fuera de alcance por ahora** → reservado en `world/entities/` |

### 3.2 Escena esencial (lo que *debe* transmitir)

1. **Escala**: edificios enormes y una cámara a media altura mirando por la avenida.
2. **Noche y lluvia**: paleta oscura azul/verde con acentos de neón.
3. **Profundidad**: niebla que desvanece la ciudad hacia el fondo.
4. **Luz como protagonista**: ventanas, neones y reflejos en el suelo mojado.

Paleta orientativa: fondo `#0a0f14`, niebla `#1a2530`, neón rojo `#ff2a4a`, neón verde `#2aff8a`,
neón cian `#2ad4ff`, ventanas cálidas `#ffc070`.

---

## 4. Temas de Computación Gráfica que se cubren

| Tema | Dónde aparece |
|------|---------------|
| Pipeline de render (CPU → GPU, vértices → fragmentos) | Fase 1, Fase 5 |
| Grafo de escena y transformaciones (traslación, rotación, escala, matrices) | Fase 2 |
| Proyección en perspectiva, *frustum*, *aspect ratio* | Fase 1 |
| Geometría: `BufferGeometry`, atributos, índices, UVs, normales | Fase 2, Fase 5 |
| Generación procedimental y números aleatorios con semilla | Fase 2 |
| Rendimiento: draw calls, instanciado, fusión de geometrías, *frustum culling*, LOD | Fase 3, Fase 11 |
| Modelos de iluminación: ambiental, difusa, especular, PBR (metalness/roughness) | Fase 4 |
| Tipos de luces y sombras (*shadow maps*) | Fase 4 |
| Espacio de color (sRGB/lineal) y *tone mapping* (ACES) | Fase 4 |
| Niebla (lineal y exponencial) | Fase 4 |
| Shaders GLSL: `uniforms`, `attributes`, `varyings`, funciones (`fract`, `step`, `mix`, `smoothstep`) | Fase 5 en adelante |
| Ruido procedimental (random, value/Perlin noise, fBm) | Fase 5, Fase 6, Fase 10 |
| Texturas: mapeo UV, texturas procedimentales, `CanvasTexture` | Fase 6, Fase 7 |
| Materiales emisivos | Fase 7 |
| Reflexiones (environment maps, `Reflector`) | Fase 6 |
| Post-procesado: *render targets*, `EffectComposer`, Bloom | Fase 8 |
| Sistemas de partículas en GPU | Fase 9 |
| Mezcla aditiva, transparencia, *depth write* | Fase 9, Fase 10 |
| Efecto fresnel y volumetría falsa | Fase 10 |
| Carga de modelos glTF, compresión Draco, `AnimationMixer` | Fase 12 |
| Curvas y animación de cámara | Fase 13 |

---

## 5. Estructura de carpetas

### 5.1 Evaluación de la estructura recomendada

La estructura propuesta es **una buena base** (separa `core`, `world` y `utils`, y usa eventos para
`Time` y `Sizes`, patrón muy usado en proyectos Three.js). Pero le faltan piezas que vamos a necesitar
sí o sí:

| Problema | Por qué importa | Solución |
|----------|-----------------|----------|
| No hay `index.html`, `package.json` ni bundler | Three.js y los `.glsl` se importan como módulos; hace falta un servidor de desarrollo | Usar **Vite** + `vite-plugin-glsl` |
| No hay carpeta de **shaders** | El proyecto depende de GLSL (ventanas, lluvia, asfalto, haces) | `src/shaders/` con un `.glsl` por etapa |
| No hay **cargador de recursos** | Los modelos de Blender necesitan `GLTFLoader`, `DRACOLoader` y esperar a que carguen | `core/Resources.js` + `config/sources.js` |
| No hay **entorno** (luces, niebla, lluvia, cielo) | El `World` lo menciona, pero no tiene carpeta | `world/environment/` |
| No hay **post-procesado** | Bloom es clave en esta escena | `postprocessing/PostProcessing.js` |
| No hay **materiales** reutilizables | Varios objetos comparten el mismo shader | `materials/` |
| No hay **depuración** | Ajustar colores y valores a ojo sin GUI es lento | `utils/Debug.js` (lil-gui + Stats) |
| No hay **aleatorio con semilla** | `Math.random()` genera una ciudad distinta en cada recarga | `utils/Random.js` |
| No hay lugar para robot/criatura | Se añadirán después | `world/entities/` con una clase base `Entity` |
| `Time.js` con `requestAnimationFrame` | Funciona, pero `renderer.setAnimationLoop` es lo recomendado (y necesario para WebXR) | `Time` usa `THREE.Timer`/`Clock` y emite `tick` |

### 5.2 Estructura propuesta

```
Proyecto3DPacificRim/
├── index.html                  # Punto de entrada HTML: <canvas class="webgl"> y carga de src/main.js
├── package.json                # Dependencias (three, lil-gui, vite, vite-plugin-glsl) y scripts
├── vite.config.js              # Configuración de Vite y del plugin GLSL
├── README.md                   # Cómo instalar y ejecutar
├── PROYECTO.md                 # Este documento
│
├── public/                     # Archivos estáticos (se sirven tal cual, sin procesar)
│   ├── models/                 # .glb exportados desde Blender (robot, criatura, props)
│   ├── textures/               # Texturas (asfalto, normal maps, letreros, HDRI)
│   └── draco/                  # Decodificador Draco (copiado de three/examples/jsm/libs/draco)
│
└── src/
    ├── main.js                 # Crea el Engine con el canvas. Nada más.
    ├── style.css               # Canvas a pantalla completa, sin márgenes
    │
    ├── config/
    │   ├── config.js           # Constantes globales: semilla, tamaño de ciudad, colores, calidad
    │   └── sources.js          # Lista de assets a cargar: { name, type, path }
    │
    ├── core/                   # El "motor": nada aquí sabe que existe una ciudad
    │   ├── Engine.js           # Singleton orquestador: crea todo, escucha tick/resize, destroy()
    │   ├── Sizes.js            # Ancho, alto, pixelRatio; emite 'resize'
    │   ├── Time.js             # Delta y tiempo transcurrido; emite 'tick'
    │   ├── CameraManager.js    # PerspectiveCamera + OrbitControls; actualiza aspect en resize
    │   ├── Renderer.js         # WebGLRenderer: colorSpace, toneMapping, sombras, pixelRatio
    │   └── Resources.js        # Carga texturas/GLTF/Draco según sources.js; emite 'progress' y 'ready'
    │
    ├── postprocessing/
    │   └── PostProcessing.js   # EffectComposer: RenderPass → UnrealBloomPass → OutputPass
    │
    ├── world/                  # Todo lo que "vive" en la escena
    │   ├── World.js            # Crea Environment, City y (después) Entities cuando Resources está listo
    │   │
    │   ├── environment/
    │   │   ├── Environment.js  # Orquesta el entorno: cielo, niebla, luces, lluvia, reflectores
    │   │   ├── Lighting.js     # Luz hemisférica, direccional (luna), puntuales de calle
    │   │   ├── Sky.js          # Esfera/cúpula con shader de gradiente (luego nubes con ruido)
    │   │   ├── Rain.js         # Partículas de lluvia animadas en GPU
    │   │   └── Searchlights.js # Haces de luz volumétricos falsos (opcional)
    │   │
    │   ├── city/
    │   │   ├── City.js         # Orquesta la ciudad: pide el layout y coloca calles y edificios
    │   │   ├── CityLayout.js   # Datos puros: cuadrícula, manzanas, lotes (sin Three.js → fácil de probar)
    │   │   ├── Street.js       # Avenida, aceras, marcas viales
    │   │   ├── BuildingFactory.js # Decide el tipo de edificio para cada lote y los instancia
    │   │   ├── Skyscraper.js   # Un edificio: al inicio una caja gris, luego con pisos y azotea
    │   │   ├── NeonSign.js     # Letrero emisivo (plano/tubo + CanvasTexture)
    │   │   └── StreetProps.js  # Farolas, semáforos, coches lejanos (opcional)
    │   │
    │   ├── entities/           # Modelos importados de Blender (y sus volúmenes provisionales)
    │   │   ├── EntityProxy.js  # Greybox: volumen con la altura real del robot/criatura y su área reservada
    │   │   ├── Entity.js       # Clase base: modelo, AnimationMixer, update(delta), dispose()
    │   │   ├── Jaeger.js       # (futuro) robot
    │   │   └── Kaiju.js        # (futuro) criatura
    │   │
    │   └── helpers/
    │       └── ScaleReferences.js # Cuadrícula de 10 m, regla vertical, persona (1.8 m), coche (4.5 m), ejes
    │
    ├── materials/              # Materiales propios (envuelven shaders + uniforms)
    │   ├── WindowMaterial.js   # Fachada con ventanas procedurales
    │   ├── WetAsphaltMaterial.js # Asfalto mojado con charcos
    │   ├── NeonMaterial.js     # Emisivo con parpadeo
    │   └── BeamMaterial.js     # Haz de luz aditivo con fresnel (opcional)
    │
    ├── shaders/                # Código GLSL (importado como texto gracias a vite-plugin-glsl)
    │   ├── includes/
    │   │   ├── random.glsl     # hash / random 2D
    │   │   └── noise.glsl      # value noise, Perlin, fBm
    │   ├── windows/   { vertex.glsl, fragment.glsl }
    │   ├── asphalt/   { vertex.glsl, fragment.glsl }
    │   ├── rain/      { vertex.glsl, fragment.glsl }
    │   ├── sky/       { vertex.glsl, fragment.glsl }
    │   └── beam/      { vertex.glsl, fragment.glsl }
    │
    └── utils/
        ├── EventEmitter.js     # on / off / trigger: comunica Time, Sizes y Resources con el Engine
        ├── Debug.js            # lil-gui + Stats; solo activo si la URL contiene #debug
        └── Random.js           # Generador pseudoaleatorio con semilla (mulberry32): range, pick, chance
```

### 5.3 Reglas de arquitectura

1. **Dependencias en una sola dirección**: `main → Engine → (core, World, PostProcessing) → (city, environment, entities) → (materials → shaders, utils)`. Una carpeta interior nunca importa una exterior.
2. **`core/` no conoce el mundo**. Se podría reutilizar en otro proyecto sin cambios.
3. **Singleton del Engine**: cualquier clase obtiene escena, tiempo o recursos con `new Engine()` (devuelve la instancia existente) en vez de pasar parámetros por cinco niveles.
4. **Ciclo de vida común**: toda clase que crea objetos 3D implementa
   - `constructor()` → crea geometrías, materiales y meshes,
   - `update(delta, elapsed)` → se llama cada frame (si anima),
   - `resize()` → si depende del tamaño de pantalla,
   - `dispose()` → libera geometrías, materiales y texturas de la GPU.
5. **Datos separados de la presentación**: `CityLayout` calcula *dónde* van las cosas (números); `City`/`BuildingFactory` deciden *cómo* se ven (Three.js).
6. **Nada mágico en el código**: tamaños, colores y semillas viven en `config/config.js` y se exponen en la GUI.
7. **Convenciones de escena**: `1 unidad = 1 metro`, eje **Y hacia arriba**, origen en el centro de la avenida. Los modelos de Blender se exportan con la misma escala (*Apply Transforms* antes de exportar).

### 5.4 Clases principales y responsabilidad

| Clase | Responsabilidad | Eventos / métodos clave |
|-------|-----------------|-------------------------|
| `EventEmitter` | Patrón observador | `on(name, cb)`, `off(name)`, `trigger(name, args)` |
| `Sizes` (extiende `EventEmitter`) | Mantener tamaño del viewport | emite `resize` |
| `Time` (extiende `EventEmitter`) | Delta y tiempo total | emite `tick` |
| `Resources` (extiende `EventEmitter`) | Cargar assets de `sources.js` | emite `progress`, `ready`; `items[name]` |
| `Engine` | Crear y conectar todo; bucle principal | `update()`, `resize()`, `destroy()` |
| `CameraManager` | Cámara y controles | `update()`, `resize()` |
| `Renderer` | Configurar WebGL y dibujar | `update()`, `resize()` |
| `PostProcessing` | Cadena de passes | `update()`, `resize()` |
| `World` | Componer el mundo cuando hay recursos | `update()` |
| `City`, `CityLayout`, `BuildingFactory`, `Skyscraper` | Ciudad procedimental | `build()`, `dispose()` |
| `Environment`, `Lighting`, `Sky`, `Rain` | Atmósfera | `update()` |
| `Entity` → `Jaeger`, `Kaiju` | Modelos importados y animación | `update(delta)`, `play(clip)` |
| `Random` | Aleatoriedad reproducible | `next()`, `range(a,b)`, `int(a,b)`, `pick(arr)`, `chance(p)` |
| `Debug` | Herramientas de ajuste | `active`, `ui` (lil-gui) |

Flujo de un frame:

```
Time ──'tick'──► Engine.update()
                   ├─ CameraManager.update()      (OrbitControls damping)
                   ├─ World.update(delta)         (lluvia, neón, entidades…)
                   └─ PostProcessing.update()     (o Renderer.update() si no hay post-pro)
Sizes ─'resize'─► Engine.resize() → Camera, Renderer, PostProcessing
```

---

## 6. Plan de desarrollo (de lo tosco a lo detallado)

Cada fase deja **algo visible funcionando**, enseña **conceptos concretos** y termina con
**preguntas de comprobación**. Se hace un commit de git al cerrar cada fase.

### Fase 0 · Preparación del entorno
- **Hacer**: instalar Node.js LTS, `npm create vite@latest`, instalar `three`, `lil-gui`, `vite-plugin-glsl`; crear todas las carpetas; `git init`.
- **Aprender**: módulos ES, qué hace un *bundler*, diferencia entre `src/` y `public/`.
- **Entregable**: `npm run dev` abre una página vacía sin errores.
- **Preguntas**: ¿Por qué no basta con abrir `index.html` con doble clic?

### Fase 1 · Motor base (core)
- **Hacer**: `EventEmitter`, `Sizes`, `Time`, `Engine` (singleton), `CameraManager`, `Renderer`, `Debug`. Un cubo de prueba con `MeshNormalMaterial` que gira.
- **Aprender**: escena–cámara–renderer, parámetros de `PerspectiveCamera` (fov, aspect, near, far), `devicePixelRatio`, bucle de animación, por qué usar `delta` y no "un poco por frame".
- **Entregable**: cubo girando a la misma velocidad en monitores de 60 Hz y 144 Hz; resize correcto; GUI con `#debug`.
- **Preguntas**: ¿Qué pasa si `near` es 0.0001 y `far` es 100000? (z-fighting y precisión del depth buffer).

### Fase 2 · Greybox / blockout de la ciudad (volumetría)
> *Greyboxing*, *blockout* o *whiteboxing* (videojuegos, tiempo real) y *volumetría* o *massing* (arquitectura):
> colocar volúmenes simples sin materiales para validar **escala, proporciones, espacio ocupado y encuadre** antes de detallar.
> Incluye **proxies** de los objetos futuros (robot y criatura) y **referencias de escala**.
- **Hacer**: `Random` con semilla, `CityLayout` (cuadrícula de manzanas y calles), `Street` (plano gris), `Skyscraper` como `BoxGeometry` gris, `City` que los coloca. Edificios más altos cerca de la avenida principal. `EntityProxy` para el robot (~80 m) y la criatura (~70 m) con área reservada; `ScaleReferences`; presets de cámara (referencia, aérea, peatón).
- **Aprender**: grafo de escena (`Group`, padre/hijo), transformaciones locales vs. mundo, pivote de una caja (subirla `altura/2`), generación procedimental reproducible.
- **Entregable**: con la misma semilla siempre sale la misma ciudad; cambiar la semilla en la GUI la regenera.
- **Preguntas**: ¿Por qué se escala la geometría con `mesh.scale` y no se crea una geometría nueva por edificio?

### Fase 3 · Rendimiento: instanciado
- **Hacer**: pasar los edificios a `InstancedMesh` (una geometría, una matriz por edificio). Medir con `renderer.info` y `Stats`.
- **Aprender**: qué es un *draw call*, CPU-bound vs. GPU-bound, matrices de instancia, `frustum culling`.
- **Entregable**: de cientos de draw calls a unos pocos; comparación de FPS antes/después.
- **Preguntas**: ¿Qué limitación tiene `InstancedMesh` frente a meshes separados?

### Fase 4 · Noche: luz, niebla y color
- **Hacer**: `Environment` + `Lighting` (hemisférica tenue, direccional azulada, farolas puntuales), `FogExp2`, color de fondo, `ACESFilmicToneMapping`, `SRGBColorSpace`, sombras básicas. Cambiar a `MeshStandardMaterial`.
- **Aprender**: modelos de iluminación (Lambert, Phong, PBR), metalness/roughness, coste de cada tipo de luz, *shadow maps* y su cámara, espacio lineal vs. sRGB, *tone mapping*.
- **Entregable**: la ciudad ya "parece de noche" y se pierde en la niebla.
- **Preguntas**: ¿Por qué 50 `PointLight` reales serían un problema y cómo lo fingiremos?

### Fase 5 · Primer shader: ventanas procedurales
- **Hacer**: `WindowMaterial` con `ShaderMaterial` (o `onBeforeCompile` sobre `MeshStandardMaterial`); `shaders/includes/random.glsl`; cuadrícula con `fract(uv * pisos)`, marco con `step`, ventana encendida si `random(celda) > umbral`, color cálido o frío. UVs escalados por el tamaño real de cada edificio (atributo de instancia).
- **Aprender**: vertex vs. fragment shader, `uniform`/`attribute`/`varying`, coordenadas UV, funciones GLSL, ruido pseudoaleatorio, atributos por instancia.
- **Entregable**: rascacielos con miles de ventanas sin ninguna geometría extra.
- **Preguntas**: ¿Por qué las ventanas se ven estiradas si no se corrigen los UV con la escala?

### Fase 6 · Asfalto mojado y reflejos
- **Hacer**: `WetAsphaltMaterial`: rugosidad baja, *roughness map* con ruido para charcos, *normal map* sutil; aceras y marcas viales; `PMREMGenerator`/environment map para reflejos aproximados. Opcional: `Reflector` en charcos.
- **Aprender**: reflexión especular y rugosidad, mapas de normales y espacio tangente, *environment maps*, por qué los reflejos reales son caros.
- **Entregable**: el suelo refleja las luces de forma creíble.
- **Preguntas**: ¿Qué diferencia hay entre reflejar un *envMap* y renderizar la escena reflejada?

### Fase 7 · Neón y letreros
- **Hacer**: `NeonSign` + `NeonMaterial` (emisivo, parpadeo con `sin(time)` y ruido); texto con `CanvasTexture`; colocar letreros en fachadas del edificio de esquina; luces puntuales pocas y estratégicas.
- **Aprender**: emisión vs. iluminación, texturas dinámicas desde canvas, animación por *uniforms*.
- **Entregable**: letreros rojo/verde/cian con parpadeo.
- **Preguntas**: ¿Un material emisivo ilumina a los objetos cercanos? ¿Por qué no?

### Fase 8 · Post-procesado: Bloom
- **Hacer**: `PostProcessing` con `EffectComposer` → `RenderPass` → `UnrealBloomPass` → `OutputPass`; parámetros en la GUI; resize del composer. Opcional: *bloom selectivo* por capas.
- **Aprender**: *render targets* (renderizar a textura), cadena de passes, umbral de luminancia, HDR, por qué el tone mapping va al final.
- **Entregable**: el "glow" característico de la imagen de referencia.
- **Preguntas**: ¿Por qué el bloom necesita valores de color mayores que 1.0?

### Fase 9 · Lluvia
- **Hacer**: `Rain`: miles de partículas (`Points` o líneas finas instanciadas) con posición inicial aleatoria; caída calculada en el **vertex shader** con `mod(posición - velocidad * tiempo, altura)`; volumen que sigue a la cámara; mezcla aditiva; ligera inclinación por viento.
- **Aprender**: sistemas de partículas en GPU, `BufferAttribute` personalizados, `depthWrite`/`blending`, por qué animar en GPU y no en JS.
- **Entregable**: lluvia densa a 60 FPS.
- **Preguntas**: ¿Qué cuesta más: mover 20 000 partículas en JS o en el shader? ¿Por qué?

### Fase 10 · Atmósfera: cielo y reflectores
- **Hacer**: `Sky` con gradiente y nubes por fBm; `Searchlights` con conos `ConeGeometry` abiertos, `BeamMaterial` aditivo con fresnel y desvanecimiento por distancia; movimiento lento.
- **Aprender**: ruido fBm, efecto fresnel (normal · vista), volumetría falsa vs. real (*ray marching*), orden de transparencias.
- **Entregable**: haces de luz atravesando la lluvia y un cielo de tormenta.
- **Preguntas**: ¿Por qué un cono transparente se ve mal desde dentro y cómo se soluciona?

### Fase 11 · Detalle de edificios
- **Hacer**: `BuildingFactory` con varios tipos (torre simple, torre con retranqueos, edificio bajo comercial); azoteas, antenas con luz roja, aparatos de aire acondicionado; `mergeGeometries`; LOD para lejanos.
- **Aprender**: composición de geometría, fusión de buffers, nivel de detalle, variación procedimental controlada.
- **Entregable**: un *skyline* variado y denso como el de la imagen.
- **Preguntas**: ¿Cuándo conviene fusionar geometrías y cuándo instanciar?

### Fase 12 · Preparación para modelos de Blender
- **Hacer**: completar `Resources` (GLTFLoader + DRACOLoader + barra de carga); `Entity` base con `AnimationMixer`; un `.glb` de prueba (p. ej. un cubo animado exportado desde Blender) ubicado en la avenida.
- **Aprender**: formato glTF/GLB, compresión Draco, jerarquías importadas, *skinning* y clips de animación, flujo Blender → web (escala, ejes, *apply transforms*, materiales PBR).
- **Entregable**: un modelo externo cargado, animado y con sombras, listo para sustituir por el robot o la criatura.
- **Preguntas**: ¿Por qué un modelo exportado puede aparecer 100 veces más grande o tumbado?

### Fase 13 · Cámara cinemática y pulido final
- **Hacer**: posición de cámara similar a la referencia (elevada, mirando por la avenida); recorrido opcional con `CatmullRomCurve3`; ajuste final de colores; perfilado (`renderer.info`, Spector.js); opciones de calidad (alta/baja).
- **Aprender**: interpolación con curvas, composición visual, optimización guiada por medición.
- **Entregable**: escena final estable, documentada y presentable.

### Resumen de hitos

| Hito | Fases | Resultado |
|------|-------|-----------|
| H1 · Esqueleto | 0–1 | Motor funcionando con un cubo |
| H2 · Blockout | 2–3 | Ciudad gris procedimental y optimizada |
| H3 · Atmósfera nocturna | 4–6 | Noche, niebla, ventanas y suelo mojado |
| H4 · **MVP** | 7–9 | Neón, bloom y lluvia → **mínimo exigido cumplido** |
| H5 · Detalle | 10–11 | Reflectores, cielo y edificios variados |
| H6 · Extensión | 12–13 | Listo para el robot y la criatura; cámara final |

---

## 7. Dependencias previstas

| Paquete | Uso |
|---------|-----|
| `three` | Motor 3D (incluye `OrbitControls`, `GLTFLoader`, `DRACOLoader`, `EffectComposer`, `UnrealBloomPass`, `Reflector` en `three/addons/`) |
| `lil-gui` | Panel de ajustes |
| `vite` | Servidor de desarrollo y empaquetado |
| `vite-plugin-glsl` | Importar `.glsl` como texto y usar `#include` entre shaders |

---

## 8. Metodología de aprendizaje

- **Una fase a la vez**: no se pasa a la siguiente hasta entender la actual y responder sus preguntas.
- **Primero la versión ingenua, después la optimizada** (p. ej. meshes sueltos → instanciado) para *ver* el porqué de cada técnica.
- **Todo valor importante en la GUI**: experimentar moviendo parámetros es la forma más rápida de entender un shader o una luz.
- **Commit por fase** con mensaje descriptivo: el historial sirve como bitácora del curso.
