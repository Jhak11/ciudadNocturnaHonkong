/**
 * Coreografía de la pelea. Los movimientos están en los clips de Blender; aquí, cuándo pasa cada cosa.
 *
 * Todos los tiempos son segundos desde que empieza la pelea, seguidos a través de los tres estados. Los
 * dos personajes leen el mismo reloj: por eso el golpe y la reacción no se pueden separar.
 * Si se reanima algún golpe en Blender, hay que cambiar aquí su `at`.
 */
export default {
    states: [
        { name: 'Tanteo', clip: 'fight1', duration: 7 },
        { name: 'Agarre', clip: 'fight2', duration: 8 },
        { name: 'Desenlace', clip: 'fight3', duration: 9 }
    ],

    // `on`: [personaje, hueso] donde saltan las chispas. `sparks`: tipo y cantidad.
    // `freeze`: s que se congelan los dos al tocarse (da peso). `slow`: cámara lenta posterior
    hits: [
        { at: 1.8, on: ['jaeger', 'Puppet_R_Hand'], force: 0.8, freeze: 0.08, sparks: ['blood', 90] },
        { at: 4.6, on: ['jaeger', 'Puppet_Chest_Leaf'], force: 0.85, freeze: 0.08, sparks: ['metal', 160] },
        { at: 9.4, on: ['jaeger', 'Puppet_L_Hand'], force: 0.9, freeze: 0.08, sparks: ['metal', 140] },
        // Mientras muerde: tirones
        { at: 10.0, on: ['jaeger', 'Puppet_L_Hand'], force: 0.25, sparks: ['metal', 50] },
        { at: 10.6, on: ['jaeger', 'Puppet_L_Hand'], force: 0.3, sparks: ['metal', 60] },
        { at: 11.3, on: ['jaeger', 'Puppet_L_Hand'], force: 0.25, sparks: ['metal', 50] },
        { at: 12.2, on: ['jaeger', 'Puppet_R_Hand'], force: 1, freeze: 0.1, sparks: ['blood', 160] },
        { at: 17.2, on: ['jaeger', 'Puppet_Chest_Leaf'], force: 1.1, freeze: 0.1, sparks: ['metal', 260], cutsPower: true },
        { at: 20.8, on: ['kaiju', 'Neck2'], force: 1.2, freeze: 0.12, sparks: ['blood', 300], bolt: true, slow: { rate: 0.25, time: 0.7 } }
    ],

    // Pies y manos que caen al suelo
    stomps: [
        { at: 0.88, on: ['jaeger', 'Puppet_L_Foot'], force: 0.8 },
        { at: 5.3, on: ['jaeger', 'Puppet_R_Foot'], force: 0.7 },
        { at: 6.3, on: ['kaiju', 'R_Hand'], force: 0.6 },
        { at: 6.75, on: ['jaeger', 'Puppet_R_Foot'], force: 0.6 },
        { at: 9.5, on: ['kaiju', 'L_Foot'], force: 0.7 },
        { at: 13.3, on: ['kaiju', 'L_Hand'], force: 0.8 },
        { at: 16, on: ['kaiju', 'L_Foot'], force: 0.6 },
        { at: 18, on: ['jaeger', 'Puppet_R_Foot'], force: 0.9 },
        { at: 21.3, on: ['kaiju', 'Neck1'], force: 1.1 }, // cae sobre los codos
        { at: 23.4, on: ['jaeger', 'Puppet_L_Foot'], force: 0.7 }
    ],

    roars: [{ at: 0.4, force: 0.7 }, { at: 3.9, force: 0.9 }, { at: 8.9, force: 1 }, { at: 12.35, force: 0.7 }, { at: 16.6, force: 1 }, { at: 20.95, force: 1.1 }],

    sword: [19.3, 23.2], // la espada solo existe entre estos segundos
    powerCut: 2.4, // s que tarda el reactor en recuperarse del coletazo
    blendIn: 0.35, // s de la postura normal a la pelea
    interrupt: 1.2, // s para salir si se cancela a medias
    recover: 7, // s que tarda el Kaiju herido en incorporarse al terminar
    woundedRate: 0.6, // velocidad de su reposo después: respira más despacio

    sparks: {
        max: 900,
        metal: { color: '#ffa040', intensity: 5, speed: [14, 55], size: 0.6, life: [0.5, 1.5] },
        blood: { color: '#20d8ff', intensity: 1.6, speed: [10, 40], size: 1, life: [0.7, 1.9] } // sangre de Kaiju, bioluminiscente
    }
}
