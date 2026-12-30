# Modelos `.glb`: el Jaeger y el Kaiju

Cómo llegan los dos personajes de Blender a la escena, dónde están sus texturas y cómo se relacionan con la
ciudad, las luces y la persona.

## 1. Resumen

- Los modelos son `public/models/jaeger.glb` (Gipsy Danger) y `public/models/kaiju.glb` (Otachi).
- **Las texturas van dentro de cada `.glb`.** No hay archivos de imagen sueltos: `public/textures/` está vacía.
- `Resources` los descarga con `GLTFLoader`; cuando termina, `World` crea una `Entity` por personaje.
- `Entity` escala el modelo, corrige sus materiales y prepara sus animaciones.
- Cada personaje lleva además un **volumen simple de cajas** (`EntityProxy`), que recibe los clics y corta los haces
  de los drones. Si falta el `.glb`, se ve ese volumen y la escena funciona igual.
- No hay motor de física: las interacciones son cálculos propios y eventos.

```text
Blender ──exportar──▶ public/models/*.glb
                             │
config/sources.js ──▶ core/Resources.js ──'ready'──▶ world/World.js
(qué archivos)        (GLTFLoader)                        │
                                                          ▼
config/cityPlan.js ─────────────────────────▶ entities/Entity.js
(altura, sitio, clips, huesos)                 ├─ modelo del .glb (lo que se ve)
                                               └─ EntityProxy (volumen de cajas)
                                                          ▲
                    Combat · Entrance · Pilot ──setPose()─┘
```

| Archivo | Qué hace |
|---|---|
| `src/config/sources.js` | Lista de archivos que se cargan |
| `src/core/Resources.js` | Los descarga y avisa cuando están |
| `src/config/cityPlan.js` → `entities` | Describe cada personaje: altura, posición, clips, huesos, material |
| `src/world/World.js` | Crea las entidades y las conecta con el resto |
| `src/world/entities/Entity.js` | Prepara el modelo y lo mueve |
| `src/world/entities/EntityProxy.js` | Volumen de cajas |
| `src/world/entities/Combat.js`, `Entrance.js`, `Pilot.js` | Pelea, llegada por la avenida y manejo con el teclado |
| `src/config/fight.js` | En qué segundo pasa cada golpe, pisada y rugido |

## 2. Qué hay dentro de cada archivo

Un `.glb` es un glTF en un solo archivo binario: mallas, esqueleto, materiales, texturas y animaciones juntos.

| | `jaeger.glb` | `kaiju.glb` |
|---|---|---|
| Tamaño | 2,5 MB | 6,9 MB |
| Mallas | 5 | 12 (cuerpo, ojos, dientes, lengua, garras…) |
| Triángulos | 6 150 | 25 467 |
| Huesos | 47 | 125 |
| Materiales | 3 | 1 |
| Texturas | 6 | 3 |
| Altura en el archivo | 79 m | 62 m |
| Altura en la escena | 79 m | 50 m (con 62 m, los brazos y la cola no caben en la avenida) |
| Compresión Draco | No | No |

**Animaciones (clips)**

| Clip | Jaeger | Kaiju | Uso |
|---|---|---|---|
| `Caminar` | 4,03 s | — | Llegada, combate y manejo |
| `Reposo` | — | 8,04 s | En bucle, cuando el Kaiju está animado |
| `Pelea1` · `Pelea2` · `Pelea3` | 7 · 8 · 9 s | 7 · 8 · 9 s | Los tres estados de la pelea (24 s) |

## 3. Importación: de Blender al proyecto

1. En Blender se trabaja con **1 unidad = 1 metro**. Se escala la *armature* sin *Apply Scale*, que rompería la
   animación.
2. Se exporta como **glTF Binary (`.glb`)**, con +Y hacia arriba y las animaciones por acciones.
3. Se guarda en `public/models/`. Vite sirve esa carpeta tal cual: `public/models/jaeger.glb` es `/models/jaeger.glb`.
4. Se registra en `src/config/sources.js`:

```js
{ name: 'jaegerModel', type: 'gltf', path: '/models/jaeger.glb', optional: true },
{ name: 'kaijuModel', type: 'gltf', path: '/models/kaiju.glb', optional: true }
```

5. Se describe en `src/config/cityPlan.js`. `source` lo une con el nombre del paso anterior:

```js
model: {
    source: 'jaegerModel',
    clips: { walk: 'Caminar', fight1: 'Pelea1', fight2: 'Pelea2', fight3: 'Pelea3' },
    parts: { sword: 'L_Sword' },               // pieza que aparece y desaparece
    hide: ['PlasmaCannon'],                    // pieza que se quita
    feet: ['Puppet_L_Foot', 'Puppet_R_Foot'],  // huesos de los pies
    surface: { metalness: 0.45, roughness: 0.42 },
    motor: { … }                               // reactor del pecho
}
```

**Para actualizar un modelo** basta con exportarlo encima, con el mismo nombre de archivo, de clips y de huesos.
Si cambia el momento de un golpe, hay que ajustar su `at` en `src/config/fight.js`.

> Three.js cambia los espacios de los nombres por `_`. El hueso `L Foot` del archivo se busca como `L_Foot`.

## 4. Carga en el navegador

1. `Engine` crea `Resources` con la lista de `sources.js`.
2. Como los modelos son `optional`, primero hace una petición `HEAD` para saber si existen. También mira el tipo de
   respuesta, porque Vite contesta con el `index.html` a lo que no encuentra.
3. `GLTFLoader` descarga y lee cada archivo. El resultado (`scene` y `animations`) queda en
   `resources.items.jaegerModel` y `resources.items.kaijuModel`.
4. Un `LoadingManager` compartido lleva la cuenta. Al terminar todo, `Resources` emite `'ready'`.
5. `World` construye entonces la ciudad y los personajes, y añade cada `entity.group` a la escena.

**Draco:** `DRACOLoader` está conectado, pero ninguno de los dos archivos lo usa. En `public/draco/` solo hay un
`README`: antes de usar un `.glb` comprimido con Draco hay que copiar ahí el decodificador, desde
`node_modules/three/examples/jsm/libs/draco/gltf/`.

## 5. Preparación del modelo (`Entity`)

Todo ocurre una sola vez, en `Entity.#setModel()`:

1. **Mallas.** Proyectan y reciben sombra. Se desactiva el *frustum culling*, porque la esfera que usa Three.js es la
   de la pose de reposo y el modelo podría desaparecer al moverse.
2. **Piezas sobrantes.** Se quita el cañón de plasma, que está superpuesto al antebrazo derecho.
3. **Escala.** Se mide el modelo y se escala hasta su `height`, con los pies en `y = 0`. Así da igual la escala con la
   que venga.
4. **Huesos de los pies.** Se guardan para saber dónde pisa.
5. **Espada.** Se oculta; solo se ve entre los segundos 19,3 y 23,2 de la pelea.
6. **Reactor.** Se le da un material propio que emite luz, se hace girar su hueso y se crea una `PointLight` naranja.
7. **Animaciones.** Un `AnimationMixer` crea una acción por clip. Quedan **en pausa**: el tiempo lo pone el código.

El resultado en la escena:

```text
entity.group                    posición y rotación en la ciudad
├── volumen (EntityProxy)       con modelo no se dibuja, pero sigue ahí
└── model                       se inclina con los golpes si no hay clips de pelea
    └── gltf.scene              mallas y esqueleto, ya escalados
```

## 6. Texturas y materiales

### Dónde están

Incrustadas como PNG en el propio `.glb`. `GLTFLoader` las extrae y las asigna; el proyecto no las carga aparte.

| Modelo | Material | Color | Normales | Emisión |
|---|---|---|---|---|
| Jaeger | `GipsyDanger` (cuerpo, reactor, antebrazo) | `GipsyDanger_D` 1024² | `GipsyDanger_N` 1024² | — |
| Jaeger | `GipsyDanger_Sword` | `GipsyDanger_Sword_D` 64×128 | `GipsyDanger_Sword_N` 64×128 | — |
| Jaeger | `GipsyDanger_PlasmaCannon` (no se ve) | `…_PlasmaCannon_D` 256² | `…_PlasmaCannon_N` 256² | — |
| Kaiju | `Material.001` (todo el cuerpo) | `Otachi_Diffuse` 2048×1024 | `Otachi_Normal` 2048×1024 | `Otachi_Emission` 1024² |

- **Color** (`map`): la pintura o la piel, en sRGB.
- **Normales** (`normalMap`): relieve pequeño sin añadir triángulos. Son datos, así que se leen en lineal.
- **Emisión** (`emissiveMap`): las zonas bioluminiscentes del Kaiju. El archivo les da intensidad 10; las que superan
  el umbral del *bloom* (2) brillan con halo.

No hay textura de rugosidad ni de metal: son un número para todo el material.

**Para cambiar una textura** se edita en Blender y se vuelve a exportar. Dejar una imagen en `public/textures/` no
tiene efecto sobre los modelos.

### Qué corrige el código

`Entity.#setMesh()` modifica los materiales importados:

| Ajuste | Motivo |
|---|---|
| `transparent: false`, `depthWrite: true` | Vienen en modo `BLEND`. Muchos modelos de juego guardan el brillo en el alfa, y el metal saldría traslúcido |
| Jaeger: `metalness 0.45`, `roughness 0.42` | Metal pintado y mojado |
| Kaiju: `roughness 0.55` | Piel mojada |
| `envMap` de la ciudad | El metal necesita algo que reflejar; sin él se ve negro |

El reactor usa una copia del material del cuerpo, con su misma textura de color también como emisión.

## 7. Cómo se mueven

Todo pasa por `entity.setPose({ phase, gait, attack, hurt, clip })`:

| Dato | Significado |
|---|---|
| `phase` | Pasos dados. Un número entero es un pie recién apoyado |
| `gait` | 0 parado, 1 caminando: mezcla caminar con el reposo |
| `clip` | Clip de pelea, su segundo y su peso |
| `attack`, `hurt` | Inclinación del cuerpo, solo si faltan los clips de pelea |

**Los pies no patinan** porque `Caminar` avanza con los metros recorridos y no con el reloj: un ciclo son dos pasos y
cada paso del Jaeger mide 19,3 m. Si el cuerpo frena, la animación frena con él.

Quién llama a `setPose`:

| Sistema | Tecla | Qué hace |
|---|---|---|
| `Entrance` | J | El Jaeger llega desde el fondo de la avenida en 16 pasos |
| `Combat` | K | Da 4 pasos, pelea 24 s y vuelve a su sitio |
| `Pilot` | C | La persona lo maneja en tercera persona |
| `Entity.update` | I | Reposo del Kaiju. No usa `setPose`: avanza el clip `Reposo` directamente |

En la pelea los dos personajes leen **un único reloj** (`Combat.clock`). Por eso el golpe y la reacción coinciden
siempre, también a cámara lenta o al congelar la imagen. El Kaiju no tiene clip de caminar y pelea desde su sitio.

## 8. Interacción con el entorno

### Ciudad

- **Hueco sin edificios.** `clearance` y `clearingAt` reservan espacio al generar la ciudad: `CityPlanner` no pone
  edificios de la zona media dentro de ese círculo.
- **Suelo libre.** `StreetscapePlanner` no coloca mobiliario bajo los pies (`footprint`) ni donde caen las pisadas de
  la llegada (`entrance.foot`).
- **Choque con edificios.** Al manejar el Jaeger, `GiantWalk` compara su contorno (`envelope`, diez cajas de abajo
  arriba) con los edificios. Si no cabe, se aparta o se detiene. No sale de la avenida.
- **Comprobación.** `node tools/stage-report.mjs` avisa si algún personaje roza un edificio. Conviene ejecutarlo al
  mover uno o cambiar su altura.

### Luz, sombras y reflejos

- **Sombras.** Proyectan y reciben la de la luz principal. También están en la capa `Layers.entityShadow`, la única
  que ven las cámaras de sombra de los drones; en ella hay además una versión en cajas de los edificios.
- **Drones.** Sus focos siguen a cada personaje (`entity.aimAt`), y el haz se corta al tocar su volumen.
- **Reactor.** Su `PointLight` ilumina lo cercano y late despacio. En el golpe del segundo 17,2 se apaga, parpadea y vuelve.
- **Reflejos.** Los personajes reflejan la ciudad, pero no salen en el reflejo del suelo mojado: esa captura es fija y
  se verían desde otro punto. El mar sí los refleja, porque dibuja su reflejo aparte.

### Persona y cámara

- **Caminar.** Los pies son círculos que empujan a quien camina (`entity.feet()` → `WalkMap.moving`). Un pie en el
  aire no bloquea: se puede pasar por debajo.
- **Clic.** El doble clic sobre un personaje lo encuadra entero. El rayo busca el volumen de cajas, no la malla:
  deformar una malla con huesos en la CPU por cada rayo sería caro.
- **Comparador (G).** En el lado greybox se ve el volumen en lugar del modelo.

### Eventos

Los personajes no conocen el sonido ni la cámara. Emiten eventos y `src/interaction/Experience.js` decide qué provocan:

| Evento | Lo emiten | Efecto |
|---|---|---|
| `stomp` | `Combat`, `Entrance`, `Pilot` | Sacudida de cámara y sonido de pisada |
| `hit` | `Combat` | Sacudida y sonido de golpe; en el golpe final, un relámpago |
| `roar` | `Combat` | Rugido |
| `edge` | `Pilot` | Aviso de que el Kaiju corta el paso, con acceso al combate |
| `finish` | `Combat` | Fin de la pelea; el Jaeger se retira |

La sacudida disminuye con la distancia. Las chispas las lanza `Combat` directamente, desde la posición real de un
hueso (`entity.bonePosition('Puppet_R_Hand')`).

### Lo que no hacen

- No destruyen edificios ni dejan huellas en el asfalto.
- La lluvia no choca con ellos: los atraviesa.
- En la pelea el volumen de cajas no copia la animación. Los clics y los haces de los drones usan una silueta aproximada.

## 9. Si algo falla

| Síntoma | Causa probable |
|---|---|
| Se ven cajas en lugar del modelo | Falta el `.glb` o no se pudo leer. Mirar la consola: `Resources: falta …` |
| Aviso `el .glb no trae el clip "…"` | El nombre de la acción en Blender no coincide con el de `clips` |
| En el combate solo se inclinan | A alguno de los dos le falta un clip de pelea |
| El metal se ve negro | No le llega el `envMap` |
| Un `.glb` comprimido no carga | Falta el decodificador en `public/draco/` |
| El reactor no gira ni brilla | Cambió el nombre de la malla o del hueso indicado en `motor` |
| El personaje atraviesa edificios | Cambió su altura o posición: ejecutar `tools/stage-report.mjs` |

Más detalle: [PLAN_PELEA.md](PLAN_PELEA.md) (coreografía) y [SISTEMAS.md](SISTEMAS.md) (resto de sistemas).
