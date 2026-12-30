# Proyecto 3D: Ciudad nocturna bajo la lluvia (inspirada en Pacific Rim)

> Curso de Computación Gráfica · Unidad 2
> Stack: **Three.js · WebGL 2 · GLSL · Vite · JavaScript (ES Modules)**
> Historia de la construcción de la ciudad: [docs/CONSTRUCCION_CIUDAD.md](docs/CONSTRUCCION_CIUDAD.md)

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
| Robot y criatura | Primer plano y centro | Fase 12: escenario preparado; `world/entities/` |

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
| `Time.js` con `requestAnimationFrame` | Funciona, pero `renderer.setAnimationLoop` es lo recomendado (y necesario para WebXR) | `Time` usa `THREE.Timer` y emite `tick` |
| `EventEmitter.js` propio | Three.js ya trae `THREE.EventDispatcher` | Se usa el de Three.js: no reinventar lo que la librería ya da |

> **Principio: aprovechar Three.js.** El `core` es una capa delgada de organización. Lo que Three.js ya resuelve
> (eventos, reloj, carga con `LoadingManager`, `Frustum`, `Box3`, controles, post-procesado) se usa tal cual.

### 5.2 Estructura propuesta

```
Proyecto3DPacificRim/
├── index.html                  # Punto de entrada HTML: <canvas class="webgl"> y carga de src/main.js
├── package.json                # Dependencias (three, lil-gui, vite, vite-plugin-glsl) y scripts
├── vite.config.js              # Configuración de Vite y del plugin GLSL
├── README.md                   # Cómo instalar y ejecutar
├── PROYECTO.md                 # Este documento
├── docs/
│   ├── METODOLOGIA_GREYBOX.md  # Metodología de la Fase 2: camera match, zonas, masas, validación
│   ├── METODOLOGIA_DIA_NOCHE.md   # Ciclo de 24 h: sol, sombras, vidrio que refleja el cielo
│   ├── METODOLOGIA_MAR.md         # Mar realista: olas, reflejo, Fresnel, espuma y coste
│   ├── METODOLOGIA_GREYBOX_MAR.md # Mar y litoral: costa asimétrica, volúmenes, detalle e iluminación
│   ├── RENDIMIENTO.md          # Fase 3: draw calls, instanciado, medición y contrapartidas
│   ├── METODOLOGIA_ILUMINACION.md # Fase 4: guion de luz, flujo lineal, capas, validación por regiones
│   └── METODOLOGIA_VENTANAS.md # Fase 5: tipologías medidas, onBeforeCompile, shader por pasos, depuración
├── tools/
│   ├── camera-match.mjs        # Proyección inversa: píxel → metros (planta y alturas) para el camera match
│   ├── compare-regions.py      # Luminancia por regiones: captura del render vs. referencia a color (Fase 4)
│   ├── coast-report.mjs        # Comprueba la costa: ciudad en tierra firme, muelles e islas en el agua
│   └── project.mjs             # Proyección directa: objetos 3D → píxeles de la referencia (validación)
│
├── public/                     # Archivos estáticos (se sirven tal cual, sin procesar)
│   ├── models/                 # .glb exportados desde Blender (robot, criatura, props)
│   ├── textures/               # Texturas (asfalto, normal maps, letreros, HDRI)
│   ├── draco/                  # Decodificador Draco (copiado de three/examples/jsm/libs/draco)
│   └── reference/              # Referencias para el overlay: greybox.jpg, color.jpg, reference.jpg (original)
│
└── src/
    ├── main.js                 # Crea el Engine con el canvas y, encima, la interacción (Experience)
    ├── interaction/            # Experience (conecta escena e interfaz), Picker (ratón), Shortcuts (teclas)
    ├── state/SceneState.js     # Lo que la persona ha elegido; emite 'change'
    ├── ui/                     # Interfaz HTML/CSS: vistas, modos, panel de ambiente, avisos, ayuda y minimapa (CullingMap)
    ├── audio/Soundscape.js     # Sonido ambiental generado por código (Web Audio)
    ├── style.css               # Canvas a pantalla completa, sin márgenes
    │
    ├── config/
    │   ├── config.js           # Motor y herramientas: renderer, presets de cámara (camera match), overlay, colores
    │   ├── measurements.js     # Medidas reales en metros (pisos, calles, podios, personajes)
    │   ├── cityPlan.js         # Plan de la ciudad: trama, zona hero a mano, reglas de la zona media y del horizonte, proxies
    │   ├── daytime.js          # Las 15 fases del día: hora, colores, luces y energía
    │   └── sources.js          # Lista de assets a cargar: { name, type, path }
    │
    ├── core/                   # El "motor": nada aquí sabe que existe una ciudad
    │   ├── Engine.js           # Singleton orquestador: crea todo, escucha tick/resize, destroy()
    │   ├── Sizes.js            # Ancho, alto, pixelRatio; emite 'resize'
    │   ├── Time.js             # Delta y tiempo transcurrido; emite 'tick'
    │   ├── CameraManager.js    # PerspectiveCamera + OrbitControls / vuelo libre (tecla F); actualiza aspect en resize
    │   ├── FlyNavigation.js    # Vuelo libre: PointerLockControls + WASD a velocidad constante (m/s)
    │   ├── WalkNavigation.js   # A pie: gravedad, salto, linterna y balanceo
    │   ├── CameraTravel.js     # Viajes suaves entre vistas
    │   ├── Renderer.js         # WebGLRenderer: colorSpace, toneMapping, sombras, pixelRatio
    │   └── Resources.js        # Carga texturas/GLTF/Draco según sources.js; emite 'progress' y 'ready'
    │
    ├── postprocessing/
    │   ├── GreyboxCurtain.js   # Cortina greybox ↔ noche: segunda pasada recortada con materiales planos
    │   └── PostProcessing.js   # EffectComposer: RenderPass (HDR) → UnrealBloomPass → OutputPass (Fase 8)
    │
    ├── world/                  # Todo lo que "vive" en la escena
    │   ├── World.js            # Crea Environment, City y (después) Entities cuando Resources está listo
    │   │
    │   ├── environment/
    │   │   ├── Environment.js  # Orquesta el entorno: cielo, niebla, luces, lluvia, reflectores
    │   │   ├── Lighting.js     # Luz hemisférica, direccional (luna), puntuales de calle
    │   │   ├── Sky.js          # Cúpula con gradiente (colores por vértice; en la Fase 10, shader con nubes)
    │   │   ├── Reflections.js  # Environment map de la ciudad: CubeCamera + PMREMGenerator (Fase 6)
    │   │   ├── Rain.js         # Partículas de lluvia animadas en GPU
    │   │   ├── Sea.js          # Mar: plano (greybox) u océano (noche)
    │   │   ├── sea/            # Ocean (reflejo y malla), WaveSpectrum (rizado), CoastMap (distancia a la orilla)
    │   │   └── Searchlights.js # Haces de reflector barriendo el cielo (Fase 10)
    │   │
    │   ├── city/
    │   │   ├── City.js         # Plan de datos → objetos 3D; culling por la cámara hero (THREE.Frustum); GUI
    │   │   ├── Building.js     # Un edificio = sus masas (cajas) con la geometría unitaria compartida (modo sin instanciar)
    │   │   ├── BuildingInstances.js # Todas las masas en un InstancedMesh: 1 draw call, color por instancia
    │   │   ├── Street.js       # Asfalto y losas de acera
    │   │   ├── Avenue.js       # Avenida de 8 carriles: medianas, vallas, tranvía, parada, marcas (geometrías fusionadas)
    │   │   ├── Waterfront.js   # Unión ciudad–mar: paseo, muros, escollera, muelles, rompeolas, faro, islas y colinas
    │   │   ├── layout/         # DATOS PUROS (sin Three.js → se prueban en Node)
    │   │   │   ├── CityPlanner.js     # Combina las 3 zonas en un único plan
    │   │   │   ├── StreetGrid.js      # Trama: manzanas a partir de columnas y filas
    │   │   │   ├── HeroZone.js        # Zona hero: edificios colocados a mano
    │   │   │   ├── MidgroundZone.js   # Zona media: lotes y alturas procedurales
    │   │   │   ├── SkylineZone.js     # Horizonte: siluetas dentro del cono de la cámara
    │   │   │   ├── FlankZone.js       # Barrios laterales, más bajos, hacia las colinas
    │   │   │   ├── StreetNetwork.js   # Calles secundarias como datos: tramos y cruces
    │   │   │   ├── WindowStyles.js    # Reparte las tipologías de ventana sin repetir entre vecinos
    │   │   │   ├── ShopFronts.js      # Negocio de cada planta baja según el barrio, y sus caras a la calle
    │   │   │   ├── BuildingForms.js   # Talla cada edificio en cruz, H, L, escalonado… dentro de sus masas
    │   │   │   ├── RoofForms.js       # Azoteas: casetas, pretiles y plantas técnicas
    │   │   │   ├── BuildingLights.js  # Color de luz y contorno LED de cada edificio
    │   │   │   ├── FacadeColors.js    # Color de la pared de cada masa
    │   │   │   ├── CoastLine.js       # Costa: polígono de tierra y tramos de orilla
    │   │   │   └── BuildingMassing.js # Regla de las 3 masas: podio → torre → coronación
    │   │   ├── NeonSign.js     # Letrero emisivo (plano + CanvasTexture)
    │   │   ├── Signage.js      # Letreros de cityPlan.signs + PointLights de los grandes (Fase 7)
    │   │   └── StreetProps.js  # Farolas instanciadas (Fase 4); semáforos, coches lejanos (opcional)
    │   │
    │   ├── streetscape/        # Mobiliario y piezas instanciadas, por sectores
    │   │   ├── Streetscape.js  # Lista de piezas → InstancedMesh; corte por distancia y calidad
    │   │   ├── PropLibrary.js  # Geometría y materiales de la calle; BuildingProps.js: fachadas y azoteas
    │   │   └── placement/      # DATOS PUROS: dónde va cada pieza (avenida, calles, tiendas, litoral)
    │   │       ├── FacadePlanner.js   # Balcones, miradores, aires, tendederos y bajantes
    │   │       ├── RoofPlanner.js     # Depósitos, climatizadoras, jardineras, antenas y balizas
    │   │       └── BuildingVolumes.js # ¿Choca esta pieza con un edificio o un letrero?
    │   │
    │   ├── DayCycle.js         # Hora → colores y dirección del sol (lógica pura, sin Three.js)
    │   ├── Atmosphere.js       # Hora, climas, relámpagos y apagón: el único que los escribe en la escena
    │   ├── WalkMap.js          # Por dónde se puede caminar (colisiones, datos puros)
    │   ├── entities/           # Modelos importados de Blender (y sus volúmenes provisionales)
    │   │   ├── Combat.js       # Modo combate: recorrido, pasos y golpes
    │   │   ├── EntityProxy.js  # Greybox: volumen con la altura real del robot/criatura y su área reservada
    │   │   ├── Entrance.js     # Llegada andando desde el fondo; entrancePath.js: su recorrido (datos puros)
    │   │   └── Entity.js       # Un personaje: el .glb si está, su volumen si no
    │   │
    │   └── helpers/
    │       ├── CullingProbe.js    # Qué mobiliario se dibuja y cuál se descarta (minimapa, tecla V)
    │       └── ScaleReferences.js # Cuadrícula de 10 m, regla vertical, persona, coche, autobús, ejes
    │
    ├── materials/              # Materiales propios (envuelven shaders + uniforms)
    │   ├── WindowMaterial.js   # MeshStandardMaterial + ventanas procedurales (onBeforeCompile)
    │   ├── WetAsphaltMaterial.js # Asfalto mojado con charcos
    │   ├── NeonMaterial.js     # Emisivo con parpadeo
    │   └── BeamMaterial.js     # Haz de luz aditivo con fresnel invertido (Fase 10)
    │
    ├── shaders/                # Código GLSL (importado como texto gracias a vite-plugin-glsl)
    │   ├── includes/
    │   │   ├── random.glsl     # hash / random 2D
    │   │   └── noise.glsl      # value noise, Perlin, fBm
    │   ├── windows/   # trozos que se insertan en el shader estándar: vertex_pars/main,
    │   │              # fragment_pars (computeFacade), albedo, roughness, emissive, debug
    │   ├── asphalt/   # vertex_pars/main, fragment_pars, albedo, roughness, normal (Fase 6)
    │   ├── neon/      # fragment_pars (parpadeo), flicker, fog_additive (Fase 7)
    │   ├── rain/      { vertex.glsl, fragment.glsl } # partículas en GPU (Fase 9)
    │   ├── sky/       { vertex.glsl, fragment.glsl }
    │   └── beam/      { vertex.glsl, fragment.glsl }
    │
    └── utils/
        ├── Debug.js            # lil-gui + Stats; solo activo si la URL contiene #debug
        ├── ReferenceOverlay.js # Imagen de referencia sobre el render + guías (tercios, horizonte, fuga)
        ├── Random.js           # Generador pseudoaleatorio con semilla (mulberry32): range, pick, chance
        ├── polyline.js         # Utilidades puras para polilíneas en planta (costa)
        └── rect.js             # Utilidades puras para rectángulos en planta [x0, z0, x1, z1]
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
5. **Datos separados de la presentación**: `city/layout/` calcula *dónde* van las cosas (números); `City`/`Building` deciden *cómo* se ven (Three.js).
6. **Nada mágico en el código**: medidas en `measurements.js`, plan en `cityPlan.js`, motor en `config.js`; lo ajustable se expone en la GUI.
7. **Convenciones de escena**: `1 unidad = 1 metro`, eje **Y hacia arriba**, avenida centrada en x = 0 avanzando hacia −Z, z = 0 en la calle transversal frente al edificio de esquina. Los modelos de Blender se exportan con la misma escala (*Apply Transforms* antes de exportar).

### 5.4 Clases principales y responsabilidad

| Clase | Responsabilidad | Eventos / métodos clave |
|-------|-----------------|-------------------------|
| `Sizes` (extiende `THREE.EventDispatcher`) | Mantener tamaño del viewport | emite `resize` |
| `Time` (extiende `THREE.EventDispatcher`, usa `THREE.Timer`) | Delta y tiempo total | emite `tick` |
| `Resources` (extiende `THREE.EventDispatcher`, usa `THREE.LoadingManager`) | Cargar assets de `sources.js` | emite `progress`, `ready`; `items[name]` |
| `ReferenceOverlay` | Superponer la referencia para el camera match | opacidad, mezcla, guías |
| `Engine` | Crear y conectar todo; bucle principal | `update()`, `resize()`, `destroy()` |
| `CameraManager` | Cámara y controles | `update()`, `resize()` |
| `Renderer` | Configurar WebGL y dibujar | `update()`, `resize()` |
| `PostProcessing` | Cadena de passes | `update()`, `resize()` |
| `World` | Componer el mundo cuando hay recursos | `update()` |
| `City`, `Building`, `Street`, `Avenue` | Ciudad en 3D | `build()`, `rebuild()`, `setColorMode()`, `dispose()` |
| `CityPlanner` → `StreetGrid`, `HeroZone`, `MidgroundZone`, `SkylineZone`, `BuildingMassing` | Plan de la ciudad (solo datos) | `generate()` |
| `Environment`, `Lighting`, `Sky`, `Rain` | Atmósfera | `update()` |
| `Entity` (una clase; los datos en `cityPlan.entities`) | Modelo o volumen, pose, pies, reflejos | `setPose()`, `feet()`, `setGreybox()`, `setEnvironment()` |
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
- **Hacer**: `Sizes`, `Time` (con `THREE.EventDispatcher` y `THREE.Timer`), `Engine` (singleton), `CameraManager`, `Renderer`, `Debug`. Un cubo de prueba con `MeshNormalMaterial` que gira.
- **Aprender**: escena–cámara–renderer, parámetros de `PerspectiveCamera` (fov, aspect, near, far), `devicePixelRatio`, bucle de animación, por qué usar `delta` y no "un poco por frame".
- **Entregable**: cubo girando a la misma velocidad en monitores de 60 Hz y 144 Hz; resize correcto; GUI con `#debug`.
- **Preguntas**: ¿Qué pasa si `near` es 0.0001 y `far` es 100000? (z-fighting y precisión del depth buffer).

### Fase 2 · Greybox / blockout de la ciudad (volumetría)
> *Greyboxing*, *blockout* o *whiteboxing* (videojuegos, tiempo real) y *volumetría* o *massing* (arquitectura):
> colocar volúmenes simples sin materiales para validar **escala, proporciones, espacio ocupado y encuadre** antes de detallar.
> Incluye **proxies** de los objetos futuros (robot y criatura) y **referencias de escala**.
- **Metodología**: ver [docs/METODOLOGIA_GREYBOX.md](docs/METODOLOGIA_GREYBOX.md): leer la referencia → medidas reales → *camera match* → 3 zonas de profundidad (hero a mano, media procedural, horizonte) → regla de las 3 masas → proxies → validación con overlay → iterar.
- **Hacer**: `measurements.js` y `cityPlan.js`; `city/layout/` (planner, trama, zonas, masas); `Building`, `Street`, `Avenue` (8 carriles), `City` con culling por `THREE.Frustum`; `EntityProxy` (robot 79 m, criatura 62 m) con área reservada; `ScaleReferences`; `ReferenceOverlay`; `tools/camera-match.mjs` y `tools/project.mjs`.
- **Aprender**: grafo de escena, transformaciones, pivote de una caja, cámara estenopeica (FOV, focal en píxeles, horizonte, puntos de fuga), proyección mundo → pantalla (`Vector3.project`), frustum, generación procedimental reproducible.
- **Entregable**: con el overlay activo, el horizonte, la fuga de la avenida, el podio con su torre, el primer plano y la criatura coinciden con la referencia; el robot está en su sitio con su altura canónica (79 m, 1.4 veces más grande que en la ilustración, por decisión de diseño).
- **Ampliación (mar)**: `CoastLine`, `Waterfront` y `Sea` cierran el escenario detrás del Kaiju; `FlankZone` y las colinas cierran los lados. `SideStreetPlanner` viste las calles secundarias. `WaterfrontPlanner` añade el detalle y la luz (puerto al oeste; noria, barcos y faro al este). Ver [docs/METODOLOGIA_GREYBOX_MAR.md](docs/METODOLOGIA_GREYBOX_MAR.md).
- **Preguntas**: ¿Por qué se escala la geometría con `mesh.scale` y no se crea una geometría nueva por edificio?

### Fase 3 · Rendimiento: instanciado
- **Hacer**: pasar los edificios a `InstancedMesh` (una geometría, una matriz por edificio). Medir con `renderer.info` y `Stats`.
- **Hecho**: `BuildingInstances` (masas + color por instancia), aceras instanciadas, benchmark en `Renderer` (CPU vs. total con `gl.finish()`), `?instancing=0`, `?culling=0` y `?bench` para comparar. Ver [docs/RENDIMIENTO.md](docs/RENDIMIENTO.md).
- **Aprender**: qué es un *draw call*, CPU-bound vs. GPU-bound, matrices de instancia, `frustum culling`.
- **Entregable**: de cientos de draw calls a unos pocos; comparación de FPS antes/después. ✅ De ~1200 a 34 draw calls en la vista hero, con la misma imagen.
- **Preguntas**: ¿Qué limitación tiene `InstancedMesh` frente a meshes separados?

### Fase 4 · Noche: luz, niebla y color
- **Hacer**: `Environment` + `Lighting` (hemisférica tenue, direccional azulada, farolas puntuales), `FogExp2`, color de fondo, `ACESFilmicToneMapping`, `SRGBColorSpace`, sombras básicas. Cambiar a `MeshStandardMaterial`.
- **Aprender**: modelos de iluminación (Lambert, Phong, PBR), metalness/roughness, coste de cada tipo de luz, *shadow maps* y su cámara, espacio lineal vs. sRGB, *tone mapping*.
- **Hecho**: "looks" en `config.looks` (`noche` y `greybox`, `?look=`) aplicados a renderer, entorno y ciudad; `Sky` con gradiente; `FogExp2` clara; hemisférica + clave con sombras PCF suaves sobre el área hero; farolas instanciadas con 8 `PointLight` reales que siguen a la cámara; albedos por edificio. Ver [docs/METODOLOGIA_ILUMINACION.md](docs/METODOLOGIA_ILUMINACION.md).
- **Entregable**: la ciudad ya "parece de noche" y se pierde en la niebla. ✅ 10 de 14 regiones dentro del ±33 % de la luminancia de la referencia; las demás dependen de las Fases 5, 6 y 8.
- **Preguntas**: ¿Por qué 50 `PointLight` reales serían un problema y cómo lo fingiremos?

### Fase 5 · Primer shader: ventanas procedurales
- **Hacer**: `WindowMaterial` con `ShaderMaterial` (o `onBeforeCompile` sobre `MeshStandardMaterial`); `shaders/includes/random.glsl`; cuadrícula con `fract(uv * pisos)`, marco con `step`, ventana encendida si `random(celda) > umbral`, color cálido o frío. UVs escalados por el tamaño real de cada edificio (atributo de instancia).
- **Aprender**: vertex vs. fragment shader, `uniform`/`attribute`/`varying`, coordenadas UV, funciones GLSL, ruido pseudoaleatorio, atributos por instancia.
- **Hecho**: `WindowMaterial` sobre `MeshStandardMaterial` (conserva luz, sombras y niebla); 5 tipologías medidas en la referencia (residencial, balcones, oficinas, muro cortina, comercial con escaparates) como atributos de instancia; coordenadas en metros desde `instanceMatrix`; antialiasing con `fwidth` y filtrado lejano analítico; interpolación `flat`; vistas de depuración `?windowDebug=1…4`. Ver [docs/METODOLOGIA_VENTANAS.md](docs/METODOLOGIA_VENTANAS.md).
- **Entregable**: rascacielos con miles de ventanas sin ninguna geometría extra. ✅ 11 de 14 regiones dentro del ±33 % (media); mismas draw calls y triángulos que sin ventanas.
- **Preguntas**: ¿Por qué las ventanas se ven estiradas si no se corrigen los UV con la escala?

### Fase 6 · Asfalto mojado y reflejos
- **Hacer**: `WetAsphaltMaterial`: rugosidad baja, *roughness map* con ruido para charcos, *normal map* sutil; aceras y marcas viales; `PMREMGenerator`/environment map para reflejos aproximados. Opcional: `Reflector` en charcos.
- **Aprender**: reflexión especular y rugosidad, mapas de normales y espacio tangente, *environment maps*, por qué los reflejos reales son caros.
- **Hecho**: `WetAsphaltMaterial` (albedo, rugosidad y grano según la humedad; charcos fBm en coordenadas de mundo, por superficie); `Reflections` (CubeCamera + PMREMGenerator desde la avenida, solo en los materiales mojados); pasos de cebra amarillos. Ver [docs/METODOLOGIA_ASFALTO.md](docs/METODOLOGIA_ASFALTO.md).
- **Entregable**: el suelo refleja las luces de forma creíble. ✅ calzada lejana 0.31 → 0.49; greybox idéntico a la Fase 4.
- **Preguntas**: ¿Qué diferencia hay entre reflejar un *envMap* y renderizar la escena reflejada?

### Fase 7 · Neón y letreros
- **Hacer**: `NeonSign` + `NeonMaterial` (emisivo, parpadeo con `sin(time)` y ruido); texto con `CanvasTexture`; colocar letreros en fachadas del edificio de esquina; luces puntuales pocas y estratégicas.
- **Aprender**: emisión vs. iluminación, texturas dinámicas desde canvas, animación por *uniforms*.
- **Hecho**: `NeonMaterial` (HDR, parpadeo por carácter, aditivo con niebla propia), `NeonSign` (CanvasTexture: caja de luz, tubo, emblema, cartel), `Signage` con 12 letreros medidos en la referencia y 4 PointLights estratégicas. Ver [docs/METODOLOGIA_NEON.md](docs/METODOLOGIA_NEON.md).
- **Entregable**: letreros rojo/verde/cian con parpadeo. ✅ podio 0.74 → dentro de ±33 %.
- **Preguntas**: ¿Un material emisivo ilumina a los objetos cercanos? ¿Por qué no?

### Fase 8 · Post-procesado: Bloom
- **Hacer**: `PostProcessing` con `EffectComposer` → `RenderPass` → `UnrealBloomPass` → `OutputPass`; parámetros en la GUI; resize del composer. Opcional: *bloom selectivo* por capas.
- **Aprender**: *render targets* (renderizar a textura), cadena de passes, umbral de luminancia, HDR, por qué el tone mapping va al final.
- **Hecho**: `PostProcessing` (RenderPass HalfFloat + MSAA → UnrealBloomPass → OutputPass); el tone mapping pasa al OutputPass; `look.bloom` (null en greybox → render directo). Ver [docs/METODOLOGIA_POSTPROCESADO.md](docs/METODOLOGIA_POSTPROCESADO.md).
- **Entregable**: el "glow" característico de la imagen de referencia. ✅ umbral 2: neón y farolas con halo; greybox idéntico.
- **Preguntas**: ¿Por qué el bloom necesita valores de color mayores que 1.0?

### Fase 9 · Lluvia
- **Hacer**: `Rain`: miles de partículas (`Points` o líneas finas instanciadas) con posición inicial aleatoria; caída calculada en el **vertex shader** con `mod(posición - velocidad * tiempo, altura)`; volumen que sigue a la cámara; mezcla aditiva; ligera inclinación por viento.
- **Aprender**: sistemas de partículas en GPU, `BufferAttribute` personalizados, `depthWrite`/`blending`, por qué animar en GPU y no en JS.
- **Hecho**: `Rain` (24 000 estrías en un `InstancedBufferGeometry`, caída y envoltura con `mod` alrededor de la cámara en el vertex shader, ancho mínimo de 1 píxel), ondas de gotas en los charcos (`WetAsphaltMaterial`), preset `suelo`. Ver [docs/METODOLOGIA_LLUVIA.md](docs/METODOLOGIA_LLUVIA.md).
- **Entregable**: lluvia densa a 60 FPS. ✅ 1 draw call; funciona en todas las vistas.
- **Preguntas**: ¿Qué cuesta más: mover 20 000 partículas en JS o en el shader? ¿Por qué?

### Fase 10 · Atmósfera: cielo y reflectores
- **Hacer**: `Sky` con gradiente y nubes por fBm; `Searchlights` con conos `ConeGeometry` abiertos, `BeamMaterial` aditivo con fresnel y desvanecimiento por distancia; movimiento lento.
- **Aprender**: ruido fBm, efecto fresnel (normal · vista), volumetría falsa vs. real (*ray marching*), orden de transparencias.
- **Hecho**: `Sky` con gradiente calibrado + nubes fBm con *domain warping* en un plano de nubes iluminado por la ciudad; `Searchlights` (3 conos que barren el cielo) con `BeamMaterial` (fresnel invertido, dispersión hacia delante, aditivo de doble cara). Ver [docs/METODOLOGIA_ATMOSFERA.md](docs/METODOLOGIA_ATMOSFERA.md).
- **Entregable**: haces de luz atravesando la lluvia y un cielo de tormenta. ✅
- **Preguntas**: ¿Por qué un cono transparente se ve mal desde dentro y cómo se soluciona?

### Fase 11 · Escala humana y detalle de la escena principal
- **Plan**: [docs/PLAN_DETALLES.md](docs/PLAN_DETALLES.md): secciones `S0`–`S6` y franjas de la avenida, IDs de edificios (`H01`–`H07`, `AI-xx`, `AD-xx`), catálogo de mobiliario y vehículos, reglas de distribución, partitura anti-monotonía y sprints D0–D6. Desde aquí el desarrollo es ágil: costes estimados, sin benchmarks.
- **Hecho (D3–D4)**: vehículos abandonados con color por instancia y faros (coche, taxi, furgoneta, autobús y tranvía de dos pisos); plantas bajas, rótulos, toldos, aires acondicionados y azoteas de H01–H05, AD-03 y AD-04 desde `buildingOverrides`.
- **Hecho (D0–D2)**: secciones y franjas (`?sections=1`), IDs de edificio (`?ids=1`, `buildingOverrides`), rejilla de ocupación y planner de mobiliario, farolas migradas, barandillas de barrotes, bolardos, bancos, papeleras, maceteros; pasos de cebra en todos los cruces, líneas de detención, caja amarilla, balizas *keep left* y semáforos con ciclo en el shader. Sistemas: [docs/SISTEMAS.md](docs/SISTEMAS.md#fase-11--escala-humana-sprints-d0d4).
- **Hacer**: `BuildingFactory` con varios tipos (torre simple, torre con retranqueos, edificio bajo comercial); azoteas, antenas con luz roja, aparatos de aire acondicionado; `mergeGeometries`; LOD para lejanos.
- **Aprender**: composición de geometría, fusión de buffers, nivel de detalle, variación procedimental controlada.
- **Entregable**: un *skyline* variado y denso como el de la imagen.
- **Preguntas**: ¿Cuándo conviene fusionar geometrías y cuándo instanciar?

### Fase 12 · Personajes de Blender

Adaptada al ver el modelo real (Gipsy Danger, 5 mallas, 47 huesos, clip `Caminar`). El plan original pedía un
cubo animado de prueba; ya no hace falta, porque se prueba con el propio Jaeger.

**12a · Preparar el escenario (hecho)**
- `Entity`: el modelo si está en `public/models`, su volumen si no. Nada más en el proyecto distingue uno de otro.
- `Resources`: recursos `optional`; sin el `.glb`, la escena arranca igual.
- El modelo se escala a 79 m con los pies en y = 0, se vuelve opaco y recibe reflejos, sombras y focos.
- Los pasos salen de la distancia recorrida, no del reloj: el pie de apoyo no patina.
- `tools/stage-report.mjs`: con los brazos ocupa ~53 m de ancho y cabe en la avenida con ~4 m de margen.
  Centro válido entre x = −14 y −2: fuera de ahí roza edificios.
- Sin mobiliario bajo los pies reales (`footprint`), combate y cámara `combate` recolocados.

**12b · Colocar el Jaeger (hecho)**
- En Blender mide 79 m reales (1 unidad = 1 m): se escala la armature, sin *Apply Scale*, que rompería la animación.
- Exportado a `public/models/jaeger.glb` (glTF Binary, +Y arriba, animaciones por acciones; ~2 MB).
- Para actualizarlo, exportar otra vez con el mismo nombre. Queda por afinar `surface` (metal).

**12c · Después**
- Clips `Reposo` y `Golpe`: hoy, parado, usa la pose de reposo, y al golpear se inclina el cuerpo entero.
- Hecho: reactor del pecho (`motor` en `cityPlan`: gira, emite y lleva una luz naranja) y llegada por la avenida
  (`Entrance`, tecla J). Quedan las luces del visor y las pisadas en el asfalto.

**12d · Colocar el Kaiju (hecho)**
- Otachi, en `public/models/kaiju.glb` (~6 MB), con el clip `Reposo` (8 s, en bucle). En Blender mide 62 m; en la
  escena, 50 m: más grande, los brazos y la cola no caben en la avenida.
- El reposo se activa con la llegada (J), con el combate (K) o con «Animar Kaiju» (I).
- Sin clip de caminar: en el combate espera en su sitio y es el Jaeger quien da cuatro pasos hacia él.
- `clearingAt`: el hueco sin edificios no se mueve con el personaje, para no rebarajar la ciudad.
- `tools/stage-report.mjs` lo comprueba con cajas (`tools/data/kaiju-volume.json`), no por alturas: es más largo que alto.
- Queda su clip `Caminar`.

**12e · Pelea (hecha; falta la cámara de cine)**
- 3 estados y 3 golpes de cada uno, coordinados. Ver [docs/PLAN_PELEA.md](docs/PLAN_PELEA.md).

- **Aprender**: formato glTF/GLB, compresión Draco, jerarquías importadas, *skinning* y clips de animación, flujo Blender → web (escala, ejes, *apply transforms*, materiales PBR).
- **Entregable**: el Jaeger animado y con sombras en el sitio de su volumen.
- **Preguntas**: ¿Por qué un modelo exportado puede aparecer 100 veces más grande o tumbado? ¿Por qué el clip de caminar avanza con los metros y no con los segundos?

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
