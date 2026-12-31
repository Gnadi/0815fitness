"""Färbt die Motive ein und schreibt sie als WebP nach src/plakat/motive. Aufruf: faerben.py <Ordner mit den PNG>"""
import sys, os
import numpy as np
from PIL import Image, ImageFilter

quelle = sys.argv[1]
ziel = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/plakat/motive')
os.makedirs(ziel, exist_ok=True)
rgb = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)
zufall = np.random.default_rng(3)
def korn(h, b, stark): return zufall.normal(0, stark, (h, b, 1))
def speichere(feld, name, q=80, **w): Image.fromarray(np.clip(feld, 0, 255).astype(np.uint8)).save(f'{ziel}/{name}.webp', quality=q, method=6, **w)
def da(name): return os.path.exists(f'{quelle}/{name}.png')

# Hände: Licht und Menge getrennt, damit die Hände vor den Namen liegen. Hell, Grund, Dunkel wie in farben.ts.
if da('licht') and da('menge'):
    licht = np.asarray(Image.open(f'{quelle}/licht.png').convert('L'), float)[..., None] / 255
    menge = np.asarray(Image.open(f'{quelle}/menge.png').convert('RGBA'), float)
    for i, (hell, grund, dunkel) in enumerate([('#ff7b3d', '#ff3b1f', '#2a0410'), ('#5f86ff', '#2f49ff', '#070a33'), ('#2fc487', '#00a86b', '#03231d')]):
        t = np.clip((licht - .12) / .88, 0, 1) ** 1.15
        bild = np.where(t < .5, rgb(dunkel) * .55 + rgb(grund) * .45 + (rgb(grund) - rgb(dunkel) * .55 - rgb(grund) * .45) * t * 2, rgb(grund) + (rgb(hell) - rgb(grund)) * (t - .5) * 2)
        speichere(bild * .86 + korn(*licht.shape[:2], 5), f'haende-licht-{i}', 72)
        g = menge[..., :1] / 255
        speichere(np.dstack([rgb(dunkel) + (rgb(grund) - rgb(dunkel)) * np.clip(g * 1.15, 0, 1) + korn(*g.shape[:2], 5), menge[..., 3:]]), f'haende-menge-{i}', 74, alpha_quality=80)

for i in range(3):
    if da(f'c{i}'): Image.open(f'{quelle}/c{i}.png').convert('RGBA').save(f'{ziel}/chrom-{i}.webp', quality=82, method=6)
    if da(f't{i}'):
        b = np.asarray(Image.open(f'{quelle}/t{i}.png').convert('RGB'), float)
        schein = np.asarray(Image.fromarray(np.clip(b - 175, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(45)), float)
        speichere(b + schein * .9 + korn(*b.shape[:2], 3.5), f'tor-{i}', 80)

# Aura: weich verlaufende Lichter, wie eine Langzeitbelichtung aus nächster Nähe.
H, B = 1414, 1000
yy, xx = np.mgrid[0:H, 0:B] / 1000.
for i, (grund, lichter) in enumerate([
    ('#ffe3d1', [('#ff4a2e', .7, .36, .3, .42, .4), ('#ff9d2e', .42, .62, .4, .2, -.5), ('#ff4fa8', .86, .74, .24, .36, .3), ('#8a3dff', .98, .42, .16, .3, 0)]),
    ('#d9f0ff', [('#2b5bff', .68, .34, .3, .44, -.4), ('#19d3c5', .36, .6, .42, .18, .5), ('#8b5bff', .9, .76, .22, .34, .2), ('#ff7ac6', .98, .5, .14, .26, 0)]),
    ('#f3ffd0', [('#ff5fb0', .7, .38, .28, .42, .5), ('#ffc62e', .4, .64, .4, .2, -.4), ('#3dd68c', .92, .74, .24, .34, .2), ('#ff7a3d', .98, .4, .16, .3, 0)]),
]):
    bild = np.ones((H, B, 3)) * rgb(grund)
    welle = .05 * np.sin(yy * 7 + 1.3 * i) + .03 * np.sin(yy * 15 + xx * 4)
    for f, x, y, rx, ry, dreh in lichter:
        c, s = np.cos(dreh), np.sin(dreh); dx, dy = xx + welle - x, yy - y
        a = np.exp(-(((dx * c + dy * s) / rx) ** 2 + ((-dx * s + dy * c) / ry) ** 2) ** 1.35)[..., None] * .95
        bild = bild * (1 - a) + rgb(f) * a
    speichere(bild + korn(H, B, 9), f'aura-{i}', 70)
for d in sorted(os.listdir(ziel)): print(d, os.path.getsize(f'{ziel}/{d}') // 1024, 'KB')
