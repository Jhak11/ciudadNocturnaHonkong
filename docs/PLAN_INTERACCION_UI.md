# Plan de interacción e interfaz

Estado: **implementado** todo el grupo N salvo el recorrido guiado (N4), todo el grupo E y un modo nuevo, **a pie**
(sección 10), y del grupo P, la cortina (P2) y «ver sin…» (P3). El grupo O, P1 y P4 siguen como propuesta. Las decisiones abiertas están en la sección 9.

**Objetivo.** Que una persona que abre la página por primera vez, sin leer el README, entienda en
10 segundos qué puede hacer, explore el escenario y cambie la escena viendo el efecto al momento.

---

## 1. Punto de partida

| Ya existe | Dónde | Qué falta |
|---|---|---|
| Órbita y vuelo libre (tecla F) | `core/CameraManager.js`, `core/FlyNavigation.js` | Un botón visible; hoy solo se descubre leyendo el README |
| 14 vistas guardadas | `config.camera.presets` | Elegirlas desde la página y viajar entre ellas sin salto |
| Texto de ayuda en vuelo | `CameraManager.#updateHud` (estilos en JS) | Integrarlo en una interfaz única |
| Muchos parámetros ajustables | `setDebug` de cada sistema | Solo con `#debug`, con nombres técnicos |
| Identificar un edificio por su instancia | `BuildingInstances.infoAt(instanceId)` | Nadie lo usa: falta el raycaster del ratón |
| Eventos (`progress`, `ready`, `build`, `speed`) | `Resources`, `City`, `FlyNavigation` | Una interfaz que los escuche |

El panel `#debug` **se queda como está**: es la herramienta de desarrollo. La interfaz nueva es para el
visitante: pocos controles, con nombres claros y límites que no puedan romper la escena.

---

## 2. Interacciones propuestas

Prioridad: **A** imprescindible · **B** aporta mucho · **C** si queda tiempo.
Esfuerzo: **S** pequeño · **M** medio · **L** grande.

### 2.1 Moverse por el escenario

| # | Interacción | Cómo se usa | Base técnica | Prior. | Esf. |
|---|---|---|---|---|---|
| N1 | Viajar entre vistas | Barra de vistas o teclas 1–9 | Interpolar posición, objetivo y FOV de los presets (~2 s) | A | S |
| N2 | Cambiar órbita / vuelo | Botón o tecla F | `CameraManager.setMode` | A | S |
| N3 | Enfocar un objeto | Doble clic | Mover el objetivo de la órbita al punto tocado | B | S |
| N4 | Recorrido guiado | Botón ▶ o tecla T | `CatmullRomCurve3` con paradas y subtítulos (Fase 13, O9) | B | M |
| N5 | Seguir a un dron | Clic en el dron → «Seguir» | Cámara detrás del dron, con el mismo amortiguado | C | M |

### 2.2 Tocar los objetos

| # | Dónde | Qué ocurre al hacer clic | Base técnica | Prior. | Esf. |
|---|---|---|---|---|---|
| O1 | Jaeger y Kaiju | Ficha con nombre, altura y comparación («como un edificio de 26 pisos») | Volumen de clic de `EntityProxy`; sirve igual con los `.glb` | A | S |
| O2 | Drones | Elegir a quién iluminan: Jaeger, Kaiju o alternar | `drone.def.target`: el haz ya gira con suavidad | A | S |
| O3 | Edificios | Ficha con ID, zona y altura; botón «Encender / apagar ventanas» | `infoAt` + atributo de ventanas por instancia | B | M |
| O4 | Letreros de neón | Cambiar entre fijo, zumbido y averiado | `uFlickerMode` de `NeonMaterial` | B | S |
| O5 | Noria | Arrancar, parar y cambiar la velocidad | Separar rueda y soporte, hoy fundidos en una pieza | B | M |
| O6 | Faro | Encender un haz giratorio | Reutilizar `BeamMaterial`, sin luz real nueva | B | S |
| O7 | Grúas del puerto | Mover un contenedor del muelle al buque | Animar una instancia con una curva | C | M |
| O8 | Barcos | Se mecen siempre; al tocarlos, suena la sirena | Matriz de 26 instancias según las olas | C | M |
| O9 | Semáforos | Forzar rojo o verde en un cruce | `SignalMaterial`, atributo de grupo | C | S |

### 2.3 Cambiar el ambiente

| # | Interacción | Efecto visible | Base técnica | Prior. | Esf. |
|---|---|---|---|---|---|
| E1 | Climas con un clic: *Llovizna, Tormenta, Niebla, Despejado* | Lluvia, viento, niebla, nubes, humedad y oleaje cambian a la vez, en ~3 s | Conjuntos de valores interpolados | A | M |
| E2 | Relámpago | Destello en el cielo; el trueno llega después según la distancia | Uniform nuevo en `Sky` + pico de la luz ambiente | B | S |
| E3 | Apagón de la ciudad | Las ventanas se apagan por zonas; quedan drones y neones | `uWindowLitScale`, farolas y neón | B | M |
| E4 | Sonido ambiental | Lluvia, mar y ciudad según dónde está la cámara (O11) | `PositionalAudio`, apagado por defecto | B | M |
| E5 | Modo combate | Kaiju y Jaeger avanzan, tiembla la cámara, suena la alarma | Necesita los modelos animados (Fase 12) | C | L |

### 2.4 Aprender y compartir

| # | Interacción | Para qué | Prior. | Esf. |
|---|---|---|---|---|
| P1 | Modo foto: oculta la interfaz, ajusta el FOV y guarda un PNG | Llevarse una imagen | B | S |
| P2 | Comparador **greybox ↔ noche** con una cortina deslizante | Explicar el proceso; muy útil en la exposición | B | M |
| P3 | Interruptores «ver sin…» (reflejos, bloom, lluvia, niebla) | Enseñar qué aporta cada técnica del curso | A | S |
| P4 | Copiar enlace a esta vista y este clima | Compartir exactamente lo que se ve | C | S |

> **Las seis que propongo hacer primero:** N1, N2, O1, O2, E1 y P3. Cubren moverse, tocar, cambiar el
> ambiente y explicar, y casi todo se apoya en código que ya existe.

---

## 3. Distribución de la interfaz

La escena manda: la interfaz ocupa los bordes, nunca el centro, y se atenúa tras 4 s sin mover el ratón.

```
┌──────────────────────────────────────────────────────────────────┐
│ ① ESTADO                                          ② [?] [♪] [⛶] │
│ Tormenta · viento 1,3 m/s                              [Ajustes] │
│ Drones → Jaeger                                                  │
│                                                   ┌─ ③ PANEL ──┐ │
│                                                   │ Clima      │ │
│             ④ etiqueta junto al objeto            │ Luces      │ │
│                ┌───────────────┐                  │ Mar        │ │
│                │ Dron 2        │                  │ Ver sin…   │ │
│                │ Clic: elegir  │                  │ Calidad    │ │
│                └───────────────┘                  │ Restablecer│ │
│                                                   └────────────┘ │
│ ⑤ AYUDA                                             ⑥ AVISOS     │
│ Arrastra: girar · Rueda: acercar            «Clima: Tormenta»    │
│        ⑦ [Principal][Avenida][Puerto][Mercado][Mar] [Vuelo]      │
└──────────────────────────────────────────────────────────────────┘
```

| Zona | Contenido | Comportamiento |
|---|---|---|
| ① Estado | Clima, viento, objetivo de los drones, vista actual | Solo lectura; cambia cuando cambia la escena |
| ② Accesos | Ayuda, sonido, pantalla completa, abrir ajustes | Siempre visibles |
| ③ Panel | Controles de la sección 4 | Cerrado al empezar |
| ④ Etiqueta | Nombre del objeto y qué hace el clic | Sigue al objeto; con clic pasa a ficha con botones |
| ⑤ Ayuda contextual | Controles válidos **ahora** (órbita, vuelo, ficha abierta) | Sustituye al texto actual de `CameraManager` |
| ⑥ Avisos | Confirmación de lo que acaba de pasar | Desaparece a los 3 s; máximo dos a la vez |
| ⑦ Vistas | 5–6 vistas destacadas, «más…» y el modo de cámara | La vista actual queda marcada |

**En móvil:** el panel sube desde abajo, no hay vuelo libre (necesita ratón y teclado) y el primer toque
muestra la etiqueta; el segundo, la ficha.

### Pantalla de entrada

1. Barra de carga real (`Resources` ya emite `progress`) y texto «Preparando la ciudad…» mientras se
   compilan los shaders, que hoy es una espera en negro.
2. Título y dos botones: **Explorar** y **Recorrido guiado**. Este clic también permite activar el sonido
   (el navegador lo exige).
3. Tres pistas, una cada vez, que se cierran **cuando la persona hace el gesto**: «Arrastra para girar»,
   «Toca un dron», «Cambia el clima».

---

## 4. Panel de control

Cada control traduce un nombre sencillo a uno o varios parámetros reales.

| Grupo | Control | Tipo | Qué modifica |
|---|---|---|---|
| **Clima** | Llovizna / Tormenta / Niebla / Despejado | 4 botones | Todo el grupo (E1) |
| | Lluvia | 0–100 % | Gotas dibujadas, ondas en charcos y mar |
| | Viento | 0–100 % | `Rain.uWind`, deriva de nubes, rizado del mar |
| | Niebla | 0–100 % | `fog.density` (0 a 0,003) |
| | Suelo mojado | 0–100 % | `WetAsphaltMaterial.uWetness` |
| **Luces** | Ventanas encendidas | 0–100 % | `uWindowLitScale` |
| | Farolas · Neones | interruptores | Intensidad, no visibilidad (ver sección 7) |
| | Drones: objetivo e intensidad | selector + 0–100 % | `def.target`, `setIntensity` |
| **Mar** | Oleaje | Calma / Normal / Fuerte | `uSwell`, `uChop`, `uFoam` |
| **Personajes** | Jaeger y Kaiju: visible, girar | interruptor + ángulo | Grupo de `EntityProxy` |
| **Ver sin…** | Reflejos · Bloom · Lluvia · Niebla | interruptores | Compara en vivo |
| | Greybox | interruptor | `World.applyLook` |
| **Calidad** | Baja / Media / Alta | selector | Resolución, reflejo del mar, gotas, sombras |
| — | **Restablecer** | botón | Vuelve al estado inicial |

Lo que **no** se expone: semilla, culling, instanciado, colores sueltos ni rangos físicos. Siguen en `#debug`.

---

## 5. Retroalimentación

Toda interacción responde a tres preguntas:

| Momento | Pregunta | Respuesta de la interfaz |
|---|---|---|
| Antes | ¿Con qué puedo interactuar? | Punto luminoso discreto sobre los objetos interactivos cercanos; cursor de mano; tecla **I** los resalta todos |
| Durante | ¿Me ha entendido? | Contorno del objeto y etiqueta en menos de 100 ms; botón con estado pulsado |
| Después | ¿Qué ha cambiado? | El cambio se ve en la escena **y** se actualiza ① o aparece un aviso |

Casos que hay que cubrir:

- **El efecto queda fuera de cuadro** (p. ej. la noria desde la avenida): aviso con botón «Ver».
- **Clic en algo no interactivo:** no pasa nada, sin mensaje de error.
- **Cambio lento** (greybox, calidad): indicador «Aplicando…» antes de empezar.
- **La escena va lenta** (menos de 25 FPS durante 5 s): aviso que *propone* bajar la calidad; no la cambia sola.
- **Sin WebGL 2 o error de carga:** mensaje claro con el motivo, no una pantalla negra.

---

## 6. Teclado y ratón

| Entrada | Órbita | Vuelo |
|---|---|---|
| Arrastrar / ratón | Girar | Mirar |
| Clic (sin arrastrar) | Seleccionar | Seleccionar lo que hay en la mira central |
| Doble clic | Enfocar | — |
| Rueda | Acercar | Velocidad |
| W A S D, E, Q, C, Espacio, Shift | — | Moverse (como ahora) |
| **F** | Pasar a vuelo | Pasar a órbita |
| **1–9** | Viajar a una vista | Igual |
| **H** ocultar interfaz · **I** resaltar · **T** recorrido · **P** foto · **?** ayuda | Igual | Igual |
| **Esc** | Cerrar ficha o panel | Soltar el ratón |

Dos detalles importantes:

- **Clic frente a arrastre:** solo cuenta como clic si el puntero se movió menos de 5 px.
- **En vuelo**, el primer clic captura el ratón, como hoy; los siguientes seleccionan. Abrir una ficha suelta el ratón.

**Accesibilidad:** botones HTML reales con `aria-label`, foco visible, contraste mínimo 4,5:1, estados que
no dependan solo del color y respeto a `prefers-reduced-motion` (corte directo en vez de viaje, sin temblor ni
destellos). Nunca más de 3 destellos por segundo en relámpagos o neones.

---

## 7. Arquitectura

La regla: **la interfaz no toca Three.js y la escena no conoce la interfaz**. Hablan a través del estado.

```
 botón / tecla / clic 3D ──► SceneState.set('rain', 0.8) ──► evento 'change'
                                                              ├─► SceneBindings → sistemas 3D
                                                              └─► UI → panel, estado, avisos
```

```
src/
├── config/interaction.js      # Climas, vistas destacadas, textos y objetos interactivos (solo datos)
├── state/
│   ├── SceneState.js          # Valores actuales, límites, restablecer, enlace; EventDispatcher
│   └── SceneBindings.js       # Cada clave → uniform o método; transiciones suaves
├── interaction/
│   ├── Picker.js              # Raycaster: hover y clic, distingue el arrastre
│   ├── Interactable.js        # Contrato: id, etiqueta, volumen de clic, acciones
│   ├── Shortcuts.js           # Un solo lugar para el teclado
│   └── CameraTravel.js        # Viajes entre vistas y recorrido guiado
└── ui/
    ├── UI.js                  # Crea y conecta las zonas ①–⑦
    ├── components/            # Panel, StatusBar, ViewBar, Tooltip, Toast, Help, Intro
    └── ui.css
```

- **Sin framework:** HTML, CSS y módulos JS. Son pocos componentes y no hacen falta más dependencias.
- **`Engine`** crea la interfaz al final y la actualiza en `update`, con el contrato de siempre (`update`, `dispose`).

### Reglas de rendimiento

1. **Volúmenes de clic simplificados.** El raycaster prueba cajas y esferas invisibles, no la geometría
   detallada. Los edificios usan `BuildingInstances`, y solo al hacer clic.
2. **Hover limitado** a unas 15 veces por segundo, y nunca mientras se arrastra la cámara.
3. **Apagar luces con intensidad 0, no con `visible`.** Cambiar cuántas luces hay obliga a Three.js a
   recompilar los materiales iluminados y produce un tirón.
4. **Los controles deslizantes no llaman a `applyLook`,** que recompila y vuelve a capturar los reflejos:
   escriben en los uniforms. `applyLook` queda para el greybox.
5. **Menos lluvia = `geometry.instanceCount` menor,** sin reconstruir el búfer.
6. **El DOM se actualiza al cambiar un valor,** no en cada frame. La etiqueta ④ se mueve con `transform`.

---

## 8. Fases

Cada fase deja la página usable y se puede entregar por separado.

| Fase | Contenido | Terminada cuando… |
|---|---|---|
| **I1 · Base** | `SceneState`, `SceneBindings`, `Shortcuts`, estilos; mover el texto de vuelo a la interfaz | Cambiar un valor desde la consola actualiza escena e interfaz a la vez |
| **I2 · Moverse** | Pantalla de entrada, barra de vistas, viajes, ayuda contextual (N1, N2) | Alguien que no conoce el proyecto llega al puerto sin ayuda |
| **I3 · Ajustar** | Panel, climas, «ver sin…», calidad, restablecer (E1, P3) | Todos los controles se notan en la escena y se restablecen |
| **I4 · Tocar** | `Picker`, etiquetas, fichas, avisos (O1, O2; luego O3, O4) | Se distingue lo interactivo sin instrucciones |
| **I5 · Dar vida** | Noria, faro, relámpago, sonido, modo foto (O5, O6, E2, E4, P1) | Cada uno se puede apagar |
| **I6 · Presentar** | Recorrido guiado y cortina greybox ↔ noche (N4, P2) | El recorrido se ve entero sin tocar nada |

**Orden:** I1 va primero. I2 e I3 son independientes entre sí. I4 necesita I1. Con I1–I4 la interacción ya
está completa; I5 e I6 son mejoras.

**Validación:** nada de pruebas largas. En cada fase, `npm run build`, una captura por estado y
**2 o 3 personas ajenas al proyecto** con tres encargos: «ve al puerto», «haz que deje de llover»,
«averigua cuánto mide el robot». Si alguien se atasca más de 20 s, se corrige esa pista.

### Riesgos

| Riesgo | Cómo se evita |
|---|---|
| La interfaz tapa la escena | Panel cerrado al empezar, atenuado automático y tecla H |
| Dos fuentes de verdad (`#debug` y panel) | El panel manda en sus claves; al mover `#debug` esas claves no se sincronizan en I1–I3 |
| Los `.glb` cambian el tamaño de Jaeger y Kaiju | El volumen de clic sale de la altura declarada en `cityPlan.entities`, no de la malla |
| Conflicto con la sesión que trabaja en los drones | O2 usa solo la propiedad pública `def.target`; coordinar antes de tocar `drones/` |

---

## 9. Decisiones que necesito

1. **Estilo visual.** Propongo una *consola de mando* inspirada en la película: fondo oscuro translúcido, líneas
   finas, acento ámbar y tipografía técnica. Alternativa: interfaz neutra y minimalista.
2. **Público principal.** Propongo pensar primero en la **exposición en clase** (ordenador y proyector), con
   el móvil solo aceptable. Si el móvil es importante, I2 y el nivel de calidad bajo cambian bastante.
3. **Sonido.** Propongo incluirlo apagado por defecto. Hacen falta archivos con licencia libre.
4. **Alcance.** Propongo aprobar I1–I4 y decidir I5–I6 al verlas funcionando.

---

## 10. Lo implementado

| Qué | Cómo se usa | Archivo |
|---|---|---|
| N1 Viajes entre vistas | Barra inferior o 1–9; los largos pasan por encima de los edificios | `core/CameraTravel.js` |
| N2 Modos de cámara | Barra inferior o F, P, N | `core/CameraManager.js` |
| N3 Enfocar | Doble clic en un edificio, la calle o un personaje | `interaction/Picker.js` |
| N5 Seguir a un dron | Clic en el dron o N (siguiente) | `core/CameraManager.js` |
| **A pie** | P. WASD, Shift correr, Espacio saltar, C agacharse, L linterna | `core/WalkNavigation.js`, `world/WalkMap.js` |
| E1 Climas | Panel *Ambiente* | `world/Atmosphere.js` |
| E2 Relámpago | R, o solos con la tormenta | `world/environment/Lightning.js` |
| E3 Apagón | B. Avanza como una onda desde la pelea | `Atmosphere`, `shaders/windows/` |
| E4 Sonido | M. Generado por código; solo la música de la llegada es un archivo | `audio/Soundscape.js` |
| E5 Combate | K | `world/entities/Combat.js` |
| P2 Cortina greybox ↔ noche | G o *Comparar*; se arrastra la línea o se mueve con las flechas | `postprocessing/GreyboxCurtain.js`, `shaders/greybox/` |
| Hora del día | Panel *Ambiente*: control de 0 a 24 h, avanzar o detener, velocidad y accesos; tecla O: siguiente fase | `config/daytime.js`, `world/DayCycle.js`, `world/Atmosphere.js` |
| Minimapa del *frustum culling* | V o panel *Ambiente*: en verde lo que se dibuja; en amarillo, lo descartado por lejano; en rojo, lo que queda fuera del cono | `world/helpers/CullingProbe.js`, `ui/CullingMap.js` |
| Luces de contorno de los edificios | Panel *Ambiente* → *Edificios*: las enciende o las apaga todas; ventanas, letreros y farolas no cambian | `City.setOutlines`, uniform `uOutlinesEnabled` |
| P3 «Ver sin…» | Panel *Ambiente*: reflejos, bloom, lluvia y niebla, con un aviso que explica cada técnica | `World.setEffect` |

Cambios respecto al plan:

- **Los datos están en `config/interaction.js`** y las conexiones en `interaction/Experience.js`, en lugar de
  `SceneBindings`. Se crea desde `main.js`: el motor funciona sin ella.
- **El combate no espera a los modelos**: mueve `Entity`, que anima el `.glb` si está o su volumen si no.
- **Agacharse es C, no Ctrl:** Ctrl+W cerraría la pestaña.

### Cómo se dibujan dos fases a la vez

`World.applyLook` recompila materiales, así que no sirve para comparar en vivo. La cortina dibuja la noche y después
repite la escena solo en la parte izquierda (*scissor test*) con materiales planos que calculan la luz del greybox en
su propio shader. Es la misma geometría y la misma cámara: solo cambia el tratamiento.

### Cómo se camina sin atravesar nada

`WalkMap` no mira la geometría dibujada: usa cajas sacadas de los mismos datos que construyen la ciudad, en una
rejilla de 12 m. Al chocar se resbala por la pared; hasta 0,4 m se sube sin saltar; el polígono de la costa impide
caer al mar. Si la ciudad se reconstruye, el mapa se rehace.

Limitaciones: no se entra en los edificios, los taburetes y las columnas de la parada se atraviesan y no se puede
caminar por el rompeolas.
