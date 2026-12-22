# Metodología del mar y el litoral

Objetivo: que el escenario **se cierre de forma natural** detrás de la escena principal (Kaiju contra Jaeger)
y no termine como una maqueta. Antes, la ciudad se cortaba en z = 230 y seguía un plano de asfalto vacío.

Se siguen los pasos de [METODOLOGIA_GREYBOX.md](METODOLOGIA_GREYBOX.md). La diferencia es que aquí **no hay
imagen que medir**: la referencia mira hacia −Z y el mar queda a su espalda. En lugar del camera match
mandan las medidas reales y la continuidad con lo ya construido.

## 1. Decisiones

- **El mar está en un solo lado**, al sur (+Z), detrás del Kaiju. La primera versión era una península y se descartó.
- **Los lados se cierran por tierra**: barrios cada vez más bajos (`FlankZone`) y colinas.
- **El litoral es asimétrico**: cada lado tiene un carácter propio.
- **El eje de la avenida queda libre**: explanada, bocana y horizonte abierto. Es la ruta de entrada del Kaiju.

| | Oeste (−X), industrial | Este (+X), de ocio |
|---|---|---|
| Orilla | puerto de contenedores, muelle recto | plataforma de la noria, ensenada con barcos |
| Hito | 4 grúas pórtico y un buque atracado | noria y faro en el cabo |
| Muelle | terminal del transbordador | embarcadero estrecho, sin edificio |
| Rompeolas | brazo largo, baliza roja | brazo corto y oblicuo, baliza verde |
| Relieve | colinas altas y cercanas | colinas bajas y lejanas |

## 2. Gramática de la costa

La costa es **una polilínea** de oeste a este (`cityPlan.coast.shore`), dividida en tramos con un tipo de borde:
`promenade` (paseo), `quay` (muelle de carga) o `rocks` (escollera). Con la misma línea se recorta el asfalto
(`Street`) y se barren los bordes (`Waterfront`), así que **no puede haber huecos entre tierra y borde**.

| Archivo | Responsabilidad |
|---|---|
| `config/cityPlan.js` → `coast`, `flanks` | qué volúmenes hay y dónde |
| `config/streetscape.js` → `waterfront` | separación, franjas, colores y brillo de los detalles |
| `city/layout/CoastLine.js`, `FlankZone.js` | datos puros: tierra, tramos, pretil; barrios laterales |
| `city/Waterfront.js` | volúmenes: bordes, muelles, rompeolas, faro, islas y colinas |
| `streetscape/placement/WaterfrontPlanner.js` | dónde va cada detalle |
| `streetscape/PropLibrary.js` | geometría de cada detalle (grúa, buque, noria, barca, palmera…) |
| `environment/Sea.js` | la superficie del agua |

## 3. Iluminación: reutilizar, no rehacer

`WaterfrontPlanner` añade sus elementos a las **mismas listas** que la avenida (`placements`, `lamps`, `signs`,
`markings`). Por eso el litoral hereda lo que ya existía:

| Sistema | Qué aporta al litoral |
|---|---|
| `Lighting` | las 8 luces reales que siguen a la cámara también se colocan en las farolas del paseo |
| `Rain` | las gotas se iluminan junto a esas farolas |
| `WetAsphaltMaterial` | paseo y muelle de carga mojados |
| `Signage`, `NeonMaterial` | rótulos de la terminal |
| Niebla y bloom | siluetas a lo lejos y halos en balizas y proyectores |

Lo único nuevo son dos luces falsas, sin coste por luz real:
- **Mancha de luz** (`lightPool`): degradado aditivo bajo cada farola, para que el paseo no se vea negro a lo lejos.
- **Línea de luz** bajo la coronación del muro: dibuja la orilla vista desde el mar.

Las balizas rojas necesitan más brillo que las verdes: el umbral del bloom mide luminancia, y el rojo
aporta solo un 21 %.

## 4. Validar

- `node tools/coast-report.mjs`: ciudad, puerto, noria y faro en tierra; muelles, barcos e islas en el agua;
  colinas que no pisan manzanas; mar en un solo lado.
- Vistas: `mar`, `malecon`, `contraplano`, `puerto`, `refugio`, `paseo`, `mercado`, `aerea` y `planta`.

## 5. Ensenada

La franja entre las manzanas y el paseo del este se llena con usos distintos a los del oeste: parque de
cuatro parterres, mercado nocturno de dos hileras y arboledas al pie de las colinas. Los datos están en
`cityPlan.coast.lawns` y `coast.market`; `coast-report` comprueba que no pisan agua, manzanas ni paseo.

## 6. Optimización con InstancedMesh

- **Menos partes por objeto.** Cada parte de un tipo es un draw call. Las partes mate se funden en una con el
  color en los vértices (palmera, salvavidas, grúa, buque, barco, noria).
- **Relieve en la textura.** El contenedor pasa de 84 a 12 triángulos; la ondulación va dibujada.
- **Sectores de 300 m y distancia de dibujo.** Un `InstancedMesh` se dibuja entero o nada. Partido en
  sectores, los detalles pequeños lejanos no se dibujan (`DRAW_DISTANCE` en `Streetscape.js`).

El mar ya realista se explica en [METODOLOGIA_MAR.md](METODOLOGIA_MAR.md).

## 7. Pendiente

- Noria giratoria, tráfico de barcos y huella del Kaiju al salir del agua.
