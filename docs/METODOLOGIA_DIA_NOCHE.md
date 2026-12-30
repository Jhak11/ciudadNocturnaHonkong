# Metodología · Ciclo de día y noche

Cómo se recorren 24 horas en la misma ciudad sin recompilar ni un shader. El reparto de fases está en
[PLAN_DIA_NOCHE.md](PLAN_DIA_NOCHE.md); aquí, cómo se hizo y por qué.

## 1. De la hora a la imagen

```
hora ─→ DayCycle ─→ valores + dirección del sol ─→ Atmosphere ─→ cielo, niebla, luces, mar, ciudad
        (datos de config/daytime.js, sin Three.js)   (× clima × apagón)
```

- Cada fase es una lista de números y colores. `DayCycle` busca las dos vecinas y mezcla **en espacio lineal**:
  mezclar luz en sRGB oscurece los tonos intermedios.
- `Atmosphere` es el único que escribe. Solo toca uniforms, colores e intensidades.
- La fase `noche` repite el look calibrado. `node tools/day-report.mjs` lo comprueba, junto con el orden de las
  fases y la trayectoria del sol.

## 2. El sol

En un equinoccio el sol recorre el ecuador celeste a 15° por hora. Con latitud φ y ángulo horario H:

```
este = −sin H      arriba = cos φ · cos H      sur = sin φ · cos H
```

En la escena, este = +X y sur = +Z (el mar). Sol y luna son **la misma luz direccional**: añadir otra
recompilaría todos los materiales. Pasa de uno a otra a −5°, cuando su intensidad es 0 y no se nota.

Por debajo de 3° de altura, la luz se queda a 3°: con rayos horizontales las sombras serían infinitas.

## 3. Sombras que siguen a la cámara

Antes, el shadow map cubría 320 m fijos. Ahora ese cuadrado va delante de la cámara:

- Se mueve **de texel en texel**, en los ejes de la luz. Si no, los bordes temblarían al andar.
- Mide el doble de día, y otra vez el doble desde el aire. Cambia la resolución, no el coste del mapa.

## 4. Cielo y fachadas comparten fórmula

`shaders/includes/sky.glsl` da el color del cielo en una dirección. Lo usan la cúpula y el vidrio.

**Por qué había edificios negros.** Un vidrio apagado casi no difunde luz: se ve por lo que *refleja*, y las
fachadas no reflejaban nada. Ahora el vidrio suma `cielo(rayo reflejado) × Fresnel`:

- 20 % de frente en oficinas (vidrio con capa reflectante) y 8 % en viviendas, y casi todo en ángulo rasante.
- Hacia abajo refleja menos: ahí hay calle, no cielo.
- Cada hoja varía un poco, porque ninguna está perfectamente plana.

También se aclaró la paleta de oficinas. Se ajusta en *Ciudad → Ventanas → Reflejo del cielo*.

## 5. Lo que de noche no se veía

| Problema de día | Solución |
|---|---|
| Farolas y escaparates son materiales sin iluminar: apagados serían negros | un brillo mínimo de día (`City.setLight`) |
| Las manchas de luz del suelo son aditivas | a 0 cuando se apagan las farolas |
| El refuerzo de luces del mar quemaría el reflejo del cielo | a 0 de día |
| Las nubes se iluminaban desde abajo, por la ciudad | de día, desde arriba; al atardecer se tiñe el lado del sol |
| La vegetación se calibró casi negra | se aclara con la hora (`land`) |
| El relámpago guardaba y restauraba la luz ambiente | ahora **suma** su destello, y la hora puede cambiar mientras tanto |

**Con cielo cubierto**, de día: −90 % de sol, +60 % de ambiente y colores hacia el gris. De noche el clima no
cambia la luz.

## 6. Reflejos sin tirones

El suelo mojado refleja un cubemap de la ciudad, que queda viejo al cambiar la hora. Repetirlo son seis dibujados
de la escena. `Reflections.step` hace **una cara por frame** y filtra en el séptimo, sobre la misma textura: el
reflejo anterior se ve hasta que el nuevo está listo. Como mucho, cada 2 s.

## 7. Cómo cambiar una fase

1. Abrir con `#debug` → *Entorno → Hora del día → Editar fase*.
2. Ajustar y copiar los valores a `config/daytime.js`. Los colores del panel son lineales; los del archivo, sRGB.
3. `node tools/day-report.mjs`.

## 8. Límites

- De día se nota más lo que falta: fachadas planas, azoteas vacías y colinas simples.
- El vidrio refleja el cielo, no los edificios de enfrente.
- La niebla tiene un solo color: no se tiñe más hacia el sol.
