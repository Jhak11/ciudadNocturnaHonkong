import * as THREE from 'three'
import m from '../../config/measurements.js'
import { box, cylinder, merge, part, tone } from './propGeometry.js'

/**
 * BuildingProps — piezas que dan volumen a las fachadas y vida a las azoteas de toda la ciudad.
 *
 * Mismo formato que PropLibrary, que las incluye en su catálogo. Casi todas son UNA parte: los tonos van en
 * los vértices y el color de cada copia los multiplica, así que cada tipo cuesta un draw call por sector.
 *
 *   Fachada: origen en la pared, a la altura del suelo del piso, hacia +Z. Se estiran a lo ancho (x).
 *   Azotea:  origen en el suelo de la azotea.
 */
export default class BuildingProps {
    /** @param {object} materials  los de PropLibrary */
    constructor(materials) {
        this.materials = materials
        this.types = {
            balcony: this.#balcony(),
            bayWindow: this.#bayWindow(),
            acBox: this.#acBox(),
            laundry: this.#laundry(),
            pipe: this.#one('bajante', [tone(box(0.13, 1, 0.13, 0, 0.5, 0.07), '#c8c8c8')]),
            chiller: this.#chiller(),
            duct: this.#duct(),
            roofTank: this.#roofTank(),
            roofMast: this.#roofMast(),
            roofDish: this.#roofDish(),
            roofGarden: this.#roofGarden(),
            roofRail: this.#roofRail(),
            beacon: this.#beacon()
        }
    }

    #one(name, pieces, castShadow = false) {
        return [part(name, merge(pieces), this.materials.matte, castShadow, 'color')]
    }

    /** 1 × 1 en planta: losa, antepecho, costados y pasamanos. Los costados se estiran con el largo, y no se nota. */
    #balcony() {
        const { height } = m.props.balcony
        return this.#one('balcón', [
            tone(box(1, 0.16, 1, 0, 0.08, 0.5), '#e4e4e4'),
            tone(box(1, height - 0.4, 0.07, 0, 0.16 + (height - 0.4) / 2, 0.965), '#ffffff'),
            tone(box(1, 0.05, 0.05, 0, height - 0.025, 0.965), '#4a4a4a'),
            ...[-1, 1].map((s) => tone(box(0.015, height - 0.16, 0.93, s * 0.4925, 0.16 + (height - 0.16) / 2, 0.465), '#d2d2d2'))
        ], true)
    }

    /** Caja abierta de 1 × 1 × 1 alrededor de la ventana: el vidrio y su luz los sigue pintando el shader. */
    #bayWindow() {
        return this.#one('mirador', [
            tone(box(1, 0.09, 1, 0, 0.955, 0.5), '#ffffff'),
            tone(box(1, 0.14, 1, 0, 0.07, 0.5), '#e0e0e0'),
            ...[-1, 1].map((s) => tone(box(0.06, 0.77, 1, s * 0.47, 0.525, 0.5), '#d6d6d6'))
        ], true)
    }

    /** Aire acondicionado, con su centro como origen: el cajón y el hueco del ventilador. */
    #acBox() {
        const { width: w, height: h, depth: d } = m.props.acUnit
        return this.#one('aire', [tone(box(w, h, d), '#ffffff'), tone(new THREE.CircleGeometry(0.17, 8).translate(w * 0.15, 0, d / 2 + 0.01), '#2a2c2f')])
    }

    /** Tendedero: dos varas y tres prendas. El color de la copia tiñe la ropa. */
    #laundry() {
        const { width: w, height: h, depth: d } = m.props.laundry
        const cloths = [[-0.45, 0.42, 0.75, '#ffffff'], [0.05, 0.34, 0.5, '#b0b0b0'], [0.48, 0.38, 0.62, '#e0d0d0']]
        return this.#one('tendedero', [
            ...[-1, 1].map((s) => tone(box(0.03, 0.03, d, (s * w) / 2.2, h, d / 2), '#70757a')),
            tone(box(w, 0.03, 0.03, 0, h, d - 0.05), '#70757a'),
            ...cloths.map(([x, cw, ch, hex]) => tone(box(cw, ch, 0.02, x, h - ch / 2, d - 0.05), hex))
        ])
    }

    /** Climatizadora de oficinas: cajón con dos ventiladores arriba y rejilla delante. */
    #chiller() {
        const { width: w, height: h, depth: d } = m.props.chiller
        return this.#one('climatizadora', [
            tone(box(w, h - 0.3, d, 0, 0.2 + (h - 0.3) / 2), '#b9bcbe'),
            tone(box(w * 0.9, 0.2, d * 0.8, 0, 0.1), '#4b4e52'),
            tone(box(w * 0.86, h * 0.45, 0.04, 0, h * 0.5, d / 2), '#5c6064'),
            ...[-1, 1].map((s) => tone(cylinder(0.48, 0.48, 0.14, 10, (s * w) / 4, h - 0.05), '#3a3d40'))
        ])
    }

    /** Conducto de 1 m de largo (se estira en x) sobre dos apoyos. */
    #duct() {
        const { width: w, height: h } = m.props.duct
        return this.#one('conducto', [
            tone(box(1, w, w, 0, h - w / 2), '#a9adb0'),
            ...[-0.42, 0.42].map((x) => tone(box(0.03, h - w, w * 0.8, x, (h - w) / 2), '#5a5d60'))
        ])
    }

    // Versiones ligeras de las de PropLibrary, que visten de cerca los edificios de la avenida: una sola parte

    #roofTank() {
        const { radius: r, height: h, legs } = m.props.waterTank
        return this.#one('depósito', [
            tone(cylinder(r, r, h, 10, 0, legs + h / 2), '#8a8f92'),
            tone(cylinder(0.1, r * 1.05, 0.5, 10, 0, legs + h + 0.25), '#74797c'),
            ...[-1, 1].map((s) => tone(box(0.16, legs, r * 1.5, s * r * 0.65, legs / 2), '#5a5d60'))
        ], true)
    }

    #roofMast() {
        const { height: h, radius: r } = m.props.antenna
        return this.#one('mástil', [
            tone(cylinder(r, r * 2, h, 4, 0, h / 2), '#8d9195'),
            ...[[1.3, 0.7], [0.9, 0.85]].map(([w, at]) => tone(box(w, 0.05, 0.05, 0, h * at), '#8d9195'))
        ])
    }

    #roofDish() {
        const r = m.props.dish.radius
        return this.#one('parabólica', [
            tone(cylinder(r, r * 0.25, 0.25, 10).rotateX(0.9).translate(0, 1.2, 0), '#d2d4d2'),
            tone(box(0.1, 1.1, 0.1, 0, 0.55), '#6d6f72')
        ])
    }

    /** Jardinera con dos matas. */
    #roofGarden() {
        const { length: l, width: w, height: h } = m.props.planter
        const bush = (x, s) => tone(new THREE.IcosahedronGeometry(0.42 * s, 0).translate(x, h + 0.2, 0), s > 1 ? '#4d6b40' : '#5c7a48')
        return this.#one('jardinera', [tone(box(l * 1.5, h, w * 1.3, 0, h / 2), '#8b7f70'), bush(-0.42, 1.15), bush(0.42, 0.95)])
    }

    /** Tramo de barandilla: una barra y dos postes. */
    #roofRail() {
        const { module: l, height: h } = m.props.roofRail
        return this.#one('barandilla', [
            tone(box(l, 0.06, 0.06, 0, h), '#8d9195'),
            ...[-l / 4, l / 4].map((x) => tone(box(0.05, h, 0.05, x, h / 2), '#7c8084'))
        ])
    }

    /** Luz roja de balizamiento, para que no choquen los aviones. */
    #beacon() {
        return [
            part('poste', cylinder(0.05, 0.07, 1.6, 5, 0, 0.8), this.materials.roofMetal),
            part('luz', new THREE.SphereGeometry(0.28, 8, 6).translate(0, 1.75, 0), this.materials.warning)
        ]
    }
}
