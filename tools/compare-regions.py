"""
compare-regions.py — validación numérica del look (Fase 4).

Compara, región por región, la LUMINANCIA y el COLOR medio de una captura del render con los de
la referencia a color (public/reference/color.jpg). Las regiones están en píxeles de la referencia
(1309 × 736); la captura se reescala a ese tamaño (debe tener el mismo encuadre: preset hero).

Luminancia relativa (Rec. 709) en espacio LINEAL: L = 0.2126 R + 0.7152 G + 0.0722 B.
Estadístico de cada región:
  --stat median (por defecto): ignora las ventanas encendidas → valida la luz (Fase 4)
  --stat mean: las incluye → valida la luz + las ventanas (Fase 5 en adelante)

Uso:   python tools/compare-regions.py captura.png [referencia.jpg] [--stat mean]
Requiere Pillow (pip install pillow).
"""
import sys
from PIL import Image

REGIONS = {
    'cielo alto': (800, 10, 1200, 70),
    'cielo medio': (1050, 150, 1100, 230),
    'cielo junto al horizonte': (1120, 380, 1180, 440),
    'torre cercana (borde izq.)': (20, 250, 160, 480),
    'torre blanca': (190, 120, 320, 480),
    'torre de balcones': (340, 250, 520, 480),
    'edificio bajo comercial': (180, 540, 410, 640),
    'podio de esquina': (600, 480, 830, 600),
    'torre de esquina': (610, 180, 745, 460),
    'zona media': (840, 250, 940, 470),
    'torre del fondo': (935, 100, 1010, 250),
    'horizonte lejano': (1180, 280, 1230, 420),
    'calzada cerca': (640, 660, 900, 730),
    'calzada lejos': (1150, 470, 1260, 530),
}


def linear(c):
    c /= 255
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def measure(image, box):
    pixels = list(image.crop(box).getdata())
    lum = sorted(0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b) for r, g, b in pixels)
    n = len(pixels)
    mean = tuple(int(sum(p[i] for p in pixels) / n) for i in range(3))
    value = sum(lum) / n if STAT == 'mean' else lum[n // 2]
    return value, '#%02x%02x%02x' % mean


STAT = 'median'


def main():
    global STAT
    sys.stdout.reconfigure(encoding='utf-8')  # consola de Windows
    args = sys.argv[1:]
    if '--stat' in args:
        i = args.index('--stat')
        STAT = args[i + 1]
        del args[i:i + 2]
    shot = Image.open(args[0]).convert('RGB')
    ref = Image.open(args[1] if len(args) > 1 else 'public/reference/color.jpg').convert('RGB')
    print(f'Estadístico: {STAT}')
    shot = shot.resize(ref.size)

    print(f"{'región':30s} {'ref L':>7s} {'render L':>9s} {'ratio':>6s}   ref color  render")
    ratios = []
    for name, box in REGIONS.items():
        lr, cr = measure(ref, box)
        ls, cs = measure(shot, box)
        ratio = ls / lr if lr else float('inf')
        ratios.append(ratio)
        flag = '' if 0.75 <= ratio <= 1.33 else ('  ↓ oscuro' if ratio < 1 else '  ↑ claro')
        print(f'{name:30s} {lr:7.3f} {ls:9.3f} {ratio:6.2f}   {cr}    {cs}{flag}')
    inside = sum(1 for r in ratios if 0.75 <= r <= 1.33)
    print(f'\nRegiones dentro de ±33 % de la referencia: {inside}/{len(ratios)}')


if __name__ == '__main__':
    main()
