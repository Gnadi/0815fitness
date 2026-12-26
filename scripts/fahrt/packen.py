"""Packt alles für den Browser: packen.py <roh-ordner> <material-ordner> <ziel-ordner>

welt.bin enthält Formen und Knochenbewegungen als gzip, gelesen von src/demo/fahrt/daten.ts. Bilder werden AVIF.
Zahlen liegen spaltenweise, als Unterschied zum Vorgänger und nach Bytes getrennt. So schrumpfen sie auf einen Bruchteil.
"""
import gzip
import json
import math
import os
import random
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage

import stadt

HIER = os.path.dirname(os.path.abspath(__file__))
ROH, MATERIAL, ZIEL = sys.argv[1:4]


class Paket:
    def __init__(self):
        self.kopf, self.teile, self.ort = {'felder': {}}, [], 0

    def feld(self, name, a, art):
        """art: i16, u16, u8, u32. Zeilen sind Punkte, Spalten bekommen eigene Blöcke."""
        a = np.asarray(a)
        a = a.reshape(len(a), -1)
        typ = {'i16': np.int16, 'u16': np.uint16, 'u8': np.uint8, 'u32': np.uint32}[art]
        g = np.iinfo(typ)
        r = np.round(a).astype(np.int64)
        if r.size and (r.min() < g.min or r.max() > g.max):
            raise ValueError(f'{name}: {r.min()} bis {r.max()} passt nicht in {art}')
        roh = b''
        breit = typ().itemsize
        u = {1: np.uint8, 2: np.uint16, 4: np.uint32}[breit]
        for s in range(r.shape[1]):
            d = np.diff(r[:, s], prepend=0)
            # Zickzack: kleine Unterschiede in beide Richtungen werden kleine Zahlen
            w = 8 * breit
            d = ((d + (1 << (w - 1))) % (1 << w)) - (1 << (w - 1))
            z = ((d << 1) ^ (d >> 63)) & ((1 << w) - 1)
            b = z.astype(u).view(np.uint8).reshape(-1, breit)
            roh += b.T.tobytes()
        self.kopf['felder'][name] = [art, len(a), r.shape[1], self.ort]
        self.teile.append(roh)
        self.ort += len(roh)

    def schreibe(self, datei):
        k = json.dumps(self.kopf, separators=(',', ':')).encode()
        roh = len(k).to_bytes(4, 'little') + k + b''.join(self.teile)
        z = gzip.compress(roh, 9, mtime=0)
        open(datei, 'wb').write(z)
        print('welt.bin', len(roh) // 1024, 'KB roh,', len(z) // 1024, 'KB gepackt', {n: round(len(gzip.compress(t, 6)) / 1024) for n, t in zip(self.kopf['felder'], self.teile) if len(t) > 60000})


def srgb(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= .0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - .055)


def linear(b):
    x = np.asarray(b, np.float32) / 255
    return np.where(x <= .04045, x / 12.92, ((x + .055) / 1.055) ** 2.4)


def avif(a, name, guete, voll=False):
    b = a if isinstance(a, Image.Image) else Image.fromarray(np.clip(np.round(a * 255), 0, 255).astype(np.uint8))
    b.save(f'{ZIEL}/{name}.avif', quality=guete, speed=3, subsampling='4:4:4' if voll else '4:2:0')
    print(name, b.size, os.path.getsize(f'{ZIEL}/{name}.avif') // 1024, 'KB')


def stadtform(p):
    d = np.load(f'{ROH}/stadt.npz')
    e, stoff = d['ecken'], d['stoff']
    m = e.mean(1)
    spalte, zeile = np.digitize(m[:, 0], (-9, 52, 113)), np.digitize(m[:, 1], (-85, -38, 9))
    gruppe = np.select([np.isin(stoff, (stadt.FENSTER, stadt.AUSLAGE)), stoff == stadt.SCHILD, np.isin(stoff, (stadt.ASPHALT, stadt.GEHSTEIG, stadt.PFLASTER, stadt.STRICH))], [1, 2, 3], 0)
    feld = gruppe * 16 + spalte * 4 + zeile
    o = np.lexsort((d['licht'][:, 0, 0], d['licht'][:, 0, 1], stoff, feld))
    e, stoff, feld = e[o], stoff[o], feld[o]
    n, erste, zahl = np.unique(feld, return_index=True, return_counts=True)
    p.kopf['stadt'] = [[int(f // 16), int(a), int(z)] for f, a, z in zip(n, erste, zahl)]
    q = np.round(e * 180)
    p.feld('stadt.a', q[:, 0], 'i16')
    for i, k in ((1, 'b'), (2, 'c'), (3, 'd')):
        p.feld(f'stadt.{k}', np.clip(q[:, i] - q[:, i - 1], -32768, 32767), 'i16')
    g = np.array([4096, 2048])
    l = np.round(d['licht'][o] * g)
    lo, hi = l.min(1), l.max(1)
    # In welcher Ecke das Viereck beginnt und ob es gedreht liegt
    dreh = (np.abs(l[:, 1, 0] - l[:, 0, 0]) < np.abs(l[:, 1, 1] - l[:, 0, 1])).astype(int)
    p.feld('stadt.licht', np.c_[lo, hi - lo], 'u16')
    p.feld('stadt.quer', dreh, 'u8')
    p.feld('stadt.farbe', np.c_[srgb(d['farbe'][o][:, :3] / 1.3), d['farbe'][o][:, 3]] * 255, 'u8')
    p.feld('stadt.stoff', stoff, 'u8')
    mit = np.isin(stoff, (stadt.FENSTER, stadt.AUSLAGE, stadt.SCHILD))
    p.feld('stadt.uv', (d['uv'][o][mit] * 1000).reshape(-1, 8), 'i16')
    p.kopf['stadt_uv_ab'] = int(np.argmax(mit))
    assert mit[np.argmax(mit):np.argmax(mit) + mit.sum()].all()
    p.kopf['lampen'] = np.round(d['lampen'], 2).tolist()
    return d


def lichtbild(d):
    a = np.load(f'{ROH}/licht.npy').astype(np.float32)
    h, b = a.shape[:2]
    mal = b / 4096
    flach = a.max(2)
    ruhig = ndimage.median_filter(flach, 3)
    grell = flach > ruhig * 2.2 + .02
    a[grell] *= (ruhig[grell] / np.maximum(1e-4, flach[grell]))[:, None]
    # Rauschen glätten, aber nie über den Rand eines Vierecks hinaus
    for r in np.round(d['licht'] * [b, h]).astype(int):
        x0, y0, x1, y1 = r[:, 0].min() - 1, r[:, 1].min() - 1, r[:, 0].max() + 1, r[:, 1].max() + 1
        if x1 - x0 > 5 and y1 - y0 > 5:
            s = a[y0:y1, x0:x1]
            a[y0:y1, x0:x1] = ndimage.gaussian_filter(s, (.9, .9, 0), mode='nearest')
    print('LICHT', a.shape, np.percentile(a, (5, 50, 95, 99.9)).round(3))
    avif(srgb(a / 6), 'licht', 62)


def felder_auto(p):
    namen = ['limousine', 'kombi', 'kompakt', 'kleinsuv', 'elektro']
    p.kopf['autos'] = {}
    for datei in namen:
        d = np.load(f'{ROH}/auto_{datei}.npz')
        for vor, n in (('', datei), ('grob_', f'{datei}.grob')):
            schild = d[vor + 'schild'].astype(bool)
            i = np.concatenate([d[vor + 'dreiecke'][~schild], d[vor + 'dreiecke'][schild]])
            # Punkte in der Reihenfolge, in der sie gebraucht werden
            erst = np.unique(i.ravel(), return_index=True)
            folge = erst[0][np.argsort(erst[1])]
            neu = np.zeros(len(d[vor + 'punkte']), int)
            neu[folge] = np.arange(len(folge))
            i = neu[i]
            nr = d[vor + 'richtung'][folge]
            nr = nr / np.maximum(1e-6, np.linalg.norm(nr, axis=1, keepdims=True))
            p.feld(f'{n}.ort', d[vor + 'punkte'][folge] * 8000, 'i16')
            p.feld(f'{n}.richtung', nr * 127 + 128, 'u8')
            p.feld(f'{n}.stoff', d[vor + 'stoff'][folge], 'u8')
            p.feld(f'{n}.frei', d[vor + 'frei'][folge] * 255, 'u8')
            p.feld(f'{n}.dreiecke', i.reshape(-1, 1), 'u16')
            p.kopf['autos'][n] = [int((~schild).sum() * 3), int(len(i) * 3)]


def felder_leute(p):
    p.kopf['leute'] = {}
    streifen = []
    for n in ('maria', 'jacke', 'sakko', 'stiefel', 'gilet'):
        d = np.load(f'{ROH}/{n}.npz')
        p.feld(f'{n}.ort', d['punkte'] * 10000, 'i16')
        p.feld(f'{n}.uv', d['uv'] * 65535, 'u16')
        p.feld(f'{n}.knochen', d['knochen'], 'u8')
        p.feld(f'{n}.gewicht', d['gewicht'] * 255, 'u8')
        p.feld(f'{n}.dreiecke', d['dreiecke'].reshape(-1, 1), 'u16')
        clips, alle, z = {}, [], 0
        for k in d.files:
            if k.startswith('clip_'):
                m = d[k]
                clips[k[5:]] = [z, len(m)]
                alle.append(m.reshape(len(m), -1))
                z += len(m)
        p.feld(f'{n}.bewegung', np.concatenate(alle) * 8000, 'i16')
        p.kopf['leute'][n] = clips
        b = Image.open(f'{ROH}/{n}.png')
        # Haare und Wimpern: unter dem Durchsichtigen dieselbe Farbe weiterführen
        a = np.asarray(b).astype(np.float32)
        zu = a[..., 3] < 90
        idx = ndimage.distance_transform_edt(zu, return_distances=False, return_indices=True)
        a[..., :3] = a[idx[0], idx[1], :3]
        avif(Image.fromarray(a.astype(np.uint8)), n, 55 if n == 'maria' else 45)


def baumform(p):
    r = random.Random(5)
    P, N, U, F = [], [], [], []

    def viereck(ecken, normalen, uv, frei):
        P.extend(ecken), N.extend(normalen), U.extend(uv), F.extend(frei)
    # Stamm und ein paar Äste, uv x < 0 heißt Rinde
    def ast(a, b, r0, r1):
        a, b = np.array(a, float), np.array(b, float)
        t = (b - a) / np.linalg.norm(b - a)
        s = np.cross(t, [1, 0, 0] if abs(t[0]) < .9 else [0, 1, 0])
        s /= np.linalg.norm(s)
        q = np.cross(t, s)
        for i in range(6):
            w0, w1 = math.tau * i / 6, math.tau * (i + 1) / 6
            n0, n1 = s * math.cos(w0) + q * math.sin(w0), s * math.cos(w1) + q * math.sin(w1)
            viereck([a + n0 * r0, a + n1 * r0, b + n1 * r1, b + n0 * r1], [n0, n1, n1, n0], [(-1, 0)] * 4, [.7, .7, .5, .5])
    ast((0, 0, .1), (.05, .02, 2.6), .13, .10)
    ast((.05, .02, 2.6), (.1, -.05, 4.6), .10, .04)
    for w in range(5):
        w = w * 1.26 + .3
        ast((.05, 0, 2.3 + r.random() * .8), (math.cos(w) * 1.15, math.sin(w) * 1.15, 3.9 + r.random() * .7), .055, .02)
    mitte = np.array([.05, 0, 4.55])
    for i in range(120):
        w, h = r.uniform(0, math.tau), r.uniform(-1, 1)
        rad = r.uniform(.35, 1) ** .5
        n = np.array([math.cos(w) * math.sqrt(1 - h * h), math.sin(w) * math.sqrt(1 - h * h), h])
        c = mitte + n * [1.55, 1.55, 1.75] * rad * r.uniform(.8, 1.05)
        a = n * .8 + np.array([r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(-.6, .9)])
        a /= np.linalg.norm(a)
        s = np.cross(a, [0, 0, 1])
        s /= np.linalg.norm(s)
        q = np.cross(s, a)
        w = r.uniform(-.5, .5)
        s, q = s * math.cos(w) + q * math.sin(w), q * math.cos(w) - s * math.sin(w)
        g = r.uniform(.62, .95)
        ecken = [c - s * g - q * g, c + s * g - q * g, c + s * g + q * g, c - s * g + q * g]
        k = r.randrange(4)
        u, v = k % 2 / 2, k // 2 / 2
        nn = []
        fr = []
        for e in ecken:
            x = (e - mitte) / [1.6, 1.6, 1.8]
            l = np.linalg.norm(x)
            nn.append(x / max(.01, l))
            fr.append(min(1, .25 + .75 * max(0, l - .25) + .15 * x[2]))
        viereck(ecken, nn, [(u, v), (u + .5, v), (u + .5, v + .5), (u, v + .5)], fr)
    p.feld('baum.ort', np.array(P) * 4000, 'i16')
    p.feld('baum.richtung', np.array(N) * 127 + 128, 'u8')
    p.feld('baum.uv', np.array(U) * 1000, 'i16')
    p.feld('baum.frei', np.clip(F, 0, 1) * np.full(len(F), 255.0), 'u8')
    blatt = np.zeros((512, 512, 4), np.float32)
    for k, (bild, x, y, g) in enumerate(((0, 0, 60, 250), (1, 150, 60, 250), (0, 150, 70, 230), (1, 265, 30, 240))):
        b = Image.open(f'{ROH}/zweig_{bild}.png').convert('RGBA').crop((x, y, x + g, y + g)).resize((256, 256), 1)
        a = np.asarray(b).astype(np.float32) / 255
        yy, xx = np.mgrid[0:256, 0:256] / 127.5 - 1
        rand = np.clip((1.0 - np.hypot(xx, yy) + ndimage.gaussian_filter(np.random.default_rng(k).random((256, 256)), 6) * 1.2 - .6) * 6, 0, 1)
        a = a.copy()
        a[..., 3] *= rand
        zu = a[..., 3] < .4
        i = ndimage.distance_transform_edt(zu, return_distances=False, return_indices=True)
        a[..., :3] = a[i[0], i[1], :3]
        blatt[k // 2 * 256:k // 2 * 256 + 256, k % 2 * 256:k % 2 * 256 + 256] = a
    avif(blatt, 'blaetter', 60)


def kabine(p):
    d = np.load(f'{ROH}/kabine.npz')
    for n, a, b in (('kabine', 'punkte', 'dreiecke'), ('lenkrad', 'rad_punkte', 'rad_dreiecke')):
        i = d[b]
        erst = np.unique(i.ravel(), return_index=True)
        folge = erst[0][np.argsort(erst[1])]
        neu = np.zeros(len(d[a]), int)
        neu[folge] = np.arange(len(folge))
        p.feld(f'{n}.ort', d[a][folge] * 6500, 'i16')
        p.feld(f'{n}.dreiecke', neu[i].reshape(-1, 1), 'u16')
    s = np.load(f'{ROH}/spiegel.npz')
    for n in ('innen', 'links', 'rechts'):
        p.feld(f'spiegel_{n}.ort', s[f'{n}_punkte'] * 20000, 'i16')
        p.feld(f'spiegel_{n}.dreiecke', s[f'{n}_dreiecke'].reshape(-1, 1), 'u16')


def rundumbilder():
    def lade(n):
        return Image.open(f'{ROH}/{n}.png').convert('RGBA')

    def fuelle(a, alpha):
        i = ndimage.distance_transform_edt(alpha < .98, return_distances=False, return_indices=True)
        return a[i[0], i[1]]
    for teil, g in (('vorn', (2400, 2032)), ('rund', (2880, 1440)), ('lenkrad', (1056, 792))):
        b = np.asarray(lade(f'{teil}_grund').resize(g, 1)).astype(np.float32) / 255
        avif(fuelle(b[..., :3], b[..., 3]), f'{teil}_grund', 60)
        for satz, lichter in (('nah', ('innen', 'handy', 'gegen')), ('strasse', ('laterne_vorn', 'laterne_seite', 'laterne_hinten'))):
            k = []
            for l in lichter:
                b = np.asarray(lade(f'{teil}_{l}').resize((g[0] // 2, g[1] // 2), 1)).astype(np.float32) / 255
                hell = (b[..., :3] * [.3, .55, .15]).sum(-1)
                k.append(ndimage.gaussian_filter(fuelle(hell, b[..., 3]), .5))
            avif(np.stack(k, -1), f'{teil}_{satz}', 55, True)
    a, b = lade('innen_grund'), lade('innen_innen')
    avif(a, 'spiegel_grund', 60), avif(b.convert('RGB'), 'spiegel_innen', 55)


def flaechen():
    tex = f'{MATERIAL}/tex'
    lagen = []
    for n, k in (('plastered_wall_04', .75), ('concrete_pavement', .45), ('clay_roof_tiles_02', .9), ('asphalt_02', 1), ('precast_stone_paving', .9), ('cobblestone_pavement', 1)):
        a = np.asarray(Image.open(f'{tex}/{n}_diff.jpg').convert('RGB').resize((512, 512), 1)).astype(np.float32) / 255
        a = a / ndimage.gaussian_filter(a, (60, 60, 0), mode='wrap')
        lagen.append(np.clip((1 + (a - 1) * k) * .5, 0, 1))
    avif(np.concatenate(lagen), 'flaechen', 48)
    lagen = []
    for n in ('asphalt_02', 'precast_stone_paving', 'cobblestone_pavement'):
        a = np.asarray(Image.open(f'{tex}/{n}_nor_gl.jpg').convert('RGB').resize((512, 512), 1)).astype(np.float32) / 255
        a[..., 2] = np.asarray(Image.open(f'{tex}/{n}_rough.jpg').convert('L').resize((512, 512), 1)) / 255
        lagen.append(a)
    avif(np.concatenate(lagen), 'relief', 45, True)


def schilder():
    schriften = [f for f in ('/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/usr/share/fonts/truetype/liberation/LiberationSerif-Italic.ttf', '/usr/share/fonts/truetype/liberation/LiberationSansNarrow-Bold.ttf', f'{ROH}/../arbeit/archivo.ttf') if os.path.exists(f)]
    b = Image.new('L', (768, 2048))
    z = ImageDraw.Draw(b)
    for i, name in enumerate(stadt.LADEN):
        f, g = schriften[i % len(schriften)], 104
        while (s := ImageFont.truetype(f, g)).getlength(name) > 700:
            g -= 4
        z.text((384, i * 128 + 64), name, fill=255, font=s, anchor='mm')
    avif(b, 'schilder', 45)


def laeden():
    """Acht Räume und Auslagen als ein Bild: je Laden oben der Raum, unten die Ware mit durchsichtigem Grund. Reihenfolge wie in stadt.LADENART."""
    b, h, a = 640, 410, 256
    blatt = Image.new('RGBA', (b * 4, (h + a) * 2))
    for i, n in enumerate(('brot', 'lokal', 'buch', 'mode', 'hell', 'gruen', 'raeder', 'schuhe')):
        x, y = i % 4 * b, i // 4 * (h + a)
        blatt.paste(Image.open(f'{ROH}/raum_{n}.png').convert('RGB').convert('RGBA').resize((b, h), 1), (x, y))
        ware = np.asarray(Image.open(f'{ROH}/auslage_{n}.png').convert('RGBA').resize((b, a), 1))
        # Farbe über den Rand hinausziehen, sonst entstehen dunkle Säume
        i2 = ndimage.distance_transform_edt(ware[..., 3] < 200, return_distances=False, return_indices=True)
        blatt.paste(Image.fromarray(np.dstack([ware[i2[0], i2[1], :3], ware[..., 3]])), (x, y + h))
    avif(blatt, 'laeden', 60)


def himmel():
    import bpy
    im = bpy.data.images.load(f'{MATERIAL}/arbeit/himmel.hdr')
    w, h = im.size
    a = np.array(im.pixels[:], np.float32).reshape(h, w, 4)[::-1, :, :3][:h // 2]
    # Heller Rand am Horizont: sanft gestaucht, der Shader zieht es wieder auseinander
    avif(srgb(1 - np.exp(-a * 1.1)), 'himmel', 60)


def standbilder():
    for n in ('standplatz', 'laeutet', 'fahrt', 'abholung', 'einstieg', 'ziel'):
        b = Image.open(f'{ROH}/still_{n}.png').convert('RGB')
        b.save(f'{ZIEL}/{n}.avif', quality=50, speed=3)
        print(n, os.path.getsize(f'{ZIEL}/{n}.avif') // 1024, 'KB')


if __name__ == '__main__':
    os.makedirs(ZIEL, exist_ok=True)
    was = sys.argv[4:] or ['form', 'licht', 'rund', 'flaechen', 'laeden', 'himmel']
    if 'form' in was:
        p = Paket()
        p.kopf['aufstellung'] = json.load(open(f'{HIER}/aufstellung.json'))
        stadtform(p), kabine(p), felder_auto(p), felder_leute(p), baumform(p)
        p.schreibe(f'{ZIEL}/welt.bin')
    if 'licht' in was:
        lichtbild(np.load(f'{ROH}/stadt.npz'))
    if 'rund' in was:
        rundumbilder()
    if 'flaechen' in was:
        flaechen(), schilder()
    if 'laeden' in was:
        laeden()
    if 'himmel' in was:
        himmel()
    if 'standbilder' in was:
        # Ziel ist hier src/demo/taxi
        standbilder()
