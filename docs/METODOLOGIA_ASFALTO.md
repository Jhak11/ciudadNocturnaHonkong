# Fase 6 · Asfalto mojado y reflejos

## 1. Qué cambia la lluvia en una superficie
Se observó la referencia y se separó el efecto en tres propiedades del modelo PBR:

| Propiedad | Seco | Mojado | Charco | Por qué |
|---|---|---|---|---|
| Albedo | color base | × 0.55 | × 0.35 | el agua llena los poros: menos luz difusa |
| Rugosidad | 0.9 | 0.2 | 0.05 | la película de agua es lisa: el lóbulo especular se estrecha |
| Normal | plana | grano del asfalto | plana | el agua rellena el relieve |

Todo se calcula en `WetAsphaltMaterial` (MeshStandardMaterial + `onBeforeCompile`, como las ventanas):
`src/shaders/asphalt/` inserta código tras `<map_fragment>`, `<roughnessmap_fragment>` y `<normal_fragment_maps>`.

## 2. Charcos en coordenadas de mundo
Los charcos son un fBm (`shaders/includes/noise.glsl`) evaluado en `xz` de mundo, umbralizado con
`smoothstep` de borde ancho. Al usar el mundo y no los UV, el mismo campo de ruido cruza calzada,
marcas viales y vías sin cortes. Cada superficie elige cuánto se moja (`wet`) y cuántos charcos
admite (`puddles`): calzada 1 / 0.35, acera 0.7 / 0.15, mediana 0.6 / 0, balasto 0.8 / 0.3.

## 3. Grano: normal por diferencias finitas
La pendiente del ruido de altura (8 celdas/m) se obtiene con `(h(p+e) − h(p−e)) / 2e` y se suma a la
normal en espacio de mundo. Se apaga con la distancia (`fwidth`: si una celda del grano es menor que
un píxel, solo produciría aliasing) y fuera del agua (en seco no da brillos visibles).

## 4. Reflejos: environment map vs. escena reflejada
- **Luces reales (farolas)**: su brillo especular es analítico → el reflejo alargado sobre el asfalto
  mojado sale gratis al bajar la rugosidad.
- **Resto de la ciudad**: `world/environment/Reflections.js` captura un cubemap con `CubeCamera`
  desde la avenida (0, 2.5, −45), con el suelo y los proxies ocultos, y lo prefiltra con
  `PMREMGenerator` (un nivel de desenfoque por rugosidad). Se asigna solo a los materiales mojados,
  no a `scene.environment`, para no alterar la calibración de la Fase 4.
  Se recaptura al construir la ciudad y al cambiar de look; nunca por frame.

**Pregunta de la fase.** Un *envMap* es una textura que se consulta con la dirección reflejada: cuesta
un lookup por píxel, pero el reflejo es el visto desde UN punto (no hay paralaje: un charco a 200 m
refleja lo que se vería desde la avenida). Renderizar la escena reflejada (`Reflector`, SSR) da el
reflejo exacto, pero exige otro render completo de la ciudad por frame y por plano reflectante,
el doble de coste. Con asfalto rugoso y mojado el error del envMap apenas se percibe.

## 5. Validación
- Look greybox idéntico píxel a píxel a la Fase 4 (`wetness: 0`, `reflections: null`).
- "Calzada lejos": ratio 0.31 → 0.49 (media). El resto de la diferencia es el resplandor (bloom,
  Fase 8) y la neblina luminosa de la lluvia (Fase 9).
- Pasos de cebra separados de las líneas de carril: amarillos, como en la referencia.
