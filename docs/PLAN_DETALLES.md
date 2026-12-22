# Plan · Escala humana y detalle de la escena principal

Guía para añadir mobiliario urbano, vehículos, señalización y detalle de planta baja a la **escena
principal**, sin cambios a ciegas: cada elemento tiene un **dónde** (sección y franja), un
**cuánto** (regla de colocación), un **cómo** (técnica y coste estimado) y un **cuándo** (sprint).

> **Forma de trabajo (a partir de aquí): ágil.** Sin benchmarks ni validaciones de cómputo largo.
> El coste se **estima** por aritmética (draw calls, triángulos). Cada sprint se valida con
> `vite build` y, si hace falta, una o dos capturas (hero + una vista a pie de calle).
>
> **Principio rector:** escenario navegable, no una imagen. Todo elemento debe verse bien a pie de
> calle y en vuelo libre, no solo desde la cámara hero.

---

## 1. Objetivo

| Qué | Para qué |
|---|---|
| Elementos de escala humana: farolas, semáforos, barandillas, bancos, bolardos, papeleras, paradas, kioscos, vehículos… | que el ojo "mida" la escena: un coche de 4.5 m o una barandilla de 1.1 m hacen legibles los 79 m del Jaeger |
| **Secciones** de la escena principal con identificador | colocar cada cosa por datos, en un lugar con nombre |
| **Identificadores** para los edificios principales y los que dan a la avenida | personalizarlos después (planta baja, letreros, azoteas) sin tocar el generador |
| **Partitura** de la avenida (cada tramo con su composición) | que la avenida no sea un mismo módulo repetido |

**Fuera de alcance:** el resto de la ciudad recibe solo reglas procedurales ligeras (sección 6.3).
Los modelos del Jaeger y el Kaiju son la Fase 12.

---

## 2. Inventario: qué aparece en la referencia

Observado en la franja de calle de la imagen a color (pie de la imagen, de izquierda a derecha):

| Elemento | En la referencia | Prioridad |
|---|---|---|
| Farolas altas de brazo curvo | aceras y mediana (ya existen, Fase 4) | ✅ hecho; se migra al nuevo sistema |
| Barandilla peatonal de barrotes | todo el bordillo, también en la esquina curva del podio | alta |
| Caja amarilla (*yellow box junction*) | cruce de la calle transversal, en primer plano | alta |
| Pasos de cebra blancos y amarillos | esquina del podio y frente a la parada (ya existe 1) | alta |
| Semáforos de poste (vehicular y peatonal) | islas y medianas junto a los pasos | alta |
| Parada de tranvía con marquesina | isla central (ya existe como caja) | media: detallar |
| Flechas y marcas de carril | calzada | media |
| Persianas metálicas, rótulos de tienda | planta baja del edificio bajo y del podio | alta (planta baja) |
| Aparatos de aire acondicionado | fachadas del primer plano | media |
| Antenas parabólicas | techo del podio | baja |
| Andamio | junto a la caja de luz blanca | baja |
| Vehículos | casi ninguno: la calle está vacía | ver decisión 9.1 |

Elementos típicos de Hong Kong que **no se ven** en la imagen pero dan vida a otras vistas:
bolardos, papeleras, bancos, parada de autobús, kiosco, maceteros, señales de tráfico, hidrantes,
tranvía de dos pisos, autobús de dos pisos, taxis rojos y vallas de obra.

---

## 3. Secciones de la escena principal

### 3.1 Límites medidos (datos reales del plan, `CityPlanner`)

- **Avenida:** x −20.3 … 20.3.
- **Acera izquierda:** x −31.8 … −20.3 (11.5 m). **Acera derecha:** x 20.3 … 25.3 (5 m).
- **Manzanas (z):** [149, 230] · [69, 140] · [9, 60] · [−79, −9] · [−158, −88] · [−237, −167] · …
- **Calles transversales de 9 m (z):** 140…149 · 60…69 · **−9…9 (calle hero)** · −88…−79 · −167…−158.
- **Entidades:** Kaiju en (−20.4, 78), radio libre 16 m. Jaeger en (−11, −49), radio 12 m.
  El Jaeger pisa la plataforma 2, junto a la parada (z −62…−44).
- **Cámara hero:** (17.2, 22, 85), sobre la plataforma 4.

### 3.2 Secciones longitudinales (a lo largo de la avenida)

```
   z   +230 ┌──────────────────────────────────────────────┐
            │ S6  RETAGUARDIA   detrás de la cámara         │  (vuelo libre / peatón)
       +140 ├──── calle 140…149 ──────────────────────────────┤
            │ S5  KAIJU         criatura en (−20, 78)       │
        +69 ├──── calle 60…69 ────────────────────────────────┤
            │ S1  PRIMER PLANO  torres H02–H05 · cámara     │
         +9 ├════ S0  CRUCE HERO (calle −9…9) ══════════════┤
            │ S2  ESQUINA       H01 · parada · Jaeger       │
        −79 ├──── calle −88…−79 ──────────────────────────────┤
            │ S3  TRAMO MEDIO                               │
       −158 ├──── calle −167…−158 ────────────────────────────┤
            │ S4  TRAMO FONDO   transición a lo procedural  │
       −237 └──────────────────────────────────────────────┘
            … avenida procedural hasta −1100 (sección 6.3)
```

| ID | Nombre | z | Contenido principal |
|---|---|---|---|
| `S0` | Cruce hero | −9 … 9 | caja amarilla, 4 pasos de cebra, semáforos, bolardos en esquinas |
| `S1` | Primer plano | 9 … 60 | frente de H02–H05 (acera ancha), AD-03 en el frente derecho, cámara |
| `S2` | Esquina | −79 … −9 | podio de H01 (planta baja comercial), parada de tranvía, paso −43, pies del Jaeger |
| `S3` | Tramo medio | −158 … −88 | composición propia (obras, sección 6.2) |
| `S4` | Tramo fondo | −237 … −167 | control de evacuación (sección 6.2); transición a lo procedural |
| `S5` | Kaiju | 69 … 140 | zona dañada alrededor de la criatura |
| `S6` | Retaguardia | 149 … 230 | tratamiento ligero (solo reglas base) |
| `X−n` | Calles transversales | entre secciones | pasos de cebra y semáforos en cada cruce con la avenida |

### 3.3 Franjas transversales (la sección de la avenida)

Cada sección se corta en las mismas franjas. Una colocación se nombra `sección/franja`
(p. ej. `S2/IP` = isla de la parada en la sección de la esquina).

| Franja | x | Ancho | Qué admite |
|---|---|---|---|
| `AI` acera izquierda | −31.8 … −20.3 | 11.5 | todo el mobiliario peatonal (es la única acera ancha) |
| `TR` plataforma tranvía | −20.3 … −10.8 | 9.5 | tranvía detenido, nada fijo |
| `MV` mediana con valla | −10.8 … −9.3 | 1.5 | farolas (existen), valla, semáforos |
| `P2` plataforma 2 | −9.3 … −2.3 | 7 | vehículos, marcas |
| `MC` mediana | −2.3 … −0.8 | 1.5 | semáforos, señales, bolardos |
| `P3` plataforma 3 | −0.8 … 6.2 | 7 | vehículos, marcas |
| `IP` isla de la parada | 6.2 … 10.2 | 4 | marquesina, semáforo peatonal, papelera |
| `P4` plataforma 4 + bahía | 10.2 … 20.3 | 10.1 | vehículos, autobús en la bahía |
| `AD` acera derecha | 20.3 … 25.3 | 5 | farolas, bolardos, papeleras; bancos solo en paradas |
| `CT` calle transversal | fuera de la avenida | 9 + aceras | pasos, semáforos, coches |

---

## 4. Identificadores de edificios

### 4.1 Esquema

- `H01`…`H07`: edificios **hero**, colocados a mano (`cityPlan.hero`).
- `AI-01`…: edificios procedurales con **frente a la avenida, lado izquierdo**, numerados desde la
  retaguardia (+Z) hacia el fondo (−Z).
- `AD-01`…: igual en el **lado derecho**.
- El resto de la ciudad conserva su nombre automático (`Manzana N · lote i,j`).

Los procedurales se identifican por **manzana + lote**. Mientras no cambien `seed` ni la trama, el
mismo ID es siempre el mismo edificio. Si cambian, el informe de la herramienta (sección 7.3) lo
detecta.

### 4.2 Tabla de la escena principal

| ID | Edificio | Sección | Rect / ubicación (m) | Altura |
|---|---|---|---|---|
| `H01` | Edificio de esquina (podio + torre + corona) | S2 | podio [−50.7, −58, −31.8, −13.5] | 75 m |
| `H02` | Torre de balcones | S1 | [−61.3, 11.5, −42.2, 23.9] | 126 m |
| `H03` | Torre residencial blanca | S1 | [−91.7, 11.5, −62.3, 23.9] | 132 m |
| `H04` | Edificio bajo comercial | S1 | [−90, 25, −44.7, 35] | 21 m |
| `H05` | Torre cercana (borde izquierdo) | S1 | [−104, 36, −70.9, 58] | 117 m |
| `H06` | Torre tras la de balcones | S2 | [−92, −42, −68, −12] | 66 m |
| `H07` | Torre con aguja | fondo | [−86, −366, −58, −338] | 228 m |
| `AI-01` | Manzana 1 · lote 2,1 | S5 | z 106 … 136 | 91 m |
| `AI-02` | Manzana 4 · lote 2,1 | S3 | z −122 … −92 | 78 m |
| `AI-03` | Manzana 4 · lote 2,0 | S3 | z −154 … −124 | 69 m |
| `AI-04` | Manzana 5 · lote 2,0 | S4 | z −233 … −203 | 55 m |
| `AD-01` | Manzana 81 · lote 0,1 | S5 | z 105 … 137 | 63 m |
| `AD-02` | Manzana 81 · lote 0,0 | S5 | z 73 … 103 | 61 m |
| `AD-03` | Manzana 80 · lote 0,0 | S1 | z 13 … 56 | 106 m |
| `AD-04` | Manzana 83 · lote 0,1 | S2 | z −43 … −13 | 95 m |
| `AD-05` | Manzana 83 · lote 0,0 | S2 | z −76 … −45 | 61 m |
| `AD-06` | Manzana 84 · lote 0,2 | S3 | z −111 … −92 | 64 m |
| `AD-07` | Manzana 84 · lote 0,1 | S3 | z −133 … −113 | 49 m |
| `AD-08` | Manzana 84 · lote 0,0 | S3 | z −155 … −135 | 90 m |
| `AD-09` | Manzana 85 · lote 0,1 | S4 | z −201 … −171 | 83 m |
| `AD-10` | Manzana 85 · lote 0,0 | S4 | z −233 … −204 | 49 m |

El hueco izquierdo de S5 (z 73 … 103) es la zona libre del Kaiju: allí no hay edificio.

### 4.3 Qué se podrá personalizar por ID

Los ajustes se guardan en `cityPlan.buildingOverrides`, una tabla `{ [id]: {...} }` que el generador
aplica al construir:

| Campo | Valores | Usa |
|---|---|---|
| `groundFloor` | `shops` · `bank` · `restaurant` · `shutters` (cerrado) · `lobby` · `works` | persianas, escaparates, rótulos (sprint D4) |
| `awning` | `{ color, depth }` | toldo sobre la planta baja |
| `acUnits` | densidad 0–1 | aparatos de aire acondicionado instanciados en la fachada |
| `roof` | `antennas` · `waterTank` · `dish` · `sign` | azotea |
| `scaffold` | caras | andamio |
| `facade`, `windows` | como en el plan hero | color y tipología (ya existe) |
| `signs` | ids de `cityPlan.signs` | letreros asociados (ya existen, Fase 7) |

---

## 5. Catálogo de elementos

Medidas reales (se añaden a `measurements.js`). Geometría **procedural** por ahora (primitivas
fusionadas con `mergeGeometries`), con la misma interfaz para sustituirla por `.glb` de Blender.

| Tipo | Medidas (m) | Tris aprox. | Sombra | Notas |
|---|---|---|---|---|
| `lamp` farola | 9 alto, brazo 2.2 | 150 | sí | existe; se migra |
| `railing` barandilla | 1.1 alto, módulos de 2 m | 40 / módulo | no | barrotes con textura alfa (`alphaTest`), no cajas sólidas |
| `bollard` bolardo | Ø 0.15 × 0.9 | 30 | no | cada 1.5 m en esquinas |
| `bin` papelera | Ø 0.5 × 1.0 | 40 | no | |
| `bench` banco | 1.8 × 0.45 × 0.45 | 60 | no | solo en aceras ≥ 5 m |
| `planter` macetero | 1.2 × 0.6 × 0.6 | 30 | no | con arbusto (esfera deformada) |
| `trafficLight` semáforo | poste 3.6, cabeza 0.3 × 0.9 | 120 | sí | 3 lentes emisivas; ciclo en shader |
| `pedSignal` semáforo peatonal | poste 2.6, cabeza 0.3 × 0.6 | 80 | no | figura roja/verde |
| `sign` señal de tráfico | poste 2.5, placa 0.6 | 30 | no | CanvasTexture (flecha, prohibido) |
| `busStop` parada de bus | 8 × 2 × 2.7 | 200 | sí | banco y panel iluminado incluidos |
| `tramShelter` marquesina | 18 × 2.4 × 3 | 300 | sí | sustituye a la caja actual |
| `kiosk` kiosco | 2 × 1.5 × 2.5 | 100 | sí | |
| `hydrant` hidrante | 0.8 | 40 | no | |
| `barrier` valla de obra / cono | 2 × 1 / 0.7 | 40 / 20 | no | tramo de obras |
| `acUnit` aire acondicionado | 0.8 × 0.5 × 0.3 | 12 | no | en fachadas, por ID de edificio |
| `car`, `taxi`, `van` | 4.5 × 1.8 × 1.5 … | 400–600 | sí | color por instancia; faros emisivos |
| `bus` autobús de dos pisos | 12 × 2.5 × 4.4 | 800 | sí | |
| `tram` tranvía de dos pisos | 13 × 2.4 × 4.3 | 800 | sí | detenido sobre sus vías |

**Marcas viales** (sin geometría propia: se dibujan en el asfalto, como los pasos de cebra):
caja amarilla, flechas, líneas de detención y "LOOK LEFT/RIGHT" junto a los pasos.

---

## 6. Reglas de distribución

### 6.1 Reglas base (todas las secciones)

| Regla | Valor |
|---|---|
| Paso libre en acera | ≥ 2 m sin obstáculos junto a la fachada |
| Distancia al bordillo | mobiliario a 0.6 m; bolardos a 0.4 m |
| Farolas | cada 32 m (como ahora), nunca dentro de un cruce |
| Barandilla | continua en todo bordillo; se **corta** en pasos de cebra (+1 m a cada lado), paradas y entradas |
| Semáforos | en cada paso de cebra: 1 vehicular por sentido en la mediana o isla + 1 peatonal en cada extremo |
| Bolardos | en las 4 esquinas de cada cruce, 3–5 por esquina |
| Bancos | solo en `AI` y en paradas; de 2 en 2 con una papelera |
| Papeleras | junto a bancos, paradas y pasos; ~1 cada 40 m |
| Exclusiones | vías del tranvía, pasos de cebra, zonas de pies de las entidades (radio), entradas de edificios con ID |

Todo pasa por una **rejilla de ocupación** (celdas de 0.5 m): un elemento solo se coloca si su
huella está libre. Así se evitan solapes sin revisar cada caso a mano.

### 6.2 Partitura de la avenida (anti-monotonía)

Cada sección recibe una **composición** distinta, como el compás de una partitura. Base común
(farolas, barandillas, semáforos en los cruces) y encima un **tema** propio:

| Sección | Tema | Elementos propios |
|---|---|---|
| `S6` Retaguardia | ciudad cotidiana | kiosco, bancos, coches aparcados en la calle transversal |
| `S5` Kaiju | **destrucción** | coches volcados o girados, barandilla doblada, farola inclinada, escombros |
| `S1` Primer plano | calle comercial | maceteros, bancos en `AI`, parada de autobús en la bahía de `P4`, taxis abandonados |
| `S0` Cruce hero | cruce completo | caja amarilla, 4 pasos, semáforos, bolardos (el cruce "de manual") |
| `S2` Esquina | parada y Jaeger | marquesina detallada, tranvía detenido en `TR`, pisadas del Jaeger (grietas en el asfalto, coches aplastados) |
| `S3` Tramo medio | obras | vallas de obra y conos en `P3`, andamio en `AD-06`, señal de desvío |
| `S4` Tramo fondo | evacuación | barricada, vehículos de emergencia con luces azul/rojo intermitentes (emisivas) |

Así, al recorrer la avenida en vuelo libre, cada manzana "cuenta" algo distinto y la narrativa
(ataque en curso, ciudad evacuada) se lee sin personajes.

### 6.3 Fuera de la escena principal

Más allá de `S4` (z < −237) y en el resto de la ciudad: solo reglas base (farolas, barandillas,
semáforos en cruces y pasos de cebra), más coches aparcados al azar con la semilla.
Los elementos pequeños (bolardos, papeleras) no se colocan a más de ~300 m de la escena principal:
no se ven y suman triángulos.

---

## 7. Arquitectura técnica

### 7.1 Archivos nuevos

```
src/config/
  streetscape.js         # DATOS: secciones, franjas, catálogo (medidas) y composiciones por sección
src/world/streetscape/
  Streetscape.js         # Orquestador: datos → colocaciones → InstancedMesh por tipo; GUI
  PropLibrary.js         # Geometría y material de cada tipo (procedural; mañana .glb)
  Vehicles.js            # Vehículos instanciados: color por instancia, faros/pilotos emisivos
  TrafficSignals.js      # Cabezas de semáforo: ciclo en el shader (uTime + fase por cruce)
  placement/             # LÓGICA PURA, sin Three.js (se prueba en Node, como CityPlanner)
    Sections.js          #   sección/franja → rectángulo de mundo
    Occupancy.js         #   rejilla de ocupación de 0.5 m
    rules.js             #   alongLine, atCorners, atCrosswalks, scatter, atPoints
src/world/city/
  BuildingRegistry.js    # id → { spec, índices de instancia, caras }; aplica buildingOverrides
tools/
  streetscape-report.mjs # Node: cuenta por tipo/sección, conflictos e IDs (barato, sin navegador)
```

### 7.2 Flujo

```
cityPlan (+ buildingOverrides) ─► CityPlanner ─► layout ─┬─► City (+ BuildingRegistry: IDs)
streetscape.js ──────────────────────────────────────────┴─► Streetscape
     secciones + franjas → rectángulos de mundo (Sections)
     composición de cada sección → reglas → colocaciones (rules + Occupancy)
     colocaciones por tipo → 1 InstancedMesh por tipo (PropLibrary)
     luces emisivas → TrafficSignals / Vehicles;  farolas → Lighting.setLamps (como ahora)
```

### 7.3 Herramientas para no trabajar a ciegas

- **`?sections=1`**: dibuja en la escena el contorno de cada sección y franja, con su ID flotando
  (sprites con `CanvasTexture`). Se ve dónde cae cada `S2/IP` antes de poner nada.
- **`?ids=1`**: muestra el ID de cada edificio sobre su azotea.
- **`node tools/streetscape-report.mjs`**: lista elementos por tipo y sección, colocaciones
  rechazadas por ocupación y los IDs de edificio. Si un ID cambia de edificio (por cambiar `seed`),
  lo avisa.

### 7.4 Integración con lo existente

- **Farolas:** `StreetProps` pasa a ser una regla más de `Streetscape`. `Lighting` sigue recibiendo
  `lamps` igual.
- **Materiales mojados:** el mobiliario usa `MeshStandardMaterial` con rugosidad baja cuando
  `look.wetness > 0` y el `envMap` de `Reflections`. Sin el reflejo, la carrocería de los coches se
  vería plana y oscura.
- **Lluvia:** las luces de los vehículos de emergencia pueden entrar en `rain.lightSources`.
- **Greybox:** `look.streetscape` (`true` / `false`). En greybox solo quedan las referencias de escala.
- **Entidades:** las zonas de pies (`clearance`) se marcan como ocupadas. Las composiciones "daño"
  de S2 y S5 se colocan **alrededor** de ellas.

### 7.5 Coste estimado (sin medir)

| Grupo | Instancias | Triángulos | Draw calls (+ sombra) |
|---|---|---|---|
| Mobiliario pequeño (bolardos, papeleras, bancos, maceteros, hidrantes, señales) | ~600 | ~25 000 | 6 |
| Barandillas (barrotes por textura) | ~400 módulos | ~16 000 | 1 |
| Semáforos (postes + cabezas) | ~60 | ~7 000 | 2 (+1) |
| Paradas, marquesina, kioscos, obras | ~30 | ~6 000 | 4 (+3) |
| Vehículos (carrocería + luces) | ~60 | ~35 000 | 6 (+5) |
| Aires acondicionados en fachadas | ~1 500 | ~18 000 | 1 |
| **Total** | | **~107 000** | **~20 (+9)** |

Duplica los triángulos actuales (~110 000) y añade unas 30 draw calls. Por la experiencia de la
Fase 3, es asumible: el instanciado mantiene bajas las draw calls. Si hiciera falta recortar, los
candidatos son los aires acondicionados y el mobiliario lejano (regla de 300 m).

---

## 8. Sprints

Cada sprint deja la escena funcionando y se cierra con un commit. Validación: `vite build` y 1–2
capturas (hero + `peaton` o `suelo`).

| Sprint | Objetivo | Tareas | Entregable |
|---|---|---|---|
| **D0** Base | Poder nombrar y ver | `streetscape.js` con secciones y franjas; `Sections.js`; `?sections=1`; IDs de edificios + `BuildingRegistry` + `?ids=1`; `streetscape-report.mjs` | contorno de secciones e IDs visibles en la escena |
| **D1** Sistema | Colocar por reglas | `Occupancy`, `rules`, `PropLibrary`; migrar farolas; bolardo, papelera, banco, macetero; barandilla de barrotes | aceras de S0–S2 amuebladas |
| **D2** Cruces | Señalización | semáforos vehiculares y peatonales con ciclo; caja amarilla; pasos en todos los cruces de la escena; señales; líneas de detención | S0 completo; cruces de S1–S4 coherentes |
| **D3** Vehículos | Escala y narrativa | coche, taxi, furgoneta, autobús y tranvía de dos pisos; colores por instancia; faros; composición "abandonados" | calles de S0–S2 con vehículos |
| **D4** Planta baja | Edificios con ID | `buildingOverrides`: persianas, escaparates, toldos, rótulos (`NeonSign` lightbox), aires acondicionados, azoteas | H01–H05 y AD-03/AD-04 personalizados |
| **D5** Partitura | Avenida no monótona | temas de S3 (obras), S4 (evacuación, luces intermitentes), S5 (destrucción), S6 (cotidiano); reglas base fuera de la escena | recorrido en vuelo libre variado |
| **D6** Integración | Cerrar | recaptura de reflejos; luces de emergencia en la lluvia; repaso desde varias vistas; docs (`SISTEMAS.md`, metodología) | escena principal detallada y documentada |

**Progreso.** D0–D4 hechos. D3: 18 vehículos en S0–S2 y la calle hero (tranvía en S2). D4: H01–H05,
AD-03 y AD-04 vestidos (`azotea 'sign'` y `scaffold` quedan para D5). Diferencias con lo previsto: las reglas viven como métodos del
planner (no en un `rules.js` aparte); la rejilla es de 25 cm (con 50 cm la barandilla chocaba con
todo); `BuildingRegistry` es `City.registry` (un `Map`). Las barandillas sólidas de Avenue se
sustituyeron por módulos de barrotes, y las líneas de carril ya no cruzan las intersecciones.

Orden justificado: D0 primero porque sin nombres ni visualización todo lo demás sería "a ciegas".
D1 antes que D2–D5 porque todos usan la rejilla y el catálogo.

---

## 9. Decisiones abiertas (con propuesta por defecto)

| # | Decisión | Propuesta | Alternativa |
|---|---|---|---|
| 9.1 | Narrativa de la calle | **Ciudad evacuada durante el ataque**: pocos vehículos, abandonados o mal aparcados. Coincide con la calle vacía de la referencia | tráfico normal con faros |
| 9.2 | Personas | **Sin personas** (evacuación): evita modelos animados | siluetas low-poly estáticas a lo lejos |
| 9.3 | Daños junto a las entidades | **Sí, sutiles** (S2 y S5) | calle intacta |
| 9.4 | Modelos | **Procedurales ahora**, con interfaz para cambiarlos por `.glb` | modelar en Blender desde el principio |
| 9.5 | Tranvía detenido en `TR` | **Sí**, uno en S2 junto a la parada | vía vacía |

Si no se indica otra cosa, se sigue la propuesta.
