"""Autos für Straße und Verkehr der 3D-Fahrt: autos.py <arbeitsordner> <ausgabeordner> [Modell …]

Nimmt die fertigen Modelle aus scripts/autos/studio.py (ohne Herstellerzeichen), wirft weg, was man von außen nicht sieht,
und dünnt sie aus. Jeder Punkt bekommt seinen Stoff und wie frei er steht (für den Schatten in Fugen und Radkästen).
"""
import os
import subprocess
import sys

import bpy
import numpy as np
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree

HIER = os.path.dirname(os.path.abspath(__file__))
MODELLE = {'limousine': 9000, 'kombi': 7000, 'kompakt': 7000, 'kleinsuv': 7000, 'elektro': 7000}
STOFFE = ['lack', 'schwarzglas', 'chrom', 'felge', 'gummi', 'kunst', 'rueck', 'reflektor', 'tafel', 'haube', 'schrift']
GLEICH = {'glas': 'schwarzglas', 'dunkelglas': 'schwarzglas', 'linse': 'reflektor', 'led': 'reflektor', 'schwarz': 'kunst', 'innen': 'kunst', 'bremse': 'felge', 'orange': 'rueck', 'steg': 'kunst', 'bemalt': 'lack'}


def duenne(p, stoff, schild, sieht, ziel_zahl):
    """Nimmt je Stoff so viele Dreiecke heraus, dass insgesamt etwa `ziel_zahl` bleiben. Scharfe Kanten bleiben scharf."""
    grob = ziel_zahl < 3000
    P, N, S, F = [], [], [], []
    for gruppe in (False, True):
        for st in range(len(STOFFE)):
            q = p[sieht & (schild == gruppe) & (stoff == st)]
            if not len(q) or (grob and STOFFE[st] in ('schrift', 'chrom')):
                continue
            if gruppe:
                anteil = .3 if STOFFE[st] == 'haube' else .6
            else:
                anteil = ziel_zahl / (sieht & ~schild).sum() * (1.3 if STOFFE[st] == 'lack' else .8 if STOFFE[st] in ('gummi', 'kunst') else 1)
            ecken, idx = np.unique(np.round(q.reshape(-1, 3) * (200 if grob else 5e3)).astype(int), axis=0, return_inverse=True)
            idx = idx.reshape(-1, 3)
            idx = idx[(idx[:, 0] != idx[:, 1]) & (idx[:, 1] != idx[:, 2]) & (idx[:, 0] != idx[:, 2])]
            if not len(idx):
                continue
            me = bpy.data.meshes.new('a')
            me.from_pydata((ecken / (200 if grob else 5e3)).tolist(), [], idx.tolist())
            me.validate()
            o = bpy.data.objects.new('a', me)
            bpy.context.scene.collection.objects.link(o)
            m = o.modifiers.new('d', 'DECIMATE')
            # Kleine Teile behalten genug Dreiecke, damit man sie noch erkennt.
            m.ratio = min(1, max(anteil, 24 / len(idx))) if len(idx) > 60 else 1
            k = o.modifiers.new('k', 'EDGE_SPLIT')
            k.split_angle = 1.0 if grob else .7
            fertig = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
            for f in fertig.polygons:
                f.use_smooth = True
            fertig.calc_loop_triangles()
            v = np.empty(len(fertig.vertices) * 3)
            fertig.vertices.foreach_get('co', v)
            nn = np.empty(len(fertig.vertices) * 3)
            fertig.vertices.foreach_get('normal', nn)
            i = np.empty(len(fertig.loop_triangles) * 3, int)
            fertig.loop_triangles.foreach_get('vertices', i)
            F.append(np.c_[i.reshape(-1, 3) + sum(map(len, P)), np.full(len(i) // 3, gruppe)])
            P.append(v.reshape(-1, 3)), N.append(nn.reshape(-1, 3)), S.append(np.full(len(v) // 3, st))
            bpy.data.objects.remove(o)
    return map(np.concatenate, (P, N, S, F))


def freiraum(P, N, baum, zufall):
    strahlen = zufall.normal(size=(20, 3))
    strahlen /= np.linalg.norm(strahlen, axis=1, keepdims=True)
    frei = np.zeros(len(P))
    for j, (a, nrm) in enumerate(zip(P, N)):
        g = 0
        for s in strahlen:
            r = nrm + s
            r /= max(1e-6, np.linalg.norm(r))
            boden = r[2] < 0 and a[2] / -r[2] < .9
            g += 0 if boden or baum.ray_cast(V(a + nrm * .006), V(r), .9)[2] is not None else 1
        frei[j] = g / len(strahlen)
    return frei


def eines(arbeit, ziel, name):
    roh = f'{ziel}/{name}_roh.npz'
    if not os.path.exists(roh):
        lauf = subprocess.run([sys.executable, f'{HIER}/../autos/studio.py', name, '100', '1', '/dev/null'], env={**os.environ, 'FORM': roh, 'MODELLE': arbeit}, capture_output=True, text=True)
        if not os.path.exists(roh):
            sys.exit(lauf.stdout[-800:] + lauf.stderr[-1500:])
    d = np.load(roh)
    p, schild = d['p'], d['schild']
    stoff = np.array([STOFFE.index(y if (y := GLEICH.get(x, x)) in STOFFE else 'kunst') for x in d['rolle']])
    zufall = np.random.default_rng(1)
    baum = BVHTree.FromPolygons(p.reshape(-1, 3).tolist(), np.arange(len(p) * 3).reshape(-1, 3).tolist())
    sieht = np.zeros(len(p), bool)
    lo, hi = p.reshape(-1, 3).min(0), p.reshape(-1, 3).max(0)
    n = 260000
    w, z = zufall.uniform(0, 2 * np.pi, n), zufall.uniform(-.12, .9, n)
    von = np.c_[np.cos(w) * np.sqrt(1 - z * z), np.sin(w) * np.sqrt(1 - z * z), z] * 9 + [0, 0, .6]
    nach = zufall.uniform(lo, hi, (n, 3))
    for a, b in zip(von, nach):
        t = baum.ray_cast(V(a), V(b - a).normalized(), 30)[2]
        if t is not None:
            sieht[t] = True
    # Kleine Flächen trifft kein Strahl: Nachbarn sichtbarer Flächen bleiben auch
    ort = np.unique(np.round(p.reshape(-1, 3) * 2e3).astype(int), axis=0, return_inverse=True)[1].reshape(-1, 3)
    punkte = np.zeros(ort.max() + 1, bool)
    punkte[ort[sieht].ravel()] = True
    sieht |= punkte[ort].all(1)
    print(name, 'sichtbar', sieht.sum(), 'von', len(p))
    raus = {}
    for vorsatz, ziel_zahl in (('', MODELLE[name]), ('grob_', 1500)):
        P, N, S, F = duenne(p, stoff, schild, sieht, ziel_zahl)
        print(name, vorsatz, len(P), 'Punkte', len(F), 'Dreiecke', {STOFFE[k]: int((S == k).sum()) for k in np.unique(S)})
        raus |= {vorsatz + 'punkte': P, vorsatz + 'richtung': N, vorsatz + 'stoff': S, vorsatz + 'frei': freiraum(P, N, baum, zufall), vorsatz + 'dreiecke': F[:, :3], vorsatz + 'schild': F[:, 3]}
    np.savez(f'{ziel}/auto_{name}.npz', **raus)


if __name__ == '__main__':
    for x in sys.argv[3:] or MODELLE:
        eines(*sys.argv[1:3], x)
