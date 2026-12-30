# Plan · Ciclo de día y noche

> **Estado: implementado** (C0–C5). Cómo se hizo: [METODOLOGIA_DIA_NOCHE.md](METODOLOGIA_DIA_NOCHE.md).

**Objetivo.** Recorrer 24 horas en la misma ciudad, con 15 fases reconocibles y transiciones continuas,
desde cualquier vista. La noche actual se conserva idéntica: es una de las fases.

## 1. Las 15 fases

El día se divide según la **altura del sol** sobre el horizonte, como en astronomía. Las horas son las de
Hong Kong (latitud 22,3°) en un equinoccio: sale a las 6:00, se pone a las 18:00 y sube hasta 68°.

| # | Fase | Hora | Sol | Cielo | Luz clave | Ventanas y farolas |
|---|---|---|---|---|---|---|
| 1 | Noche profunda | 0:00 | −68° | casi negro, resplandor urbano tenue | luna, fría y débil | pocas ventanas; farolas sí |
| 2 | Alba astronómica | 4:55 | −15° | azul muy oscuro al este | luna | pocas; farolas sí |
| 3 | Alba náutica | 5:20 | −9° | azul marino, franja clara en el horizonte | ninguna | empiezan a encenderse |
| 4 | Hora azul matinal | 5:47 | −3° | azul intenso, horizonte rosado | ninguna | viviendas encendidas; farolas sí |
| 5 | Amanecer | 6:00 | 0° | naranja y rosa al este | sol rojizo, rasante | farolas se apagan |
| 6 | Hora dorada matinal | 6:26 | 6° | dorado bajo, azul arriba | sol cálido, sombras largas | casi todas apagadas |
| 7 | Mañana | 9:00 | 41° | azul claro | sol casi blanco | apagadas; oficinas, algo |
| 8 | Mediodía | 12:00 | 68° | azul limpio, bruma clara | blanca, sombras cortas | apagadas |
| 9 | Tarde | 15:00 | 41° | azul algo cálido | blanca cálida | apagadas |
| 10 | Hora dorada vespertina | 17:34 | 6° | dorado al oeste | sol ámbar, sombras largas | primeras luces |
| 11 | Atardecer | 18:00 | 0° | naranja, rojo y violeta | sol rojo, rasante | se encienden los neones |
| 12 | Hora azul vespertina | 18:13 | −3° | azul intenso, horizonte magenta | ninguna | farolas y escaparates sí |
| 13 | Crepúsculo náutico | 18:40 | −9° | azul marino | ninguna | muchas ventanas |
| 14 | Crepúsculo astronómico | 19:05 | −15° | violeta oscuro | luna | máximo de ventanas |
| 15 | Noche de ciudad | 20:30 | −34° | **el look actual** | luna (la de hoy) | **como hoy** |

Orientación en la escena: el mar (+Z) es el sur. El sol **sale por +X** (noria y faro), al mediodía está
alto **sobre el mar** y **se pone por −X** (puerto y colinas).

## 2. Cómo funciona

Mismo esquema que los climas: cada fase es un conjunto de números y colores, y se interpola entre las dos
vecinas. La hora decide la fase; no hay saltos.

```
config/daytime.js      DATOS: 15 fases { hora, colores del cielo, luces, exposición, ciudad }
world/DayCycle.js      LÓGICA PURA: hora → fases vecinas → valores y dirección del sol. Sin Three.js: se prueba en Node
world/Atmosphere.js    ya existe y ya escribe cielo, niebla y energía: combina hora × clima × apagón y lo aplica
```

**Un solo sitio escribe.** `DayCycle` calcula y `Atmosphere` aplica. Si los dos escribieran el cielo y la niebla,
se pisarían en cada frame.

**Por qué no son 15 looks.** `docs/SISTEMAS.md` propone un look por ambiente, pero `applyLook` recompila los
materiales: vale para un cambio suelto, no para algo continuo. El look `noche` sigue siendo la base y la fase 15
repite sus valores. El `greybox` no tiene cielo y no cambia con la hora.

**Hora y clima son independientes** y se combinan:

- La hora pone los colores; el clima, la lluvia, las nubes, la densidad de niebla y el mar.
- Con el cielo cubierto baja el sol directo y sube el ambiente: un mediodía de lluvia es gris, sin sombras.
- El amanecer y el atardecer se lucen en *Despejado*.
- Si hay apagón, la energía es `hora × apagón`. Las dos cosas usan el mismo valor.

**Regla técnica: no recompilar.** Solo cambian uniforms, colores e intensidades. El sol y la luna usan
**la misma luz direccional**: cambia de dirección en el crepúsculo, cuando su intensidad es 0.

## 3. Qué hay que cambiar en cada sistema

| Sistema | Hoy | Cambio |
|---|---|---|
| `Sky` | gradiente en colores por vértice | pasarlo a uniforms; añadir disco del sol, halo, luna y estrellas |
| Nubes | iluminadas desde abajo por la ciudad | de día, blancas por arriba; al atardecer, teñidas del lado del sol |
| `Lighting` | luz fija, sombras en 320 m alrededor de la escena | dirección animada; zona de sombras que sigue a la cámara |
| `Lightning` | guarda y restaura la luz ambiente | sumar el destello, para no pisar el valor de la hora |
| Exposición | fija en 2,4 | por fase: de día baja |
| Bloom | umbral pensado para la noche | revisar que el cielo de día no lo active entero |
| `WindowMaterial` | vidrio apagado casi negro | reflejar el cielo; proporción encendida por fase |
| Farolas, letreros, manchas de luz | siempre encendidos | energía por fase; de día las manchas aditivas desaparecen |
| Drones | haces siempre visibles | haz casi invisible de día |
| `Ocean` | colores de agua y espuma para la noche | por fase; el refuerzo de luces a 0 de día, o quemaría el reflejo del cielo |
| Lluvia | color ambiente nocturno | por fase |
| `Reflections` | se captura una vez | repetirla al cambiar la luz, una cara del cubo por frame para no dar tirones |

## 4. Fachadas negras (previo al ciclo)

Las torres de oficinas (`office`, `curtain`) salen casi negras. No es una sombra. Dos causas:

1. La fachada ya es oscura y el vidrio apagado la multiplica por 0,32: reflejan unas 8 veces menos luz que el
   podio que tienen debajo (0,056 frente a 0,434).
2. El vidrio real se ve porque **refleja**, y los edificios no reciben el environment map: solo lo tienen el
   suelo y el mobiliario.

Afecta a 486 de las 1026 torres y bloques. De día se notaría mucho más, así que va primero.

**Arreglo:** aclarar algo la paleta de oficina y sumar al vidrio un reflejo del cielo con Fresnel, calculado en
el shader con los colores de `Sky`. Sin texturas ni pasadas nuevas, y cambia solo con la hora.

## 5. Interfaz

En el panel **Ambiente**, encima del clima:

- Control deslizante de 0 a 24 h, con la hora y el nombre de la fase.
- Botón de reproducir y pausar, y velocidad: un día en 2, 5 o 10 minutos.
- Accesos directos: Amanecer, Mediodía, Atardecer, Hora azul y Noche.
- Tecla **O**: siguiente fase. La T está reservada para el recorrido guiado.
- `?hora=17.5` abre la escena a esa hora.

**Camino de los datos**, el de siempre: botón o tecla → `SceneState` → `Experience` → escena. La interfaz no toca
Three.js. Con el ciclo en marcha, el reloj vive en la escena y la interfaz solo se entera cuando cambia el minuto
o la fase, no en cada frame.

La página abre como ahora, en *Noche de ciudad* y con el ciclo en pausa.

## 6. Encaje en la estructura del proyecto

| Regla del proyecto | Cómo la cumple el plan |
|---|---|
| Datos en `config/`, lógica pura aparte y Three.js al final | `daytime.js` → `DayCycle` → `Atmosphere` |
| La interfaz no toca Three.js | todo pasa por `SceneState` y `Experience` |
| Contrato `setDebug`, `update`, `dispose` | se amplían las clases que ya lo siguen, sin crear otras paralelas |
| Todo valor ajustado a ojo, en la GUI y en la configuración | hora y colores de la fase en `#debug` → *Entorno* |
| GLSL en `shaders/`, con lo común en `includes/` | `includes/sky.glsl`: lo usan el cielo y el vidrio de las fachadas |
| Ampliar materiales con `onBeforeCompile` | `WindowMaterial`, con clave de programa nueva |
| Luces apagadas con intensidad 0, nunca con `visible` | sol, luna, farolas y focos |
| Los controles deslizantes no llaman a `applyLook` | solo uniforms, colores e intensidades |
| No sobreajustar a la vista principal | sombras que siguen a la cámara; repaso desde cuatro vistas |
| Sin benchmarks | coste estimado y una o dos capturas por etapa |

**Archivos nuevos:** `config/daytime.js`, `world/DayCycle.js`, `shaders/includes/sky.glsl` y
`tools/day-report.mjs` (en Node: orden de las fases, y fase 15 igual al look actual).

**Documentación al terminar:** `METODOLOGIA_DIA_NOCHE.md`, y las tablas de `SISTEMAS.md`, `README.md`,
`PROYECTO.md` y `PLAN_INTERACCION_UI.md`.

## 7. Etapas

| Etapa | Qué incluye | Se da por hecha cuando |
|---|---|---|
| **C0** Fachadas | sección 4 | las torres de oficinas se distinguen del negro sin perder la noche |
| **C1** Base | `daytime.js`, `DayCycle`, `Atmosphere` combinando hora y clima, `Sky` en uniforms, `?hora=` y GUI | se recorren las 24 h y la fase 15 es igual a la actual |
| **C2** Sol y luna | luz animada, disco, estrellas, sombras que siguen a la cámara | amanece por el este y las sombras giran |
| **C3** La ciudad responde | ventanas, farolas, neones, escaparates, drones | se encienden y apagan escalonadas, no de golpe |
| **C4** Agua, lluvia y reflejos | mar, lluvia, nubes, captura repartida | mediodía y atardecer funcionan con los cinco climas |
| **C5** Interfaz y ajuste | botones, tecla O, repaso de fases, documentación | repaso desde principal, a pie, aérea y mar |

Cada etapa deja la escena funcionando. Validación: `vite build` y una o dos capturas.

## 8. Coste estimado

- **Fijo:** casi nulo. Ni luces ni draw calls nuevos, salvo el cálculo de sol, luna y estrellas en el cielo.
- **Reflejo de la ciudad:** seis dibujados de la escena por captura; repartidos, uno por frame y solo a ratos.
- **Sombras que siguen a la cámara:** mismo mapa que hoy, recolocado.

## 9. Riesgos

- **El día enseña lo que la noche esconde:** fachadas planas, azoteas vacías y colinas simples. La bruma ayuda;
  lo demás es trabajo de detalle posterior.
- **Pelea de día:** reactor, sangre luminosa y chispas destacan menos. Se puede subir su brillo por fase.
- **Borde de las sombras:** con sol bajo son muy largas y se vería dónde acaba la zona. Se difumina el borde.
