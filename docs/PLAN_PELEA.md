# Plan de la pelea: Gipsy Danger contra Otachi

> **Implementado** (P1–P5). Tecla K. Queda P6: pausa, cámara lenta y cámara de cine.

**Qué cambió respecto al plan**

- La cola llega: el tercer golpe es el coletazo. El ácido no hizo falta.
- El Jaeger da los mismos cuatro pasos; el resto de la distancia es una zancada dentro del clip.
- Los tres clips de cada uno salen de una sola línea de tiempo de 24 s cortada en 7 y 15: encajan sin mezclas.
- La coreografía se genera por cálculo (`rig.py`, `fight.py`), con los dos en un mismo `.blend`.
- Las chispas **no** existían, aunque el plan decía que sí: son nuevas (`effects/Sparks.js`, un solo draw call).
- El rugido se sintetiza en `Soundscape.roar`. No se hizo el parpadeo de las farolas en el coletazo.
- El Kaiju herido tarda 7 s en incorporarse y después respira más despacio.

Los tiempos de cada contacto están en `config/fight.js`. En Blender, el que golpea queda a menos de 0,2 m de la
malla del otro en los seis.

## 1. Alcance

- **3 estados** encadenados: *Tanteo*, *Agarre* y *Desenlace*.
- En cada estado, **un golpe de cada uno**: 3 del Jaeger y 3 del Kaiju, 6 impactos en total.
- Coordinados: quien recibe reacciona en el mismo instante del contacto.
- Duración: unos 24 s de pelea, más la llegada y la retirada. Se reproduce una vez y se repite con K.

Fuera del alcance: control de los personajes por el usuario, vida o puntuación, edificios que se rompen,
física y caminata del Kaiju.

## 2. La coreografía

| Estado | s | Golpe | Quién y qué | Contacto (s) | Reacción del otro |
|---|---|---|---|---|---|
| **1 · Tanteo** | 0–7 | J1 | Jaeger: directo de derecha a la cabeza | 1,8 | La cabeza gira a un lado; el cuerpo la sigue 0,2 s después |
| | | K1 | Kaiju: zarpazo de derecha al pecho | 4,6 | El torso gira y da medio paso atrás |
| **2 · Agarre** | 7–15 | K2 | Kaiju: se lanza y muerde el antebrazo izquierdo; no suelta en 1,5 s | 9,4 | Tira del brazo, inclinado hacia delante |
| | | J2 | Jaeger: gancho de derecha a la mandíbula para soltarse | 12,2 | Se abre la boca y la cabeza sube |
| **3 · Desenlace** | 15–24 | K3 | Kaiju: coletazo por encima del lomo, como un escorpión, contra el reactor | 17,2 | Se dobla; el reactor parpadea y casi se apaga |
| | | J3 | Jaeger: saca la espada y da un tajo de arriba abajo en el cuello | 20,8 | Cae sobre los codos; 22–24 s, se arrastra atrás |

En el segundo estado empieza el Kaiju: así no se ve como un turno fijo, y la ventaja cambia de lado.

**Peso.** Cada golpe tiene tres partes: *carga* lenta (0,8–1,2 s), *golpe* rápido (0,15–0,25 s) y *recuperación*
larga (1–1,5 s). En el contacto, los dos se congelan unos 0,08 s: es lo que más hace sentir el impacto.

## 3. ¿Se alcanzan? Medidas de los modelos

Con el Jaeger donde pelea hoy (z = 27,8), su puño no llega: faltan unos 15 m. **Da un quinto paso, hasta
z ≈ 47** (x ≈ −2,5), y sus pies quedan entre las manos del Kaiju, que sigue en (−12, 116).

| Golpe | Alcance | Distancia | Resultado |
|---|---|---|---|
| J1, J2 puño | ~32 m desde el hombro | ~36 m | Llega girando el torso y adelantando el hombro 5–8 m |
| J3 espada | ~54 m (brazo 27 + hoja 27) | ~54 m | Llega con una ligera inclinación |
| K1 zarpazo | ~53 m desde el hombro | ~40 m | Llega con margen |
| K2 mordisco | cuello y cuerpo | ~11 m | Llega con una embestida |
| K3 cola | ~62 m desde la cadera | ~55 m | **Muy justo**: solo si sube la cadera 10 m y la adelanta 12 m |

- La avenida tiene ~59 m entre fachadas: la espada y la cola golpean **en vertical**; un barrido lateral
  atravesaría edificios.
- Son cálculos en línea recta. El coletazo es lo primero que hay que probar, porque la cola va curvada.
  **Alternativa:** un chorro de ácido, propio de Otachi, que no depende del alcance.

## 4. Cómo se coordinan

**Un clip por estado y personaje, con la misma duración y el mismo reloj:**

| Clip | Jaeger | Kaiju | Duración |
|---|---|---|---|
| `Pelea1` | sí | sí | 7 s |
| `Pelea2` | sí | sí | 8 s |
| `Pelea3` | sí | sí | 9 s |

- Los seis se animan en **un único archivo de Blender con los dos personajes** a la escala y distancia de la
  escena. Es la única forma de ver si el puño toca la cara. Se exporta un `.glb` por personaje, como ahora.
- Todos empiezan y acaban en la misma **pose de guardia**: se pueden encadenar, repetir o probar por separado.
- En la web, un solo reloj pone el tiempo de los dos. No pueden desincronizarse, ni al pausar ni a cámara lenta.
- Los desplazamientos (embestida, medio paso atrás) van dentro del clip, con los pies de apoyo clavados.

Se descarta un clip suelto por golpe con mezclas en vivo: es más flexible, pero los contactos no encajarían.

## 5. En el código

| Dónde | Cambio |
|---|---|
| `config/fight.js` (nuevo) | Estados, duración y lista de contactos: `{ at: 1.8, by: 'jaeger', bone: 'Puppet_R_Hand', force: 0.7, effect: 'chispas' }` |
| `entities/Combat.js` | Fases `llegada → 1 → 2 → 3 → retirada`; lanza `hit` al pasar por cada contacto |
| `entities/Entity.js` | `setClip(nombre, tiempo, peso)`: mezcla la pelea con caminar y reposo; `bonePosition(nombre)` |
| `config/cityPlan.js` | Nombres de los clips nuevos; quinto paso en `config/interaction.js` |
| `interaction/Experience.js` | Efectos según la fuerza y el tipo de contacto |
| `tools/stage-report.mjs` | Comprobar también la envolvente de los seis clips |

Sin los clips (o sin los `.glb`), el combate sigue funcionando como hoy.

## 6. Efectos en cada contacto

| Contacto | Efecto | Ya existe |
|---|---|---|
| Todos | Temblor de cámara y sonido, según fuerza y distancia | Sí |
| J1, J2 | Salpicadura de agua y sangre azul brillante | Partículas; falta el color |
| K1 | Chispas en el pecho | Sí |
| K2 | Chispas continuas mientras muerde y gruñido | Chispas sí; gruñido no |
| K3 | El reactor parpadea y las farolas cercanas fallan un instante | Luz del reactor y apagón, sí |
| J3 | Destello en el filo, relámpago detrás y cámara lenta 0,5 s | Relámpago sí; lo demás no |

La espada hoy se ve siempre: quedará oculta hasta el tercer estado.

**Cámara.** Se mantiene la vista de combate y la navegación libre. Una cámara de cine con un plano por estado
sería opcional, y se cancela en cuanto el usuario mueve el ratón.

## 7. Fases

| | Qué se hace | Se da por bueno cuando |
|---|---|---|
| **P1** | Archivo de Blender con los dos, pose de guardia y prueba del coletazo | Se decide cola o ácido |
| **P2** | Las 6 poses de contacto, sin movimiento | Cada golpe toca donde debe y nada roza edificios |
| **P3** | Estado 1 completo, de Blender a la web | J1 y K1 se ven coordinados en el navegador |
| **P4** | Estados 2 y 3 | La pelea completa se encadena sin saltos |
| **P5** | Efectos, sonido y espada | Cada contacto se ve y se oye a la vez |
| **P6** | Botones: repetir, pausar y cámara lenta; cámara de cine opcional | Se puede parar en cualquier contacto |

P3 va antes que el resto a propósito: prueba todo el recorrido con dos golpes, y si algo del método falla se
corrige sin haber animado los seis.

## 8. Riesgos

| Riesgo | Qué se hace |
|---|---|
| La cola no llega | Probarla en P1; si no, ácido |
| Los cuerpos se atraviesan en el mordisco | Contacto por fuera del antebrazo y revisión fotograma a fotograma en P2 |
| Los codos o las alas se deforman en poses extremas | Limitar ángulos; corregir pesos solo donde se note |
| Los `.glb` crecen | Guardar solo los huesos que se mueven |
| Parar a mitad de la pelea | El estado en curso se funde con la guardia y empieza la retirada |

## 9. Decisiones

1. **¿Cómo termina?** Propuesta: el Kaiju queda herido, los dos vuelven a su sitio y se puede repetir. La
   alternativa, que caiga derrotado, obliga a añadir cómo se levanta o a dejarlo en el suelo.
2. **¿Tercer golpe del Kaiju?** Propuesta: coletazo si llega; si no, ácido.
3. **¿Cámara de cine?** Propuesta: dejarla para el final, como opción.
