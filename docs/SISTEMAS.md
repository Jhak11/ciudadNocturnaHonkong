# Sistemas del proyecto y cómo reutilizarlos

Este documento es el catálogo de los **mecanismos** construidos fase a fase: qué problema resuelve
cada uno, dónde vive, cuál es su interfaz y cómo se reutiliza en lo que viene (Jaeger y Kaiju de
Blender, lluvia, atmósfera, otras zonas de la ciudad). Las metodologías detalladas de cada fase están
en los otros documentos de `docs/`; aquí está lo que queda **como herramienta**.

> **Principio rector.** Construimos un *escenario*, no una imagen. La referencia guía proporciones,
> colores y ambiente, pero todo sistema debe funcionar desde cualquier punto de vista: la cámara
> hero es la vista principal, no la única. Por eso se prefieren técnicas que dependen de la cámara
> *actual* (luces que la siguen, lluvia alrededor de ella) a las que dependen de un encuadre fijo.

---

## Mapa rápido

| Sistema | Fase | Archivo(s) | Reutilizar para… |
|---|---|---|---|
| Motor (Engine, Time, Sizes, Renderer) | 1 | `src/core/` | cualquier escena nueva: es independiente de la ciudad |
| Carga de recursos | 1 | `core/Resources.js`, `config/sources.js` | los `.glb` del Jaeger y el Kaiju, texturas |
| Debug (lil-gui + Stats) y parámetros URL | 1 | `utils/Debug.js`, `core/Engine.js` | exponer los parámetros de cada sistema nuevo |
| Cámara: presets, órbita y vuelo libre | 1, 2, 6 | `core/CameraManager.js`, `core/FlyNavigation.js` | recorrer el escenario, nuevas vistas guardadas |
| Escala real y medidas | 2 | `config/measurements.js`, `helpers/ScaleReferences.js` | dimensionar todo objeto nuevo en metros |
| Camera match (píxel ↔ metro) | 2 | `tools/camera-match.mjs`, `tools/project.mjs` | colocar cosas vistas en una imagen |
| Plan de datos + generador procedural | 2 | `config/cityPlan.js`, `world/city/layout/` | nuevas zonas o ciudades sin tocar el código 3D |
| Costa: polilínea + perfiles barridos | 2 (mar) | `layout/CoastLine.js`, `city/Waterfront.js`, `utils/polyline.js` | ríos, canales, muros, viaductos: todo lo que siga una línea |
| Proxies de entidades | 2 | `world/entities/EntityProxy.js` | reservar espacio a cualquier modelo futuro |
| Instanciado | 3 | `city/BuildingInstances.js`, `streetscape/Streetscape.js` | cualquier objeto repetido (coches, gotas, antenas) |
| Looks (perfiles de aspecto) | 4 | `config.looks`, `World.applyLook` | tratamientos distintos, como el greybox. La hora y el clima **no** son looks: `applyLook` recompila |
| Iluminación que sigue a la cámara | 4 | `environment/Lighting.js` | cualquier conjunto grande de luces "falsas" |
| Ampliar MeshStandardMaterial (`onBeforeCompile`) | 5, 6, 7 | `materials/*.js`, `shaders/` | cualquier efecto de superficie que deba conservar PBR, sombras y niebla |
| Biblioteca GLSL | 5, 6 | `shaders/includes/` | ruido y azar en todos los shaders |
| Atributos por instancia | 5 | `BuildingInstances.js`, `shaders/windows/` | variar cada copia de un InstancedMesh en el shader |
| Environment map capturado | 6 | `environment/Reflections.js` | reflejos en el Jaeger (metal), charcos, cristales |
| Luz propia de cada edificio y contornos LED | — | `city/layout/BuildingLights.js`, `shaders/windows/fragment_outline.glsl`, `config.facades.lights` y `outlines` | dar a un edificio su `light` u `outline` en `cityPlan.hero`; líneas de luz sin geometría |
| Reparto de ventanas sin repetir entre vecinos | — | `city/layout/WindowStyles.js`, `config.facades.styles` | añadir una tipología: una rama en `fragment_shapes.glsl`, su ficha en `windows` y su nombre en `styles` |
| Interior falso tras las ventanas (interior mapping) | — | `shaders/windows/fragment_interior.glsl`, `interiors` en `config/quality.js` | escaparates, cabinas del ferri: profundidad sin triángulos |
| Calles secundarias | — | `city/layout/StreetNetwork.js`, `streetscape/placement/SideStreetPlanner.js`, `config/streetscape.js` → `sideStreets` | recorrer tramos y cruces para coches, mobiliario o tráfico |
| Plantas bajas de toda la ciudad | — | `city/layout/ShopFronts.js` (qué), `streetscape/placement/ShopStreetPlanner.js` (dónde), `GroundFloor.js` (cómo, compartida con `DressingPlanner`), `cityPlan.shopFronts` | otro barrio o negocio son datos; `placement/facade.js` sirve para colgar piezas en cualquier cara |
| Formas de edificio, antes y después | — | `city/layout/BuildingForms.js`, `RoofForms.js`, `cityPlan.forms`, `City.setForms` | otra forma es un método que devuelve cajas y su peso en los datos; comprobar con `tools/forms-report.mjs` |
| Volumen de fachadas y azoteas | — | `streetscape/placement/FacadePlanner.js`, `RoofPlanner.js`, `BuildingVolumes.js` (choques), `streetscape/BuildingProps.js` (piezas) | otra pieza es un método en `BuildingProps` y una línea en `config/streetscape.js` (`facades`, `roofs`); comprobar con `tools/details-report.mjs` |
| Letreros desde datos + CanvasTexture | 7 | `city/NeonSign.js`, `city/Signage.js` | cualquier texto o imagen generada en el navegador |
| Post-procesado (bloom) | 8 | `postprocessing/PostProcessing.js` | cualquier efecto de pantalla (viñeta, grano, aberración) |
| Partículas en GPU | 9 | `environment/Rain.js`, `shaders/rain/` | nieve, chispas, ceniza, polvo |
| Cielo con nubes procedurales | 10 | `environment/Sky.js`, `shaders/sky/` | otros climas (despejado, amanecer) solo con datos |
| Volumen de luz falso | 10 | `materials/BeamMaterial.js`, `environment/Searchlights.js` | luces del Jaeger, faros en la lluvia, rayos de linterna |
| Drones con reflector (órbita + amortiguado) | 10 | `environment/drones/`, `environment/Searchlights.js` | helicópteros, cámaras que siguen a un objetivo, cualquier cosa que deba moverse suave |
| Colocación por reglas + rejilla de ocupación | 11 | `world/streetscape/placement/`, `config/streetscape.js` | coches, escombros, gente: todo lo que se reparte por la calle |
| IDs de edificio + overrides | 11 | `layout/BuildingIds.js`, `cityPlan.buildingOverrides` | personalizar un edificio concreto sin tocar la semilla |
| Estado animado en el shader (semáforos) | 11 | `materials/SignalMaterial.js`, `shaders/signals/` | luces intermitentes, letreros que parpadean, alarmas |
| Manejar a un gigante en tercera persona | — | `world/entities/GiantWalk.js`, `world/entities/Pilot.js`, `core/ChaseNavigation.js` | otro personaje con `envelope`, `step` y clip de caminar; comprobar con `tools/stage-report.mjs` |
| Caminar con colisiones | — | `world/WalkMap.js`, `core/WalkNavigation.js` | cualquier personaje que deba moverse por la ciudad |
| Hora del día (15 fases) | — | `config/daytime.js`, `world/DayCycle.js`, `world/Atmosphere.js` | otra fase es un bloque de datos; comprobar con `tools/day-report.mjs` |
| Cielo compartido por shaders | — | `materials/skyUniforms.js`, `shaders/includes/sky.glsl` | cualquier material que deba reflejar el cielo sin environment map |
| Clima, relámpagos y apagón | — | `world/Atmosphere.js`, `config/interaction.js` | un clima nuevo es una línea de datos |
| Estado e interfaz | — | `state/`, `interaction/`, `ui/` | cualquier control nuevo: escribe en `SceneState` |
| Comparador de fases | — | `postprocessing/GreyboxCurtain.js` | enseñar dos tratamientos de la misma escena sin recompilar |
| Minimapa del *frustum culling* | — | `helpers/CullingProbe.js`, `ui/CullingMap.js` | enseñar o depurar qué dibuja la cámara |
| Sonido sintetizado | — | `audio/Soundscape.js` | efectos con posición, sin archivos |
| Validación | 2–11 | `tools/compare-regions.py`, `Renderer.benchmark` | comprobar regresiones y coste |

---

## Fase 1 · El motor

**Qué es.** `Engine` es un *singleton*: `new Engine()` devuelve siempre la misma instancia, así cualquier
clase obtiene la escena, la cámara o el tiempo sin pasarlos por parámetro. Crea y conecta:

- `Sizes` (ancho, alto, pixelRatio; evento `'resize'`)
- `Time` (`delta` y `elapsed` con `THREE.Timer`; evento `'tick'`)
- `CameraManager`, `Renderer`, `Resources`, `World`, `Debug`

El bucle es `renderer.setAnimationLoop → time.tick → engine.update`, y `update` llama en orden a
cámara → mundo → render.

**Contrato de cada sistema** (lo que se espera de una clase nueva):

```js
class MiSistema {
    constructor() { this.engine = new Engine() /* crea objetos, se añade a la escena */ }
    setDebug(folder) { /* controles en la GUI; nada si folder es null */ }
    update(delta, elapsed) { /* por frame; barato */ }
    dispose() { /* libera geometrías, materiales, texturas y listeners */ }
}
```

**Reutilizar.** El directorio `core/` no sabe que existe una ciudad: se puede copiar a otro proyecto
tal cual. Para un sistema nuevo (p. ej. `Rain`) basta con crearlo en `World` y llamar a su `update`.

## Fase 1 · Recursos

`Resources` carga lo listado en `config/sources.js` con un `LoadingManager` (texturas, GLTF, Draco) y
emite `'progress'` y `'ready'`. `World` se construye al recibir `'ready'`.

**Reutilizar para los modelos de Blender:**

```js
// config/sources.js
{ name: 'jaegerModel', type: 'gltf', path: '/models/jaeger.glb', optional: true }
// config/cityPlan.js → entities.jaeger
model: { source: 'jaegerModel', clips: { walk: 'Caminar' }, hide: [...], feet: [...], surface: {...} }
```

El decodificador Draco solo se descarga si un `.glb` está comprimido con Draco.

## Fase 1 · Debug y parámetros URL

`Debug` existe solo con `#debug` en la URL: crea `lil-gui` y `Stats`. `debug.folder(name)` devuelve
una carpeta o `null`, así que cada clase escribe `setDebug(folder)` sin comprobar si hay GUI.
Los parámetros `?preset=`, `?look=`, `?nav=`, `?bench`, `?culling=`… se leen con `URLSearchParams`
y están documentados en el README.

**Reutilizar.** Todo valor que se ajuste a ojo debe tener control en la GUI *y* valor por defecto en
`config.js`: se ajusta en vivo y se copia el valor final a la configuración.

## Fases 1, 2 y 6 · Cámara y navegación

- **Presets** (`config.camera.presets`): posición, objetivo y fov con nombre (`hero`, `aerea`,
  `planta`, `peaton`, `avenida`). `applyPreset(name)` y `?preset=`. Para guardar una vista nueva:
  colocar la cámara, pulsar **Cámara → Imprimir posición** y copiar el resultado al config.
- **Órbita** (OrbitControls): para inspeccionar un objeto. El zoom se frena al acercarse al
  objetivo porque avanza una fracción de la distancia que queda.
- **Vuelo libre** (`FlyNavigation`): para *recorrer* el escenario. Velocidad constante en m/s
  (`posición += dirección × velocidad × delta`), independiente de la distancia y de los FPS.
  Tecla **F** o `?nav=vuelo`.

**Reutilizar.** `FlyNavigation` solo necesita una cámara y un elemento DOM: sirve para cualquier
escena. Para recorridos automáticos (Fase 12) se pueden interpolar presets.

## Fase 2 · Escala real, greybox y camera match

- **1 unidad = 1 metro.** Todas las medidas salen de `measurements.js` (plantas, carriles, ancho de
  vía del tranvía, Jaeger 79 m, Kaiju 50 m). Un objeto nuevo se dimensiona con esos valores, no "a ojo".
- **ScaleReferences**: cuadrícula de 10 m, regla vertical, persona, coche y autobús. Visible en el
  look greybox; sirve para comprobar que lo importado de Blender tiene la escala correcta.
- **Camera match**: `tools/camera-match.mjs` lanza el rayo de la cámara por un píxel de la
  referencia y lo corta con un plano conocido (suelo, fachada) → coordenadas en metros.
  `tools/project.mjs` hace lo contrario: metros → píxel.

**Reutilizar.** Para colocar cualquier cosa que aparezca en una imagen (un letrero, una antena, la
pose del Jaeger): medir su píxel, elegir el plano que la sostiene y obtener el punto 3D. Funciona
con cualquier imagen si se conoce su cámara (altura, orientación, fov).

## Fase 2 · Plan de datos y generador procedural

La ciudad se describe en `cityPlan.js` (datos) y la genera `CityPlanner` (lógica pura, sin Three.js,
ejecutable en Node). Tres zonas:

| Zona | Cómo se genera | Archivo |
|---|---|---|
| Hero | edificios medidos y colocados a mano | `layout/HeroZone.js` |
| Media | manzanas → lotes → alturas aleatorias por bandas | `layout/MidgroundZone.js` |
| Horizonte | siluetas altas a 1–2 km | `layout/SkylineZone.js` |

Cada edificio sigue la **regla de las 3 masas** (`BuildingMassing.js`): podio → torre → coronación.
El azar usa `utils/Random.js` (mulberry32 con semilla): la misma semilla da siempre la misma ciudad.
`utils/rect.js` reúne la geometría 2D de rectángulos `[x0, z0, x1, z1]`.

**Reutilizar.**
- Otra zona de la ciudad: añadir manzanas o edificios en `cityPlan.js`, sin tocar el código 3D.
- Probar el plan sin navegador: `node` + `CityPlanner` (así se hicieron los rayos de la Fase 7).
- Reservar espacio: los `clearance` de las entidades apartan edificios alrededor del Jaeger y el Kaiju.

## Costa, mar y litoral

`cityPlan.coast.shore` es una polilínea de oeste a este con la tierra a la izquierda. `CoastLine` la convierte
en el polígono que recorta el asfalto y en tramos con un tipo de borde; `Waterfront` barre un perfil
`[[desplazamiento, y], …]` por cada tramo. `Sea` es un plano mayor que `camera.far`. Detalle en
[METODOLOGIA_GREYBOX_MAR.md](METODOLOGIA_GREYBOX_MAR.md).

**Mar.** `Sea` elige entre un plano (greybox) y `sea/Ocean`, un `Reflector` con malla y shader propios.
Se ajusta en `config.looks.noche.sea` y en la GUI (*Entorno → Mar*); `?sea=0` lo desactiva para comparar.
Por qué está hecho así: [METODOLOGIA_MAR.md](METODOLOGIA_MAR.md).

**Reutilizar.** Para mover la costa basta con cambiar puntos y ejecutar `node tools/coast-report.mjs`.
Un borde nuevo (playa, dique) es otro perfil para `#sweep`. Los detalles salen de `WaterfrontPlanner`, que
escribe en las mismas listas que la avenida: cualquier zona nueva que haga lo mismo hereda luces reales, lluvia,
niebla y letreros. `lightPool` sirve para fingir luz en el suelo lejos de la cámara.

## Fase 2 · Proxies de entidades

`EntityProxy` dibuja un volumen con la altura y el área reales de cada criatura (`cityPlan.entities`),
proyecta sombra y se mueve desde la GUI. `?proxies=0` los oculta.

**Reutilizar.** `Entity` pone el `.glb` en el lugar del volumen: misma posición, rotación y altura. El volumen
sigue debajo sin dibujarse: corta los haces de los drones, recibe los clics (lanzar rayos contra una malla con
huesos es caro) y reaparece en el lado greybox del comparador. `node tools/stage-report.mjs` avisa si roza edificios.

## Fase 3 · Instanciado

`InstancedMesh` dibuja N copias de una geometría en **una** draw call: cada copia tiene su matriz
(`setMatrixAt`) y su color (`setColorAt`). Resultados: 1180 → 34 draw calls en la vista hero.
`mergeGeometries` une piezas estáticas distintas (avenida) en una sola geometría.

**Recorte en la generación (`cameraCulling`).** En la Fase 3 se construía solo lo que veía la
cámara hero. Desde que el escenario se recorre libremente está **desactivado**: la ciudad completa
añade un 30 % de triángulos y ninguna draw call. Se puede activar con `?culling=1` para comparar.
El recorte por frame lo sigue haciendo Three.js (`frustumCulled`) objeto a objeto.

**Coste a tener en cuenta.** Un InstancedMesh se recorta como un único objeto: si una copia es
visible, se dibujan todas. Menos draw calls a cambio de más triángulos.

**Sectores.** Por eso `Streetscape` parte los detalles pequeños en una malla por tipo y sector: el litoral cada 300 m
en x y la avenida cada 500 m en z, con la escena principal entera en uno. Los sectores lejanos no se dibujan
(`DRAW_DISTANCE`). La tecla **V** lo enseña en directo.

**Reutilizar.** Patrón para cualquier objeto repetido:

```js
const mesh = new THREE.InstancedMesh(geometry, material, count)
for (let i = 0; i < count; i++) {
    matrix.compose(position, quaternion, scale)
    mesh.setMatrixAt(i, matrix)
}
mesh.instanceMatrix.needsUpdate = true
```

Candidatos: coches lejanos, aires acondicionados, antenas, gotas de salpicadura.

## Fase 4 · Looks (perfiles de aspecto)

Un *look* es un objeto en `config.looks` con todo lo que define el aspecto: tone mapping y exposición,
cielo, niebla, luces, colores de superficie y los interruptores de cada fase (`windows`, `wetness`,
`reflections`, `signs`…). `World.applyLook(name)` lo reparte entre `Renderer`, `Environment` y `City`,
y marca los materiales para recompilar (niebla y sombras cambian el código del shader).

**Reutilizar.** Cada fase nueva añade su interruptor al look `noche` y lo deja apagado en `greybox`,
así el greybox sigue siendo la referencia de proporciones. Un look `tormenta` o `amanecer` sería un
objeto más en el config, sin código nuevo.

## Fase 4 · Iluminación que sigue a la cámara

Hay cientos de farolas, pero solo 8 `PointLight` reales: cada luz real se evalúa en el shader de
*todos* los materiales iluminados. `Lighting.update(camera)` calcula un punto de interés delante de
la cámara y mueve las 8 luces a las farolas más cercanas a él. Las demás cabezas de farola son
emisivas (brillan pero no iluminan).

**Reutilizar.** Es independiente del encuadre: funciona en cualquier vista. Mismo patrón para los
faros de coches, las luces del Jaeger o los reflectores (Fase 10): pocas luces reales cerca de la
cámara y el resto falso.

## Fases 5, 6 y 7 · Ampliar MeshStandardMaterial

**El mecanismo más reutilizable del proyecto.** En vez de escribir un `ShaderMaterial` desde cero (y
perder iluminación PBR, sombras, niebla y tone mapping), se hereda de `MeshStandardMaterial` y se
inyecta código GLSL en puntos concretos de su shader con `onBeforeCompile`:

```js
class MiMaterial extends THREE.MeshStandardMaterial {
    constructor(params) {
        super(params)
        this.uniforms = { uTime: { value: 0 } }
        this.onBeforeCompile = (shader) => {
            Object.assign(shader.uniforms, this.uniforms)
            shader.fragmentShader = shader.fragmentShader.replace(
                '#include <roughnessmap_fragment>',
                '#include <roughnessmap_fragment>\n' + miCodigo
            )
        }
    }
    customProgramCacheKey() { return 'mi-material-v1' } // programa propio, no compartido
}
```

| Punto de inserción | Qué se puede cambiar | Usado en |
|---|---|---|
| `<common>` | declarar uniforms, varyings y funciones | todos |
| `<begin_vertex>` | posición del vértice (`transformed`) | ventanas, asfalto |
| `<map_fragment>` | color base (`diffuseColor`) | ventanas, asfalto, neón |
| `<roughnessmap_fragment>` | rugosidad (`roughnessFactor`) | ventanas, asfalto |
| `<normal_fragment_maps>` | normal (`normal`) | asfalto |
| `<emissivemap_fragment>` | emisión (`totalEmissiveRadiance`) | ventanas |
| `<fog_fragment>` | niebla | neón aditivo |

Reglas aprendidas:
- Comprobar que el marcador existe (`WindowMaterial.#inject` lanza un error si no): si Three.js
  cambia sus chunks, se sabe al momento.
- Los uniforms compartidos se pasan **por referencia** (`static shared = { uWetness: {...} }`): un
  solo control de la GUI cambia todos los materiales.
- Los trozos GLSL viven en `src/shaders/<efecto>/`; `vite-plugin-glsl` resuelve `#include ../includes/x.glsl`.

**Reutilizar.**
- Jaeger: metal mojado (`WetAsphaltMaterial` con otro color, o un material propio que baje la
  rugosidad con la lluvia), luces del pecho como emisión animada.
- Kaiju: piel con brillo bioluminiscente (emisión con ruido y tiempo).
- Cualquier superficie de la ciudad que deba mojarse.

## Fase 5 · Biblioteca GLSL y atributos por instancia

- `shaders/includes/random.glsl`: `hash12`/`random` (azar estable por celda).
- `shaders/includes/noise.glsl`: `valueNoise` y `fbm` (5 octavas).
- **Atributos por instancia** (`InstancedBufferAttribute`): cada copia de un InstancedMesh lleva sus
  datos al shader (`aWindow` = plantas, crujías, % encendido, semilla). Se leen como `attribute` y
  se pasan al fragment como `flat varying` (sin interpolar: valores exactos por instancia).
- **Coordenadas en metros** desde la escala de `instanceMatrix`: los patrones no se estiran con el
  tamaño del edificio.
- **Antialiasing analítico**: `fwidth` mide cuánto cambia una coordenada por píxel; si un detalle es
  menor que un píxel, se sustituye por su valor medio (sin moiré a distancia).

**Reutilizar.** Variar lo instanciado sin más draw calls (color de coches, fase del parpadeo de
antenas); ruido para charcos, nubes (Fase 10) y piel del Kaiju.

## Fase 6 · Environment map capturado

`Reflections` captura la escena con una `CubeCamera` (6 renders) y la prefiltra con
`PMREMGenerator` (un nivel de desenfoque por rugosidad). Se asigna solo a los materiales mojados y
se recaptura al construir la ciudad o cambiar de look, nunca por frame.

**Limitación y solución.** El reflejo es el visto desde un punto. Para que el escenario sea
navegable, `World` lo **recaptura cuando la cámara se aleja** más de `followDistance` (150 m) del
punto de captura, a nivel de calle bajo la cámara y como mucho cada 2 s.

**Reutilizar.** El metal del Jaeger necesita un envMap para no verse negro: se le asigna
`reflections.envMap` (o una captura propia desde su posición).

## Fase 7 · Letreros desde datos

- `cityPlan.signs`: cada letrero es un dato (tipo, texto, colores, posición, tamaño, orientación,
  parpadeo, luz).
- `NeonSign`: dibuja en un `<canvas>` con la API 2D (texto, tubos con halo, emblemas, carteles) y lo
  usa como `CanvasTexture`. Letreros iguales comparten textura.
- `NeonMaterial`: `MeshBasicMaterial` con color HDR y parpadeo por carácter en el shader. Mezcla
  aditiva con niebla propia (se apaga en vez de teñirse).
- `Signage`: crea los letreros y una `PointLight` solo para los grandes.

**Reutilizar.**
- Más letreros: añadir datos, no código.
- `CanvasTexture` sirve para cualquier imagen generada: pantallas gigantes, matrículas, carteles
  de "evacuación" animados (redibujar el canvas y `texture.needsUpdate = true`).
- `NeonMaterial` sirve para las luces del Jaeger y de vehículos.

## Fase 8 · Post-procesado

`PostProcessing` encadena passes sobre la imagen: `RenderPass` (escena → textura HDR HalfFloat con
MSAA), `UnrealBloomPass` y `OutputPass` (exposición, tone mapping y sRGB, una sola vez y al final).
`look.bloom = null` desactiva la cadena (render directo).

**Reutilizar.** Añadir un pass es `composer.addPass(pass)` **antes** del `OutputPass`: viñeta, grano
de película, aberración cromática o un `ShaderPass` propio (p. ej. gotas en la lente). Para un
*bloom selectivo* (solo el neón), se renderiza una capa (`layers`) aparte y se combina.

## Fase 9 · Partículas en GPU

`Rain`: un quad instanciado N veces con atributos estáticos por instancia (`aOffset`, `aSeed`). El
vertex shader calcula la posición con el tiempo y la envuelve con `mod` en una caja centrada en la
cámara. La CPU solo actualiza dos uniforms por frame. Detalles: ancho mínimo de un píxel con
opacidad compensada, mezcla aditiva, niebla que apaga.

**Reutilizar.** Cambiando velocidad, forma y fragment shader: nieve (lenta, con oscilación lateral),
ceniza, chispas del combate (velocidad radial desde un punto y gravedad) o polvo. Las ondas de los
charcos (`rippleSlope` en `shaders/asphalt/fragment_pars.glsl`) son un patrón reutilizable de
"eventos aleatorios por celda": por ejemplo, para el parpadeo de luces de la ciudad.

## Fase 10 · Atmósfera

- **Cielo** (`Sky`): un `ShaderMaterial` que conserva el gradiente calibrado (colores por vértice) y
  suma nubes en un **plano de nubes** (`dir.xz / dir.y`). Las nubes usan fBm con *domain warping* y
  se iluminan desde abajo con el color de la ciudad. Todo se controla con datos: `look.clouds`
  (cobertura, escala, viento, colores).
- **Haces** (`BeamMaterial`): un cono abierto con brillo `pow(|N·V|, k)` (fresnel invertido),
  desvanecimiento a lo largo, dispersión hacia delante, mezcla aditiva y doble cara.

- **Drones** (revisión): los haces ya no salen del suelo. Tres drones (`drones/DroneModel.js`,
  procedural, de ~3 m) orbitan el centro de las entidades y apuntan al Jaeger, al Kaiju o alternan
  (`swap`). Estabilidad: la dirección del haz y la actitud del dron se acercan a su objetivo con un
  **amortiguado exponencial** `lerp(actual, objetivo, 1 − e^(−Δt/τ))`, independiente de los FPS; el
  punto de mira deriva con dos senos lentos. Cada haz lleva un `SpotLight` sin sombras con el mismo
  eje: la mancha de luz se mueve sobre lo que ilumina. Intensidades ajustables en la GUI
  (Entorno → Cielo y reflectores). **Oclusión**: un raycast desde la lente (contra las entidades y
  el plano del suelo) da el primer impacto y el cono, de largo 1, se escala *uniformemente* hasta ahí
  (conserva la apertura; el shader mide el degradado en metros desde la fuente). Los focos proyectan
  sombra, pero su cámara de sombra solo ve la capa `Layers.entityShadow` (`src/world/Layers.js`):
  cada shadow map dibuja solo al Jaeger y al Kaiju. **Edificios** (`drones/Obstacles.js`): las ~260
  masas de la zona de los drones como cajas; el haz se corta con un rayo–caja analítico (método de
  las *slabs*) y la sombra la hace un mesh simplificado de esas cajas (~2.100 triángulos) que vive
  SOLO en la capa `entityShadow`: ni la cámara, ni el reflejo, ni la luz clave lo dibujan. Coste
  estimado: ~0.2 ms de CPU por frame y 3 shadow maps diminutos (frente a ~110.000 triángulos por
  foco si se usara la ciudad real). Los drones no bajan de techo + `clearance`: consultan un campo
  de alturas (celdas de 5 m) bajo ellos y en los próximos 6 s de órbita, con la altitud amortiguada.
  Nota: en Chrome headless con SwiftShader los haces y los focos
  no se ven; hay que comprobarlos en un navegador con GPU.

**Reutilizar.** Un look "amanecer" o "despejado" es otro objeto `clouds` en el config. El
`BeamMaterial` sirve para los faros del Jaeger, los haces de los helicópteros o la luz de un vehículo
atravesando la lluvia. Basta con otro cono, otro color y otra intensidad.

## Fase 11 · Escala humana (sprints D0–D4)

Plan: `docs/PLAN_DETALLES.md`. Mismo patrón que la ciudad: **datos → planner puro → Three.js**.

- **Secciones y franjas** (`placement/Sections.js`): la escena principal se divide a lo largo en
  secciones S0–S6 (entre calles transversales) y a lo ancho en franjas derivadas de las bandas de la
  avenida más las aceras (AI, TR, MV, P2, MC, P3, IP, P4, AD). Los cruces (X…) se detectan como los
  huecos entre filas de manzanas. Toda colocación lleva su etiqueta (`S2`, `X-9`…).
- **Rejilla de ocupación** (`placement/Occupancy.js`): celdas de 25 cm con una máscara de bits
  (pies de las entidades, pasos de cebra, mobiliario, barandillas, piezas reservadas). Cada tipo dice
  qué capas le bloquean: la barandilla se corta sola en los pasos y pasa junto a una farola; un banco
  no se pone encima de nada. **El orden de las reglas es la prioridad** (semáforos → pasos →
  farolas → barandillas → bolardos → composición por sección → papeleras).
- **Planner** (`placement/StreetscapePlanner.js`): las reglas (a lo largo de una línea, en las
  esquinas, junto a los pasos, por sección) son métodos privados; devuelve `placements`, `markings`
  (rectángulos planos de las marcas viales), `lamps` y los descartes. Se ejecuta también en Node.
- **Biblioteca** (`PropLibrary.js`): cada tipo = lista de partes `{ geometry, material, castShadow }`;
  `Streetscape` crea un `InstancedMesh` por parte con las mismas matrices. Cambiar un tipo por un
  `.glb` = cambiar la geometría de una parte. La barandilla usa un plano con textura de barrotes,
  `alphaTest` y `alphaToCoverage` (suave con el MSAA del composer) en vez de 16 cilindros por módulo.
- **Semáforos** (`SignalMaterial`): todas las lentes son un `InstancedMesh`. `aLens` (por vértice)
  dice qué lente es; `aGroup` y `aPhase` (por instancia) a qué grupo pertenece y su desfase. El vertex
  shader decide con `uTime` si está encendida (ciclo de 60 s): cero JS por frame. Encendida brilla
  con intensidad HDR y el bloom la recoge.
- **IDs de edificio** (`layout/BuildingIds.js`): H01–H07 vienen del plan; AI-xx / AD-xx se asignan
  a los edificios con fachada a la avenida, de +Z a −Z. `cityPlan.buildingOverrides` cambia `facade`
  y `windows` por ID; `City.registry` es el mapa id → spec. `tools/streetscape-report.mjs` avisa si
  un ID deja de coincidir con la tabla del plan.

- **Vehículos** (D3): coche, taxi, furgoneta, autobús y tranvía de dos pisos, cada uno con 4 partes
  (pintura, cristal, ruedas o bajos, luces). La pintura es blanca y el color llega por instancia
  (`setColorAt` → `instanceColor`); los faros usan colores por vértice multiplicados por una
  intensidad por instancia (apagados 0.25, encendidos 5: con el bloom brillan). La composición
  "abandonados" está en `streetscape.vehicles` por sección: franja, posición, sentido y giro.
- **Plantas bajas por ID** (D4, `placement/DressingPlanner.js`): con `buildingOverrides` cada
  edificio elige `groundFloor` (tiendas, banco, restaurante, persianas, vestíbulo), caras, toldo,
  densidad de aires acondicionados y azotea. Los paneles son de 1 × 1 y se **escalan por instancia**
  al ancho de cada local (la matriz lleva escala, no solo giro). Los `shopNames` se convierten en
  letreros lightbox de Signage (Fase 7). Mismo ID + semilla = mismo resultado.

- **Rejilla de ventanas compartida** (`layout/WindowTypology.js`): la tipología de cada masa y su
  rejilla (módulos, pisos, base) se calculan en un solo sitio, igual que en el shader. City la usa
  para los atributos del shader; DressingPlanner, para poner los aires **bajo el alféizar** (o, en
  las pareadas, en el muro entre dos habitaciones) y los locales **bajo cada par de ventanas**. Los
  aires se descartan si caen sobre un letrero de la misma cara.
- **Tipología 4, ventanas pareadas** (podio de H01, `mass.windows: 'paired'`): dos ventanas por
  módulo con la misma luz (una habitación), revestimiento en bandas de 0.7 m, planta baja de
  `ground` m sin ventanas del shader y pisos de alto exacto (lo que sobra arriba es el antepecho del
  rótulo de cornisa). El saliente (`ledge`) es una losa y un antepecho escalados por instancia.
- **Farola de doble brazo** en la mediana con valla (`lampDouble`): dos cabezas, dos luces candidatas.

**Reutilizar.** Los vehículos (D3) son otro tipo en `PropLibrary` y otra regla en el planner; la
rejilla ya evita que caigan sobre los pasos o los pies del Kaiju. `SignalMaterial` sirve para
cualquier luz con estados en el tiempo (balizas de obra, luces de evacuación).

## Validación (todas las fases)

- `tools/compare-regions.py captura.png --stat mean|median`: luminancia por regiones frente a la
  referencia. Es un **control de cordura** (detecta una fase que oscurece o aclara todo), no un
  objetivo que haya que ajustar al ±33 %.
- `Renderer.benchmark()` / `?bench`: tiempo de CPU y total (con `gl.finish()`), draw calls y triángulos.
- Comprobar siempre **varias vistas** (hero, peatón, avenida, aérea, vuelo libre), no solo la hero.
- Regresión del greybox: la captura con `?look=greybox` debe ser idéntica a la de la Fase 4.
