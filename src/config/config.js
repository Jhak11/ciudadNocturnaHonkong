/**
 * Configuración global de la escena.
 *
 * Convenciones:
 *   - 1 unidad = 1 metro
 *   - Eje Y hacia arriba
 *   - Origen (0, 0, 0) en el centro de la avenida principal
 *   - La avenida avanza hacia -Z (hacia el fondo de la imagen)
 *
 * Ningún número "mágico" debería vivir dentro de las clases: si es un
 * valor que se quiere ajustar, va aquí (y se expone en la GUI).
 */
const config = {
    renderer: {
        // Fase 2 (greybox): fondo claro para leer bien los volúmenes. La noche llega en la Fase 4.
        clearColor: '#a9b4bf',
        antialias: true
    },

    camera: {
        fov: 45, // apertura vertical en grados
        near: 0.5, // no usar 0.0001: se pierde precisión en el depth buffer
        far: 3000,
        // position: dónde está la cámara · target: hacia dónde mira
        presets: {
            referencia: { position: [-2, 58, 150], target: [-24, 40, -80] },
            aerea: { position: [260, 420, 320], target: [0, 0, -300] },
            peaton: { position: [8, 1.7, 40], target: [0, 20, -100] }
        },
        defaultPreset: 'referencia'
    },

    // ── Ciudad procedimental ───────────────────────────────────────────
    city: {
        seed: 1337,
        startZ: 100, // borde de la primera manzana (detrás de la cámara)
        blocksX: 4, // manzanas a cada lado de la avenida
        blocksZ: 12, // manzanas a lo largo de la avenida

        avenue: { width: 24 }, // calzada de la avenida principal (4 carriles + mediana)
        street: { width: 12 }, // calzada de las calles secundarias
        block: { width: 60, depth: 80 }, // manzana completa, incluida la acera
        sidewalk: { width: 4, height: 0.2 },

        lot: {
            minSize: 16, // lado mínimo de un lote: limita cuántos caben en una manzana
            gap: 1.5, // separación entre edificios vecinos (callejones)
            fill: 0.85, // el edificio ocupa entre fill y 100 % del lote
            emptyChance: 0.04 // probabilidad de un lote vacío (plaza, solar)
        },

        floorHeight: 3.5, // las alturas se redondean a pisos enteros (útil para las ventanas en la Fase 5)
        height: {
            min: 15,
            max: 170,
            falloff: 0.6, // cuánto bajan las alturas al alejarse de la avenida (0 = nada, 1 = mucho)
            variation: 0.45, // altura aleatoria entre variation y 100 % del valor de la zona
            towerChance: 0.1, // probabilidad de una torre destacada
            towerMultiplier: 1.6
        },

        // Edificios definidos a mano sobre una manzana concreta (el edificio de esquina de la imagen)
        landmarks: [{ name: 'Edificio de esquina', side: -1, ix: 0, iz: 1, height: 31.5 }]
    },

    // ── Proxies de los modelos futuros (Blender) ───────────────────────
    // Alturas aproximadas. clearance: radio (m) donde no se generan edificios.
    entities: {
        jaeger: {
            label: 'Jaeger (proxy)',
            shape: 'humanoid',
            height: 80,
            position: [-28, 0, -78],
            rotationY: -10,
            clearance: 20
        },
        kaiju: {
            label: 'Kaiju (proxy)',
            shape: 'beast',
            height: 70,
            position: [-50, 0, 78],
            rotationY: 170,
            clearance: 24
        }
    },

    // ── Paleta del greybox ─────────────────────────────────────────────
    greybox: {
        ground: '#4a4e54',
        roadLine: '#d8d8d8',
        sidewalk: '#7b7f85',
        buildings: ['#8e9298', '#9fa3a9', '#81858b', '#b0b4ba'],
        landmark: '#c8b88e',
        jaeger: '#3d7bd6',
        kaiju: '#d6603d'
    }
}

export default config
