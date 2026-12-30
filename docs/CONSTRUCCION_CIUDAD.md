# Cómo se construyó la ciudad, de cero a hoy

La historia completa: qué se hizo en cada etapa, por qué, qué salió mal y cómo se resolvió.
Está reconstruida a partir del historial de git y de los documentos de `docs/`; cada etapa enlaza el suyo.

**La idea en una frase:** la ciudad no se modeló a mano. Un programa calcula dónde va cada cosa, y la tarjeta
gráfica repite un cubo miles de veces y le pinta el detalle con un shader.

## Índice

1. [El camino completo](#1-el-camino-completo)
2. [Bloque A · Los cimientos](#2-bloque-a--los-cimientos)
3. [Bloque B · De maqueta gris a noche con lluvia](#3-bloque-b--de-maqueta-gris-a-noche-con-lluvia)
4. [Bloque C · Escala humana, mar y personajes](#4-bloque-c--escala-humana-mar-y-personajes)
5. [Bloque D · Que deje de parecer una maqueta](#5-bloque-d--que-deje-de-parecer-una-maqueta)
6. [Cómo se genera hoy la ciudad](#6-cómo-se-genera-hoy-la-ciudad)
7. [Un edificio de principio a fin](#7-un-edificio-de-principio-a-fin)
8. [Problemas y soluciones](#8-problemas-y-soluciones)
9. [Lo que aprendimos](#9-lo-que-aprendimos)
10. [Estado actual y lo que falta](#10-estado-actual-y-lo-que-falta)

---

## 1. El camino completo

| # | Etapa | Qué cambió a la vista | Commit | Fecha (2026) |
|---|---|---|---|---|
| 0–1 | Entorno y motor | Un cubo girando | `7916bd2`, `bda5f2e` | 21 dic |
| 2 | Greybox | Ciudad de cajas grises con el encuadre de la referencia | `f1b7aaf` → `657f752` | 21 dic |
| 3 | Instanciado | Nada: la misma imagen con 34 draw calls en vez de 1180 | `b275d83` | 21 dic |
| 4 | Noche | Luz, niebla, sombras y color | `463942a` | 21 dic |
| 5 | Ventanas | Fachadas encendidas, sin geometría nueva | `b190064` | 21 dic |
| 6–7 | Asfalto y neón | Suelo mojado con reflejos y letreros | `d471129` | 21 dic |
| 8–10 | Bloom, lluvia, cielo | Brillo, tormenta y reflectores | `af2901d` → `3c77141` | 21 dic |
| 11 | Escala humana | Barandillas, semáforos, vehículos, plantas bajas | `6696c96` → `1d2a634` | 21–22 dic |
| — | Mar y litoral | La ciudad termina en una costa | `8fa7c86`, `31e191c` | 22 dic |
| 12 | Interacción y personajes | Recorrido a pie, climas, Jaeger y Kaiju animados | `e36f16b`, `6875e6b` | 22 dic |
| — | Pelea y calidad gráfica | Coreografía de 24 s; niveles alta, media y baja | `efb9e70`, `07fb25e` | 29 dic |
| — | Día y noche | 24 horas en 15 fases | `5f2fb0d` | 29 dic |
| P1–P4 | Fachadas variadas | Luz propia, contornos LED, español, diez tipos de ventana | `a41457a` | 29 dic |
| P5 | Calles | Toda la ciudad pintada e iluminada | `541b109` | 29 dic |
| P6 | Tiendas | Plantas bajas en toda la ciudad | `9407472` | 29 dic |
| P7 | Formas | Torres en cruz, H, L, U… y azoteas distintas | *sin commit aún* | 29 dic |
| P8 | Fachadas con volumen | Balcones, miradores, aires, tendederos y bajantes | *sin commit aún* | 29 dic |
| P9 | Azoteas con vida | Depósitos, climatizadoras, jardineras, antenas y balizas | *sin commit aún* | 29 dic |

`P1`–`P9` son las propuestas de [PLAN_CIUDAD.md](PLAN_CIUDAD.md).

El orden no es casual: **primero volumen, luego luz, luego superficie y al final detalle**. Cada capa se apoya
en la anterior, y un error de escala se corrige mucho más barato con cajas grises que con la ciudad terminada.

---

## 2. Bloque A · Los cimientos

### Fases 0 y 1 · El motor

- **Qué:** Vite, Three.js y la carpeta `src/core/`: `Engine`, `Sizes`, `Time`, `CameraManager`, `Renderer`, `Resources`.
- **Decisiones que siguen vigentes:**
  - `core/` no sabe nada de la ciudad; se podría usar en otro proyecto.
  - Usar lo que Three.js ya trae (eventos, reloj, cargador) en vez de reescribirlo.
  - 1 unidad = 1 metro. La avenida está en x = 0 y avanza hacia −Z.
  - `Random` con semilla: la misma semilla da siempre la misma ciudad.

### Fase 2 · Greybox: cajas grises con la escala correcta

Un *greybox* coloca volúmenes sin material para comprobar escala, proporciones y encuadre.
Método completo en [METODOLOGIA_GREYBOX.md](METODOLOGIA_GREYBOX.md).

**Primer intento, rehecho.** La primera versión generaba manzanas y rascacielos al azar. Era una ciudad, pero no
se parecía a la referencia. Se rehízo partiendo de la imagen:

1. **Camera match.** Del horizonte y del punto de fuga se calculó hacia dónde mira la cámara.
2. **Escala.** Una foto no dice si algo es grande y está lejos, o pequeño y está cerca. Se probaron varias alturas de
   cámara hasta que los pisos y los carriles midieron lo que miden en la realidad: **22 m**.
3. **Proyección inversa.** Con la cámara resuelta, un píxel se convierte en metros sobre el suelo.
4. **Validación.** La imagen de referencia se superpone al render (`?ref=0.5`).

**Tres zonas de profundidad:**

| Zona | Cómo se hace | Por qué |
|---|---|---|
| Hero (primer plano) | A mano, en `cityPlan.js` | Es lo que más se mira |
| Media | Procedural, por manzanas y lotes | Son cientos de edificios |
| Horizonte | Procedural, torres de 150–320 m a más de 1 km | Tapa el vacío del fondo |

**Regla de las tres masas.** Cada edificio alto son tres cajas: podio, torre y corona. Es la base sobre la que se
construyó todo lo demás, incluidas las formas de la etapa P7.

### Fase 3 · La misma ciudad, 35 veces menos órdenes

- **Problema:** cada caja era un objeto propio y pedía una orden de dibujo (*draw call*). Con ~1180 órdenes por
  imagen, la CPU no daba abasto aunque solo hubiera 16 000 triángulos.
- **Solución:** `InstancedMesh`. **Un cubo de 1×1×1** se sube una vez, y cada copia aporta solo su matriz
  (posición y tamaño) y su color.
- **Resultado:** 1180 → **34** draw calls, con la misma imagen.
- **Precio:** el conjunto se dibuja entero o no se dibuja. Por eso el mobiliario, mucho más numeroso, se partió
  después en sectores.

Detalle en [RENDIMIENTO.md](RENDIMIENTO.md).

---

## 3. Bloque B · De maqueta gris a noche con lluvia

### Fase 4 · Noche
- **Qué:** cielo en degradado, niebla exponencial, luz de cielo y luz fría con sombras, y ACES como *tone mapping*.
- **Truco:** hay cientos de farolas, pero solo **8 luces reales**, que se mudan a las farolas más cercanas a la cámara.
- **Medir, no adivinar:** un script compara el brillo de 14 zonas con la referencia. La primera versión acertó 0 de 13;
  la final, 10 de 14.
- [METODOLOGIA_ILUMINACION.md](METODOLOGIA_ILUMINACION.md)

### Fase 5 · Ventanas: el paso más importante
- **Qué:** las ventanas **no son geometría**. El *fragment shader* divide la fachada en celdas y decide en cada píxel
  si es pared, marco o vidrio, y si está encendido.
- **Cómo:** se amplía `MeshStandardMaterial` con `onBeforeCompile`, y así se conservan luces, sombras y niebla.
- **Clave:** las medidas van en **metros**, sacadas de la matriz de cada copia. Con UV de 0 a 1, las ventanas se
  estirarían en los edificios grandes.
- **Coste:** ni un triángulo ni un draw call más.
- [METODOLOGIA_VENTANAS.md](METODOLOGIA_VENTANAS.md)

### Fases 6 y 7 · Asfalto mojado y neón
- **Asfalto:** los charcos salen de ruido en coordenadas del mundo. El reflejo es un *cubemap* de la ciudad
  capturado desde la calle. [METODOLOGIA_ASFALTO.md](METODOLOGIA_ASFALTO.md)
- **Neón:** letreros dibujados en un canvas, con brillo por encima de 1 y parpadeo. Un material que brilla **no
  ilumina** lo que tiene al lado: por eso se añadieron 4 luces puntuales. [METODOLOGIA_NEON.md](METODOLOGIA_NEON.md)

### Fases 8 a 10 · Ambiente
- **Bloom:** solo lo muy brillante deja halo. [METODOLOGIA_POSTPROCESADO.md](METODOLOGIA_POSTPROCESADO.md)
- **Lluvia:** 24 000 gotas movidas por la GPU en **un** draw call. [METODOLOGIA_LLUVIA.md](METODOLOGIA_LLUVIA.md)
- **Cielo de tormenta y reflectores.** Los haces acabaron montados en drones que siguen a los personajes.
  [METODOLOGIA_ATMOSFERA.md](METODOLOGIA_ATMOSFERA.md)

**Cambio de rumbo.** Hasta aquí todo se ajustaba al encuadre de la referencia. Se decidió que la ciudad debía ser un
**escenario navegable**, que se disfrute desde cualquier punto. Desde entonces se genera entera y todo se comprueba
también a pie y desde el aire.

---

## 4. Bloque C · Escala humana, mar y personajes

### Fase 11 · La avenida
- **Qué:** barandillas, bancos, semáforos con ciclo, pasos de cebra, vehículos abandonados y plantas bajas.
- **Por qué:** un coche de 4,5 m es lo que permite entender que el robot mide 79.
- **Cómo:** la avenida se divide en secciones `S0`–`S6`. Un planificador coloca cada pieza por reglas y una
  **rejilla de ocupación** de 25 cm evita que dos se pisen.
- **Identificadores:** cada edificio importante tiene nombre (`H01`, `AI-01`, `AD-03`) para personalizarlo desde datos.
- [PLAN_DETALLES.md](PLAN_DETALLES.md)

### El mar y los bordes
- **Problema:** la ciudad se cortaba de golpe y detrás había un plano vacío.
- **Primera idea, descartada:** una península rodeada de agua.
- **Solución:** mar en **un solo lado**, detrás del Kaiju. Los otros se cierran con barrios cada vez más bajos y colinas.
  El litoral es asimétrico: puerto industrial al oeste; noria y paseo al este.
- **Después, el agua:** olas de Gerstner, reflejo plano y espuma.
- [METODOLOGIA_GREYBOX_MAR.md](METODOLOGIA_GREYBOX_MAR.md) · [METODOLOGIA_MAR.md](METODOLOGIA_MAR.md)

### Interacción, personajes y pelea
- Recorrido a pie con colisiones, climas, apagón, sonido y una **cortina** que enseña el greybox junto a la ciudad final.
  [PLAN_INTERACCION_UI.md](PLAN_INTERACCION_UI.md)
- Gipsy Danger (79 m) y Otachi (50 m), modelados en Blender, sustituyeron a los volúmenes que les guardaban el sitio
  desde la Fase 2. La reserva funcionó: la ciudad ya tenía hueco para ellos.
- Pelea de 24 segundos. Una herramienta comprueba que no rozan edificios. [PLAN_PELEA.md](PLAN_PELEA.md)

---

## 5. Bloque D · Que deje de parecer una maqueta

### Fachadas negras y ciclo de día y noche

- **El síntoma:** algunos edificios se veían completamente negros.
- **La causa:** no estaban pintados de negro. Eran torres de vidrio oscuro, y un vidrio apagado se ve por lo que
  **refleja**. Nuestras fachadas no reflejaban nada.
- **La solución:** el vidrio suma el color del cielo según el ángulo (Fresnel). También se aclaró la paleta de oficinas.

Con eso resuelto se añadió el ciclo: **15 fases**, cada una una lista de números y colores. El programa mezcla las dos
vecinas según la hora. Solo cambian *uniforms*, así que nunca se recompila un shader.
[METODOLOGIA_DIA_NOCHE.md](METODOLOGIA_DIA_NOCHE.md)

### El diagnóstico

De día quedó claro el problema: *cajas de tres niveles con cuadrados brillando*, y calles vacías fuera de la avenida.
Se escribió [PLAN_CIUDAD.md](PLAN_CIUDAD.md) con propuestas ordenadas por impacto y facilidad, tomando como referencia el
Hong Kong actual.

| # | Propuesta | Cómo se hizo | Coste en la GPU |
|---|---|---|---|
| P1 | Color de luz propio por edificio | Un atributo más por copia | Ninguna malla nueva |
| P2 | Luces de contorno | Líneas dibujadas en el shader; 108 torres | Ninguna malla nueva |
| P3 | Letreros en español | El texto se mide y se ajusta a su caja | Ninguno |
| P4 | Diez tipos de ventana con marco y relieve | Una rama del shader por tipo; dos vecinos no repiten | Solo píxeles |
| P5 | Calles de toda la ciudad | 423 tramos y 190 cruces deducidos de las manzanas; 833 farolas | Piezas por sectores |
| P6 | Tiendas | 969 edificios y unas 26 000 piezas | Solo las cercanas |
| P7 | Formas de edificio | Cada torre se talla en varias cajas | De 2413 a 5879 cajas, un draw call |
| P8 | Fachadas con volumen | ~36 000 piezas sobre la rejilla de ventanas | Solo las cercanas |
| P9 | Azoteas con vida | ~11 000 piezas en el sitio que dejan las casetas | Solo las cercanas |

**P4, habitaciones falsas.** De cerca, las ventanas encendidas muestran un cuarto con fondo, paredes y techo. No hay
geometría: es *interior mapping*, un rayo contra una caja imaginaria calculado en el shader.

**P5 y P6, sin saturar.** Las calles secundarias llevan menos cosas que la avenida, para que esta siga mandando. Las
tiendas se dibujan hasta 250, 160 o 90 m según la calidad; más lejos las pinta el shader.

**P7, el paso lógico tras las tres cajas.** No se rehízo nada: las tres masas siguen decidiendo cuánto espacio ocupa el
edificio, y la forma se **talla dentro** de ese volumen. Hay plantas en cruz, H, L, U, con muescas, escalonadas y en
hilera, y seis tipos de azotea. Los edificios hechos a mano y los del horizonte no cambian.

Como la duda era si dejarla, se hizo de forma que se pudiera **comparar en vivo**: la tecla **T** alterna entre antes y
después. Se quedó, y es la base de P8 y P9.

**P8, volumen donde ya había pintura.** El shader ya pintaba balcones y miradores planos. Ahora la pieza real se pone
encima, en el mismo sitio, porque las dos usan la misma rejilla. De lejos se ve lo pintado; de cerca se suma la pieza.
El mirador es un marco abierto, así que la luz de la ventana se sigue viendo. Las oficinas quedan lisas: son de vidrio.

**P9, llenar lo que dejan las casetas.** Cada pieza prueba varios puntos de la azotea y se queda con el primero que no pisa
nada. Desde la calle casi ninguna se ve, así que se dibujan más lejos cuanto más alta está la cámara.

**La primera versión de P8 y P9 costaba de 5 a 9 ms por imagen.** Medir por tipo señaló a las azoteas, no a las fachadas:
16 000 tramos de barandilla y piezas de dos mallas. Con piezas de una sola malla, sectores más pequeños y menos distancia
quedó en unos 3 ms.

---

## 6. Cómo se genera hoy la ciudad

```
 config/                      LOS DATOS
 cityPlan · streetscape · config · daytime
      │
      ▼
 CityPlanner                  LAS DECISIONES (sin Three.js; se puede probar en Node)
   1 StreetGrid      manzanas y calles
   2 HeroZone        edificios hechos a mano
   3 MidgroundZone   manzana → lotes → altura → tres masas
   4 SkylineZone     torres del horizonte
   5 FlankZone       barrios laterales, cada vez más bajos
   6 BuildingIds     nombres estables: H01, AI-01…
   7 WindowStyles    tipo de ventana, distinto al del vecino
   8 ShopFronts      qué negocio hay en la planta baja
   9 BuildingForms   la forma tallada dentro de las masas
  10 CoastLine       la orilla
      │
      ▼
 StreetscapePlanner           farolas, marcas, tiendas y vehículos, sin solaparse
 FacadePlanner · RoofPlanner  balcones, aires y azoteas, colgados de las formas
      │
      ▼
 BuildingInstances            LO QUE VE THREE.JS
 Streetscape · Signage        un cubo × 5879 copias · una malla por pieza y sector
      │
      ▼
 WindowMaterial (GLSL)        LO QUE PINTA LA GPU
                              pared, marco, vidrio, luz, contorno, reflejo del cielo
      │
      ▼
 Bloom → tone mapping → pantalla
```

### ¿Qué se repite: el edificio o el cubo?

**El cubo.** Es fácil pensar que cada edificio es una malla que varía un poco, pero no es así. Desde la Fase 3 hay **un solo
cubo** de 1×1×1 repetido miles de veces, en un `InstancedMesh`. En la Fase 2, cada caja era incluso una malla aparte.

El edificio existe como entidad **solo en los datos**. Al pasar a la GPU se convierte en cubos sueltos:

```
Datos:  AI-01 = podio + torre en cruz + corona
GPU:    cubo nº 1, nº 2, nº 3, nº 4   (cada uno con su posición, tamaño, color y ventanas)
```

**¿Y si se repitiera el edificio entero?** También es válido, pero en un `InstancedMesh` todas las copias comparten **la
misma geometría**: solo se pueden mover, girar, estirar o colorear. Harían falta varios modelos, uno por malla, y al
estirarlos se deformarían el podio y la corona. Con cubos, cualquier combinación sale de una sola malla.

Es un draw call por pasada (la imagen, las sombras y los reflejos son pasadas distintas). Hay dos conjuntos preparados,
antes y después de P7, pero solo se dibuja uno.

**¿Cuánto costó pasar de tres cajas a formas talladas (P7)?** Medido en un portátil con gráfica integrada:

| | Antes | Después |
|---|---|---|
| Cubos | 2413 | 5879 |
| Triángulos de edificios, por pasada | ~29 000 | ~70 500 |
| Draw calls de edificios, por pasada | 1 | 1 |
| Vista aérea | 23–25 ms (~42 FPS) | 25–27 ms (~38 FPS) |
| A pie | 16,4 ms (~60 FPS) | 16,8 ms (~60 FPS) |

Hay 2,4 veces más cubos y solo un 8 % más de tiempo en el peor caso: 70 000 triángulos son pocos para una GPU, y lo que
más pesa es pintar los píxeles. A pie, la cifra está pegada al límite de 60 FPS de la pantalla y puede ocultar un coste
pequeño.

Lo que distingue a cada copia son sus atributos:

| Atributo | Qué guarda |
|---|---|
| `instanceMatrix` | posición y tamaño |
| `instanceColor` | color de la pared |
| `aWindow` | alto de piso, ancho de módulo, proporción encendida, semilla |
| `aWindowStyle` | tamaño de la ventana, tipo y marco, escaparate |
| `aWindowLight` | color y fuerza de la luz interior |
| `aOutline` | color y dibujo del contorno LED |

**La regla que lo sostiene todo:** cada decisión nueva usa su **propio azar**, calculado a partir del nombre del
edificio. Si compartieran una sola secuencia, añadir una tienda cambiaría la altura de los edificios siguientes.

---

## 7. Un edificio de principio a fin

Datos reales de `AI-01`, a la izquierda de la avenida, con la semilla 7:

| Paso | Resultado |
|---|---|
| Manzana y lote | Manzana 1, lote 2,1: unos 21 × 31 m |
| Tres masas | Podio de 22,5 m, torre de 60 m y corona de 8 m |
| Nombre | `AI-01`: primer edificio del lado izquierdo de la avenida |
| Ventanas | Dos hojas correderas: pisos de 3 m, módulos de 2,72 m, 14 % encendidas |
| Luz y contorno | Interior ámbar `#ffa646`; contorno violeta `#a24dff` |
| Planta baja | Un banco, en las dos caras que dan a la calle |
| Forma | Torre en cruz: dos cajas cruzadas, de 60 y 54 m, en lugar de una |
| En la GPU | Cuatro copias del cubo: podio, dos brazos y corona |

De tres cajas a cuatro. Las ventanas, la luz y el contorno los pinta el shader; los aires y lo de la azotea son piezas aparte
(P8 y P9), que se dibujan solo de cerca.

---

## 8. Problemas y soluciones

| Problema | Causa | Solución |
|---|---|---|
| El horizonte no coincidía con la referencia | `OrbitControls` impedía en silencio mirar hacia arriba | Ampliar `maxPolarAngle` |
| Imagen lenta con pocos triángulos | Una orden de dibujo por caja | `InstancedMesh` |
| Puntos de ruido dentro de las ventanas | La GPU interpolaba con error valores que debían ser exactos | Interpolación `flat` y normales redondeadas |
| Vistas lejanas a oscuras | Luces fijas en la zona principal | Las 8 luces siguen a la cámara |
| Centelleo de ventanas lejanas | Ventanas más pequeñas que un píxel | De lejos se usa su color medio |
| La luz de los drones atravesaba edificios | El haz no sabía qué tenía delante | Cálculo rayo–caja y sombras solo para los focos |
| Edificios negros | Vidrio sin nada que reflejar | Reflejo del cielo con Fresnel |
| Tirones al renovar los reflejos | Se capturaban las seis caras a la vez | Una cara del cubo por imagen |
| Demasiado mobiliario que dibujar | Una malla se dibuja entera o nada | Sectores y distancia máxima |
| Rótulos de tienda demasiado vivos | Color puro en todos los locales | Dos tonos apagados por edificio; 70 % con rótulo |
| Rótulos negros de día | Compartían material con piezas que se apagan | Material propio |
| El minimapa daba tirones de 100 ms | Dibujaba miles de puntos uno encima de otro | Agruparlos por celda: 25 ms |
| P8 y P9 costaban hasta 9 ms | Barandillas de más y piezas de dos mallas | Medir por tipo; piezas de una malla y sectores menores |
| Azoteas todas grises | Las piezas nuevas no heredaban el color | El pretil toma el color de la fachada |

---

## 9. Lo que aprendimos

1. **La escala primero.** Rehacer el greybox costó poco; rehacerlo con todo encima habría costado el proyecto.
2. **Separar decidir de dibujar.** Los planificadores no conocen Three.js, así que se comprueban en segundos sin navegador.
3. **El detalle barato vive en el shader.** La geometría se reserva para lo que cambia la silueta o se ve de cerca.
4. **Medir antes de corregir.** Los edificios «pintados de negro» eran un problema de reflejos, no de pintura.
5. **Ver lo invisible.** La cortina, el minimapa del culling y las vistas de depuración encontraron fallos y ahora
   sirven para explicar el proyecto.
6. **Contención.** Más detalle no es mejor si compite con la escena principal.

---

## 10. Estado actual y lo que falta

| | Hoy |
|---|---|
| Edificios | 1027, en 235 manzanas |
| Cajas de los edificios | 2413 originales · 5879 con formas talladas |
| Tipos de ventana | 10 |
| Fases del día | 15 |
| Piezas de fachada y azotea | ~36 000 y ~11 000 |
| Coste medido de P7 | vista aérea, de 23–25 a 25–27 ms; a pie, de 16,4 a 16,8 ms |
| Coste medido de P8 y P9 | unos 3 ms más, a pie y desde el aire |

**Pendiente** (propuestas 10 a 15 de [PLAN_CIUDAD.md](PLAN_CIUDAD.md)): entre ellas, coches en las calles secundarias y
letreros por toda la ciudad. De P7 faltan aletas y chaflanes.

**Sin probar:** el rendimiento en móvil.

### Cómo verlo y comprobarlo

| Qué | Cómo |
|---|---|
| Greybox junto a ciudad final | tecla **G** |
| Edificios antes y después de P7 a P9 | tecla **T** |
| Qué se dibuja y qué no | tecla **V** |
| Siguiente fase del día | tecla **O** |
| Aspecto de la Fase 2 | `?look=greybox` |
| Una orden de dibujo por caja, como antes de la Fase 3 | `?instancing=0` |
| Pasos del shader de ventanas | `?windowDebug=1` a `4` |
| Que las formas caben en su volumen | `node tools/forms-report.mjs` |
| Que balcones y azoteas no chocan | `node tools/details-report.mjs` |
| Que las calles están bien repartidas | `node tools/streetscape-report.mjs` |

Para reutilizar cada mecanismo, ver [SISTEMAS.md](SISTEMAS.md).
