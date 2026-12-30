# Plan · Que la ciudad deje de parecer una maqueta

> **Estado:** hechas de la **1** a la **6**; la **7**, en prueba (tecla T: antes y después). El resto, propuesta. Los costes son estimaciones, no mediciones.
> La sección 1 describe la ciudad antes de empezar.

## 1. Por qué parece una maqueta

Contado en la ciudad que genera hoy `CityPlanner`:

| Lo que se ve | Causa en el proyecto | Dato |
|---|---|---|
| Edificios de dos o tres cajas | `BuildingMassing` apila como mucho 3 masas centradas | 1027 edificios: 668 de 2 masas y 359 de 3 |
| Todas las ventanas parecidas | tres tipologías lo cubren casi todo | 853 masas residenciales, 425 de oficina, 61 de muro cortina; balcones y pareadas, **una** cada una |
| Mismo brillo en todas partes | solo hay dos colores de luz, iguales para toda la ciudad (`uWarm`, `uCool`) | 2 colores |
| Fachadas planas | las ventanas se pintan en el shader: sin marco, relieve ni interior | 0 m de profundidad |
| Solo la escena principal está vestida | `DressingPlanner` exige un ID y ajustes a mano | 7 edificios vestidos de 1027 |
| Calles vacías | fuera de la avenida y del litoral, `Street` solo dibuja asfalto y aceras | 235 manzanas |
| Letreros en chino | textos en `cityPlan.js`, `streetscape.js` y `WaterfrontPlanner.js` | 25 textos |

## 2. Qué tomar del Hong Kong actual

- **Bloques mixtos.** Comercio abajo y viviendas encima; de ahí el podio con torre [1][2].
- ***Tong lau*.** Casas de 3 a 8 plantas con tienda en la planta baja y balcones, muchos cerrados después con
  ventanas [1][2].
- **Ventanas en saliente** y balcones cerrados, comunes desde los años 70 y 80 [3].
- **Menos neón, más LED.** El neón retrocede desde el año 2000 por coste y normativa [4][5]. La ciudad actual mezcla
  pantallas y contornos LED con algún neón antiguo: justo lo que pides para los contornos.
- **Torres que son pantallas.** Los rascacielos del puerto han participado en espectáculos de luces coordinados [6].

De conocimiento general, sin fuente consultada: aires acondicionados y tuberías a la vista, tendederos, azoteas con
depósitos, pasarelas peatonales y taxis rojos.

## 3. Propuestas por prioridad

Orden: primero lo que **más se nota con menos trabajo**. Impacto y facilidad van de 1 a 5.

| # | Propuesta | Impacto | Facilidad | Suma | Lo pediste |
|---|---|---|---|---|---|
| 1 | Color de luz propio en cada edificio | 4 | 5 | 9 | sí |
| 2 | Luces de contorno de colores | 5 | 4 | 9 | sí |
| 3 | Letreros en español | 3 | 5 | 8 | sí |
| 4 | Más tipos de ventana, con marco, relieve e interior | 5 | 3 | 8 | sí |
| 5 | Calles de toda la ciudad: marcas, farolas y pasos | 5 | 3 | 8 | sí |
| 6 | Plantas bajas con tiendas en toda la ciudad | 5 | 3 | 8 | en parte |
| 7 | Edificios con más volumen y formas distintas | 5 | 2 | 7 | sí |
| 8 | Balcones, miradores y aires con volumen real | 4 | 3 | 7 | sí |
| 9 | Azoteas con vida | 3 | 4 | 7 | no |
| 10 | Coches y mobiliario en las calles secundarias | 4 | 3 | 7 | sí |
| 11 | Letreros y pantallas por toda la ciudad | 5 | 2 | 7 | en parte |
| 12 | Suciedad y materiales variados | 3 | 3 | 6 | no |
| 13 | Tráfico y peatones en movimiento | 4 | 2 | 6 | no |
| 14 | Pasarelas, andamios y obras | 3 | 2 | 5 | no |
| 15 | Edificios singulares en el horizonte | 3 | 2 | 5 | no |

---

### Prioridad A · Mucho cambio con poco trabajo

#### 1. Color de luz propio en cada edificio
- **Qué:** cada edificio elige su paleta: blanco frío de oficina, ámbar, amarillo cálido, verdoso de fluorescente
  antiguo o rosado. Dentro de cada uno, pequeñas variaciones, y alguna ventana con el azul de una televisión.
- **Cómo:** un atributo nuevo por instancia (`aWindowLight`: color e intensidad) en `BuildingInstances`, que
  sustituye a `uWarm` y `uCool` en `windows/fragment_pars.glsl`. Paletas en `config.facades`.
- **Coste:** ningún draw call ni triángulo.
- **Listo cuando:** en la vista aérea nocturna se distinguen los edificios por su luz.

#### 2. Luces de contorno de colores
- **Qué:** líneas LED en esquinas, cornisa y, en algunas torres, cada varios pisos. Colores por edificio, y
  animación lenta en unos pocos: respirar, subir o cambiar de color.
- **Cómo:** en el mismo shader. `vFacadePosition` ya da los metros hasta cada borde de la cara: cerca del borde,
  se emite luz, con un ancho mínimo de un píxel para que no parpadee de lejos. El bloom hace el halo.
- **Reparto:** ~15 % de las torres, más en el frente marítimo y la avenida. En todas perdería el efecto.
- **Hora y apagón:** siguen a los neones y se apagan con la onda, como las ventanas.
- **Coste:** ningún draw call ni triángulo.
- **Límite:** la línea es plana, no un tubo con volumen. En la escena principal se puede añadir geometría.
- **Listo cuando:** desde el mar la silueta de la ciudad se dibuja con luz.

#### 3. Letreros en español
- **Qué:** traducir los 25 textos (propuesta en la sección 4).
- **Cómo:** además de los datos, hay que tocar `NeonSign.#text`. Hoy reserva el mismo ancho para cada carácter,
  correcto en chino pero no en español, donde la «I» y la «M» miden distinto. Faltan ancho real, palabras más
  largas, dos líneas y texto girado 90° en los verticales. También una fuente de rótulo.
- **De paso:** desaparecen dos nombres reales que no deberían estar: 匯豐銀行 (HSBC) y 嘉利大廈, un edificio que
  existió y ardió en 1996.
- **Coste:** igual que ahora.
- **Listo cuando:** no queda chino en `src/` y se leen desde la calle.

#### 4. Más tipos de ventana, con marco, relieve e interior
- **Qué:** pasar de 5 tipologías a unas 10:

| Tipo nuevo | Dónde |
|---|---|
| Ventana de dos hojas con marco de aluminio | vivienda corriente |
| Mirador en saliente | torres desde los 80 |
| Balcón cerrado con cristales desiguales | *tong lau* y bloques viejos |
| Franjas verticales | oficinas |
| Ventana cuadrada pequeña, muy repetida | vivienda pública |

- **Detalle común:** marco claro u oscuro según el edificio, alféizar, sombra en el hueco, cortinas a medio cerrar,
  y techo y pared del interior en las encendidas (*interior mapping*: habitación falsa por perspectiva).
- **Cómo:** en `windows/*.glsl` y `config.facades.windows`. De lejos se sustituye por su valor medio, como ahora.
- **Coste:** ningún triángulo. Sí más cálculo por píxel: el interior, solo de cerca y solo en calidad alta.
- **Listo cuando:** a pie de calle no hay dos edificios vecinos con la misma ventana.

---

### Prioridad B · Lo que más transforma, con más trabajo

#### 5. Calles de toda la ciudad
- **Qué:** líneas de carril, pasos de cebra, líneas de parada, tapas de alcantarilla y parches de asfalto; farolas
  en cada calle y su mancha de luz en el suelo.
- **Cómo:** un `SideStreetPlanner` que recorra los huecos entre manzanas (`StreetGrid`), con las piezas de
  `PropLibrary` y la rejilla de ocupación. Las luces reales siguen siendo 8 y siguen a la cámara; el resto son
  manchas, como en el litoral.
- **Coste:** ~1500 farolas instanciadas y ~4000 marcas fusionadas, por sectores: +15 a 25 draw calls.
- **Listo cuando:** se puede caminar por cualquier calle sin que parezca sin terminar.
- **Hecho**, con mesura: un solo paso por cruce, farolas alternando de acera y ningún mueble ni coche (es la 10).
  423 tramos, 190 cruces, 833 farolas, ~4900 marcas y 33 mallas nuevas (se dibujan solo las cercanas y a la vista).
  Sin diferencia medible en el tiempo por frame en una calle lateral.

#### 6. Plantas bajas con tiendas en toda la ciudad
- **Qué:** escaparates, persianas, toldos, franjas de rótulo y portales en las caras que dan a la calle.
- **Cómo:** `DressingPlanner` ya lo hace con 7 edificios. Falta que genere los ajustes solo, con la semilla y el
  tipo de barrio: comercial, residencial o portuario. Los de `buildingOverrides` mandan.
- **Coste:** hasta ~8000 piezas. Detalle completo a menos de 250 m; más lejos, lo pinta el shader, como hoy.
- **Hecho.** 969 edificios y 1861 caras, ~26 000 piezas: el triple de lo estimado, pero solo se dibujan los sectores
  cercanos (250, 160 o 90 m según la calidad). En dos vistas, a pie y desde el aire, cuesta como mucho ~1 ms por
  frame. `ShopFronts` elige el negocio según el barrio y `ShopStreetPlanner` coloca las piezas.
- **Mesura:** dos colores apagados por edificio y un 30 % de los locales sin franja.

#### 7. Edificios con más volumen y formas distintas
- **Qué:** más allá de las tres cajas:
  - planta en **cruz**, típica de la vivienda en torre
  - planta en **H** o en **L**, con patio de luces
  - **retranqueos** escalonados
  - **aletas y pilares** que recorren la fachada
  - *tong lau* estrechos pegados unos a otros, de alturas distintas
  - chaflanes en las esquinas
- **Cómo:** nuevos arquetipos en `BuildingMassing`, que ya devuelve una lista de cajas: una cruz son dos cruzadas.
  Aletas y chaflanes necesitan otra geometría instanciada.
- **Coste:** de 2413 a ~6000 cajas: +43 000 triángulos y los mismos draw calls.
- **Cuidado:** cambiar el reparto de azar mueve toda la ciudad. El azar de las formas debe ir en un generador
  aparte. Comprobar colisiones con `stage-report.mjs`.
- **Listo cuando:** la silueta aérea no se lee como una cuadrícula de cajas.
- **Hecho.** `BuildingForms` talla cada edificio dentro de su volumen original y `RoofForms` varía la azotea. Las
  cajas de antes se conservan: la tecla T cambia entre las dos. 973 edificios, de 2413 a 5879 cajas y ~2 a 4 ms más por
  frame en vistas aéreas (0,4 a pie). Quedan fuera las aletas y los chaflanes, que no son cajas rectas, y los
  edificios hechos a mano.

#### 8. Balcones, miradores y aires con volumen real
- **Qué:** piezas que sobresalen, con sombra propia de día: balcón con barandilla, mirador, aire con soporte,
  tubería, tendedero.
- **Cómo:** instanciado sobre la rejilla de `WindowTypology.grid`, que ya alinea los aires. Solo en edificios con
  frente a la avenida y al litoral.
- **Coste:** ~10 000 piezas de 12 a 40 triángulos: +120 000 a 400 000 como máximo. Es **la propuesta más cara**:
  por sectores, con corte a ~200 m y menos cantidad en calidad media y baja.
- **Hecho.** En toda la ciudad, no solo en la avenida: ~36 000 piezas en las caras que dan a la calle, por sectores de 120 m
  y hasta 160, 110 o 60 m según la calidad. `FacadePlanner` elige las piezas por tipo de ventana. Quedan fuera las
  oficinas, que son de vidrio, y los edificios hechos a mano.

#### 9. Azoteas con vida
- **Qué:** depósitos, casetas de ascensor, antenas, parabólicas, conductos, barandillas, plantas y luces rojas en
  las torres altas. Se nota sobre todo desde el aire y de día.
- **Cómo:** extender `#roof` a todos los edificios según su altura.
- **Coste:** ~3000 piezas: +5 a 8 draw calls.
- **Hecho.** ~11 000 piezas: más de lo estimado, y en sectores de 260 m, así que son decenas de draw calls y no 8. Hasta
  380, 260 o 150 m según la calidad, y menos desde la calle. Las 178 luces rojas se ven a cualquier distancia. Junto con
  la 8 suma unos 3 ms por frame. `RoofPlanner` busca sitio entre las casetas.

#### 10. Coches y mobiliario en las calles secundarias
- **Qué:** coches y taxis aparcados, contenedores, bolardos, cajas de reparto, puestos, señales y árboles.
- **Cómo:** sobre el planificador de la propuesta 5, con las piezas que ya existen.
- **Coste:** ~1200 vehículos, por sectores y con corte por distancia.

#### 11. Letreros y pantallas por toda la ciudad
- **Qué:** rótulos en bandera sobre las calles, verticales en fachadas, vallas en azoteas y pantallas LED animadas.
- **Cómo:** hoy cada letrero es una malla con su textura: 300 serían 300 draw calls. Hay que dibujar los textos en
  **un atlas** y pintarlos todos con un `InstancedMesh`.
- **Coste:** ~400 letreros en 2 a 4 draw calls. Hacer después de la 3.

---

### Prioridad C · Acabado

| # | Qué | Cómo | Cuidado |
|---|---|---|---|
| 12 | Azulejo, hormigón manchado, chorretones bajo los aires, desgaste por altura | ruido en el shader de fachada, por edificio | sutil: a contraluz parece error |
| 13 | Coches por carriles y gente con paraguas | posición calculada en el vertex shader, como la lluvia | la historia dice que la ciudad está evacuada: solo lejos de la pelea |
| 14 | Pasarelas elevadas, andamios y el sprint D5 pendiente (obras, evacuación, destrucción) | piezas nuevas en `PropLibrary` | andamio metálico mejor que de bambú, por el incendio de Tai Po de 2025 |
| 15 | 4 o 5 torres reconocibles: vela, prisma, corona iluminada | geometría propia en `SkylineZone` | inspiradas en las reales, sin copiarlas |

## 4. Textos en español

Inventados y genéricos, sin marcas reales.

| Ahora | Significa | Propuesta |
|---|---|---|
| 恒信銀行 | banco, nombre inventado | BANCO DEL PUERTO |
| 匯豐銀行 | HSBC (marca real) | BANCO ORIENTAL |
| 嘉利大廈 | edificio real | EDIFICIO AURORA |
| 大華酒店 | hotel | GRAN HOTEL |
| 龍鳳樓 | restaurante dragón y fénix | EL DRAGÓN |
| 夜總會 | club nocturno | CABARET |
| 藥房 / 大昌藥行 | farmacia | FARMACIA / FARMACIA CENTRAL |
| 金福珠寶 | joyería | JOYERÍA ORO |
| 好味茶餐廳 / 龍記茶餐廳 | cafetería | CAFÉ SABOR / CAFÉ DRAGÓN |
| 金記燒臘 | asados | ASADOS KIM |
| 新記粥麵 | fideos | FIDEOS NUEVOS |
| 好運酒家 | restaurante | LA FORTUNA |
| 利興五金 | ferretería | FERRETERÍA |
| 永安電器 | electrodomésticos | ELECTRÓNICA |
| 永發時裝 | ropa | MODAS |
| 興隆士多 | tienda de barrio | ABARROTES |
| 新品上市 / 美味人生 | anuncios | NUEVO / ¡QUÉ RICO! |
| 海濱渡輪碼頭 | muelle del ferri | MUELLE DEL FERRI |
| 金 · 萬 · 回 · 渡 | un solo carácter | ORO · ★ · BAR · FERRI |

## 5. Orden de trabajo

Cada etapa deja la escena funcionando y se cierra con `vite build` y una o dos capturas, de día y de noche.

| Etapa | Incluye | Por qué en este orden |
|---|---|---|
| **E1** Luz de la ciudad | 1, 2 | todo en un shader y sin coste: es el mayor cambio por esfuerzo |
| **E2** Letreros | 3 | independiente y rápido |
| **E3** Ventanas | 4 | mismo shader que E1 |
| **E4** Calles | 5, 10 | la 10 usa el planificador de la 5 |
| **E5** Volumen | 7, 9 | cambiar las formas **antes** de colgar piezas en ellas |
| **E6** Fachada y calle | 6, 8 | se apoyan en las formas definitivas |
| **E7** Letreros en masa | 11 | necesita la 3 y las fachadas finales |
| **E8** Acabado | 12 a 15 | por gusto y según rendimiento |

## 6. Reglas

- Datos en `config/`, reglas en planificadores sin Three.js y dibujo al final, como hasta ahora.
- **Desde cualquier vista:** no detallar solo la cámara principal. A pie, aérea y mar cuentan igual.
- La composición de la escena principal no cambia: Jaeger, Kaiju y edificios H01 a H07 en su sitio.
- Todo lo repetido, instanciado y por sectores. La tecla **V** enseña si se descarta bien.
- La calidad media y baja reducen piezas y quitan el interior de las ventanas.
- Todo lo que emite luz obedece a la hora y al apagón.

## 7. Decisiones

1. **¿Todo en español?** Hecho así. Una ciudad tan reconocible con rótulos en español será menos fiel, pero se
   entiende mejor en la exposición.
2. **¿Cuánto contorno de color?** Hecho con el 17 % de las torres de más de 45 m. Más se acerca al *cyberpunk*; menos, al real.
3. **¿Ciudad evacuada o viva?** Pendiente. Propuesta: evacuada junto a la pelea y viva a partir de ~300 m.

## Fuentes

1. [SCMP · Cómo los *tong lau* y los edificios mixtos formaron la ciudad](https://www.scmp.com/news/hong-kong/health-environment/article/3014526/upstairs-downstairs-how-hong-kongs-historic-tong)
2. [Wikipedia · Composite building](https://en.wikipedia.org/wiki/Composite_building)
3. [TU Delft · Evolución de balcones y miradores](https://repository.tudelft.nl/file/File_dade6728-3157-4392-ab64-d1a37eb2ba71)
4. [Global Voices · El neón de Hong Kong se apaga (2024)](https://globalvoices.org/2024/08/22/hong-kongs-neon-glow-dims-symbolising-the-end-of-an-era/)
5. [SCMP · Rótulos nuevos, más pequeños y legales](https://www.scmp.com/news/hong-kong/society/article/3217222/bright-future-hong-kongs-signboard-culture-businesses-replace-old-neon-designs-smaller-legal-ones)
6. [Turismo de Hong Kong · Edificios de A Symphony of Lights](https://www.tourism.gov.hk/symphony/english/participating/participating_hk.html)

Consultadas a través de los resúmenes del buscador, sin leer los artículos completos.
