"""Figuren für die 3D-Fahrt: leute.py <ordner mit glb> <ausgabeordner> [schau]

Figuren und Bewegungen stammen aus der Microsoft Rocketbox Avatar Library (MIT, siehe docs/QUELLEN.md). Alle teilen sich ein Skelett.
Von den 80 Knochen bleiben 22. Finger und Gesicht behalten die Haltung aus dem ersten Bild der Bewegung.
"""
import io
import json
import math
import struct
import sys

import numpy as np
from PIL import Image

KNOCHEN = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'] + [f'{s} {k}' for s in 'LR' for k in ('Clavicle', 'UpperArm', 'Forearm', 'Hand', 'Thigh', 'Calf', 'Foot', 'Toe0')]
TAKT = 10
# Name: Figur, Bewegungen, Kantenlänge der Textur je Teil
LEUTE = {
    'maria': ('female-adult-09', {'winkt': 'f-wave-01', 'wartet': 'f-idle-waiting-01', 'sitzt': 'f-sit-chair-idle-look-around', 'geht': None}, 512),
    'jacke': ('male-adult-12', {'steht': 'm-cell-phone-textmessage', 'geht': None}, 256),
    'sakko': ('male-adult-03', {'steht': 'm-idle-waiting-01', 'geht': None}, 256),
    'stiefel': ('female-adult-07', {'steht': 'f-cell-phone-textmessage', 'geht': None}, 256),
    'gilet': ('business-male-04', {'steht': 'm-gestic-talk-neutral-01', 'geht': None}, 256),
}
ART = {5120: (np.int8, 1), 5121: (np.uint8, 1), 5122: (np.int16, 2), 5123: (np.uint16, 2), 5125: (np.uint32, 4), 5126: (np.float32, 4)}
BREIT = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


class Glb:
    def __init__(self, pfad):
        b = open(pfad, 'rb').read()
        n = struct.unpack('<I', b[12:16])[0]
        self.g, self.b = json.loads(b[20:20 + n]), b[28 + n:]

    def lies(self, i):
        a = self.g['accessors'][i]
        v = self.g['bufferViews'][a['bufferView']]
        typ, gr = ART[a['componentType']]
        k = BREIT[a['type']]
        o, schritt = v.get('byteOffset', 0) + a.get('byteOffset', 0), v.get('byteStride') or gr * k
        roh = np.frombuffer(self.b, np.uint8, count=schritt * (a['count'] - 1) + gr * k, offset=o)
        x = np.lib.stride_tricks.as_strided(roh, (a['count'], gr * k), (schritt, 1)).copy().view(typ).reshape(a['count'], k)
        return x / np.iinfo(typ).max if a.get('normalized') else x

    def bild(self, i):
        v = self.g['bufferViews'][self.g['images'][i]['bufferView']]
        return Image.open(io.BytesIO(self.b[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]))


def drehung(q):
    x, y, z, w = q / np.linalg.norm(q)
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])


def mal(a, b):
    x1, y1, z1, w1 = a
    x2, y2, z2, w2 = b
    return np.array([w1 * x2 + x1 * w2 + y1 * z2 - z1 * y2, w1 * y2 - x1 * z2 + y1 * w2 + z1 * x2, w1 * z2 + x1 * y2 - y1 * x2 + z1 * w2, w1 * w2 - x1 * x2 - y1 * y2 - z1 * z2])


def ganz(g, dreh, ort):
    """Lage jedes Knotens in der Welt, mit ausgetauschten Drehungen und Orten."""
    n = g.g['nodes']
    eltern = {k: i for i, x in enumerate(n) for k in x.get('children', [])}
    fertig = {}

    def m(i):
        if i not in fertig:
            x, a = n[i], np.eye(4)
            name = x.get('name', '')
            a[:3, :3] = drehung(dreh.get(name, np.array(x.get('rotation', (0, 0, 0, 1)), float))) * np.array(x.get('scale', (1, 1, 1)))
            a[:3, 3] = ort.get(name, x.get('translation', (0, 0, 0)))
            fertig[i] = m(eltern[i]) @ a if i in eltern else a
        return fertig[i]
    return {i: m(i) for i in range(len(n))}


def bewegung(g):
    """Drehungen aller Knochen je Bild, dazu der Ort des Beckens."""
    a = g.g['animations'][0]
    dauer = max(g.lies(s['input']).max() for s in a['samplers'])
    zeiten = np.arange(0, min(dauer, 6.0), 1 / TAKT)
    bilder = [({}, {}) for _ in zeiten]
    for k in a['channels']:
        name, pfad = g.g['nodes'][k['target']['node']]['name'], k['target']['path']
        t, w = g.lies(a['samplers'][k['sampler']]['input']).ravel(), g.lies(a['samplers'][k['sampler']]['output']).astype(float)
        if pfad == 'scale' or (pfad == 'translation' and name != 'Bip01 Pelvis') or name.startswith('Bip01.') or name == 'Bip01':
            continue
        for i, z in enumerate(zeiten):
            j = min(np.searchsorted(t, z), len(t) - 1)
            v = max(0, j - 1)
            f = 0 if j == v else np.clip((z - t[v]) / (t[j] - t[v]), 0, 1)
            x, y = w[v], w[j]
            if pfad == 'rotation' and x @ y < 0:
                y = -y
            bilder[i][0 if pfad == 'rotation' else 1][name] = x * (1 - f) + y * f
    return bilder


def gang(basis):
    """Ein Schritt mit jedem Bein, aus Sinuskurven auf die ruhige Haltung gelegt."""
    raus = []
    n = 12
    for i in range(n):
        d, o = dict(basis[0]), dict(basis[1])
        for s, ph in (('L', 0), ('R', math.pi)):
            w = 2 * math.pi * i / n + ph
            ruhe = {'Thigh': (0, 0, 0, 1), 'Calf': (0, 0, 0, 1)}
            for knochen, grad in (('Thigh', 24 * math.sin(w) + 4), ('Calf', -(8 + 34 * max(0, math.cos(w + .35)) ** 1.5)), ('UpperArm', -17 * math.sin(w)), ('Forearm', 10 - 7 * math.sin(w))):
                h = math.radians(grad) / 2
                name = f'Bip01 {s} {knochen}'
                d[name] = mal(d[name], np.array([0, 0, math.sin(h), math.cos(h)]))
        raus.append((d, o))
    return raus


def figur(ordner, name):
    datei, clips, kante = LEUTE[name]
    g = Glb(f'{ordner}/{datei}.glb')
    n = g.g['nodes']
    haut = g.g['skins'][0]
    invers = g.lies(haut['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1).astype(float)
    namen = [n[i]['name'] for i in haut['joints']]
    eltern = {k: i for i, x in enumerate(n) for k in x.get('children', [])}
    bleibt = {f'Bip01 {k}': i for i, k in enumerate(KNOCHEN)}

    def halter(i):
        while n[i]['name'] not in bleibt:
            if i not in eltern:
                return bleibt['Bip01 Pelvis'], next(j for j, x in enumerate(n) if x['name'] == 'Bip01 Pelvis')
            i = eltern[i]
        return bleibt[n[i]['name']], i
    ziel = [halter(i) for i in haut['joints']]
    # Geometrie und Textur aus allen Teilen: Körper, Kopf, Haare
    teile = {}
    P, U, J, W, I, z = [], [], [], [], [], 0
    streifen = Image.new('RGBA', (kante * 3, kante))
    prim = g.g['meshes'][0]['primitives']
    for q in prim:
        m = g.g['materials'][q['material']]
        quelle = g.g['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']]['source']
        bn = g.g['images'][quelle]['name']
        platz = 0 if 'body' in bn else 1 if 'head' in bn else 2
        b = g.bild(quelle).convert('RGBA').resize((kante, kante), 1)
        if platz < 2:
            b.putalpha(255)
        streifen.paste(b, (platz * kante, 0))
        a = q['attributes']
        uv = g.lies(a['TEXCOORD_0']).astype(float)
        uv = np.where((uv < -.01) | (uv > 1.01), uv % 1, np.clip(uv, 0, 1))
        r = 1.5 / kante
        P.append(g.lies(a['POSITION']).astype(float)), J.append(g.lies(a['JOINTS_0']).astype(int)), W.append(g.lies(a['WEIGHTS_0']).astype(float))
        U.append(np.c_[(platz + uv[:, 0] * (1 - 2 * r) + r) / 3, uv[:, 1]])
        I.append(g.lies(q['indices']).ravel().reshape(-1, 3).astype(int) + z)
        z += len(P[-1])
    P, U, J, W, I = map(np.concatenate, (P, U, J, W, I))
    W /= W.sum(1, keepdims=True)
    yz = np.array([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0], [0, 0, 0, 1.0]])
    aus = {}
    grund = None
    for clip, bew in clips.items():
        if bew:
            bilder = bewegung(Glb(f'{ordner}/{bew}.glb'))
            erste = bilder[0]
        else:
            bilder = gang(erste)
        mats = []
        for d, o in bilder:
            welt = ganz(g, d, o)
            if grund is None:
                # Finger und Gesicht einmal in ihre Haltung bringen und an Hand oder Kopf hängen
                neu = np.zeros((len(P), 4))
                h = np.c_[P, np.ones(len(P))]
                bind = {i: np.linalg.inv(invers[k]) for k, i in enumerate(haut['joints'])}
                for k, (kn, kj) in enumerate(ziel):
                    voll = welt[haut['joints'][k]] @ invers[k]
                    basis = welt[kj] @ np.linalg.inv(bind[kj]) if kj in bind else welt[kj]
                    m = np.linalg.inv(basis) @ voll
                    g_ = (W * (J == k)).sum(1)
                    neu += (h @ m.T) * g_[:, None]
                grund = neu[:, :3]
                bindm = {kn: (np.linalg.inv(bind[kj]) if kj in bind else np.eye(4), kj) for kn, kj in ziel}
                for kn in range(len(KNOCHEN)):
                    bindm.setdefault(kn, (np.eye(4), next(j for j, x in enumerate(n) if x['name'] == 'Bip01 ' + KNOCHEN[kn])))
            mats.append([(yz @ welt[bindm[k][1]] @ bindm[k][0] @ np.linalg.inv(yz))[:3] for k in range(len(KNOCHEN))])
        aus[clip] = np.array(mats)
    # Knochen zusammenfassen: höchstens vier je Punkt
    G = np.zeros((len(P), len(KNOCHEN)))
    for k, (kn, _) in enumerate(ziel):
        G[:, kn] += (W * (J == k)).sum(1)
    top = np.argsort(-G, 1)[:, :4]
    gew = np.take_along_axis(G, top, 1)
    gew /= gew.sum(1, keepdims=True)
    return dict(punkte=grund @ yz[:3, :3].T, uv=U, knochen=top, gewicht=gew, dreiecke=I, **{f'clip_{k}': v for k, v in aus.items()}), streifen


def stelle(f, clip, bild):
    m = f[f'clip_{clip}'][bild]
    h = np.c_[f['punkte'], np.ones(len(f['punkte']))]
    return sum(np.einsum('nij,nj->ni', m[f['knochen'][:, k]], h) * f['gewicht'][:, k:k + 1] for k in range(4))


def zeichne(f, tex, clip, bild, dreh):
    """Kleine Vorschau ohne Blender."""
    p = stelle(f, clip, bild)
    c, s = math.cos(dreh), math.sin(dreh)
    x, y, z = p[:, 0] * c - p[:, 1] * s, p[:, 0] * s + p[:, 1] * c, p[:, 2]
    B = np.zeros((300, 200, 3), np.uint8) + 230
    t = np.asarray(tex.convert('RGB'))
    from PIL import ImageDraw
    im = Image.fromarray(B)
    d = ImageDraw.Draw(im)
    for i in f['dreiecke'][np.argsort(-y[f['dreiecke']].mean(1))]:
        uv = f['uv'][i].mean(0)
        fa = t[min(int(uv[1] * t.shape[0]), t.shape[0] - 1), min(int(uv[0] * t.shape[1]), t.shape[1] - 1)]
        d.polygon([(100 + x[k] * 140, 285 - z[k] * 140) for k in i], fill=tuple(int(v) for v in fa))
    return im


if __name__ == '__main__':
    ordner, ziel = sys.argv[1:3]
    schau = []
    for name in LEUTE:
        f, tex = figur(ordner, name)
        print(name, len(f['punkte']), 'Punkte', len(f['dreiecke']), 'Dreiecke', {k: v.shape[0] for k, v in f.items() if k.startswith('clip')})
        np.savez(f'{ziel}/{name}.npz', **f)
        tex.save(f'{ziel}/{name}.png')
        if 'schau' in sys.argv:
            for c in LEUTE[name][1]:
                schau += [zeichne(f, tex, c, b, w) for b, w in ((0, .4), (3, 1.6))]
    if schau:
        S = Image.new('RGB', (200 * 11, 300 * math.ceil(len(schau) / 11)))
        for i, b in enumerate(schau):
            S.paste(b, (i % 11 * 200, i // 11 * 300))
        S.save(f'{ziel}/leute.png')
