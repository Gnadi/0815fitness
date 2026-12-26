"""Baut aus den Automodellen leichte 3D-Formen für die Startseite: drehen.py <arbeitsordner> <ziel> [Modell …]

studio.py liefert die fertige Form ohne Herstellerzeichen. Hier fällt weg, was man von außen nicht sieht, der Rest wird ausgedünnt.
Jeder Punkt bekommt Richtung, Stoff, wie frei er steht (für Schatten in Fugen) und zu welchem Rad er gehört.
Datei: gepackte Kopfzeile als JSON, danach die Zahlen spaltenweise als Abstand zum Vorgänger. Gelesen wird sie in src/start/form.ts.
"""
import gzip
import json
import os
import subprocess
import sys

import bpy  # zuerst, erst damit gibt es bmesh und mathutils
import bmesh
import numpy as np
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree

HIER = os.path.dirname(os.path.abspath(__file__))
ANGABEN = json.load(open(f'{HIER}/modelle.json'))
DREIECKE = 44000
# Markenzeichen am Heck, auf den Bildern sieht man sie nicht: Bereich quer und in der Höhe, größte Breite eines Teils
ZEICHEN = {'limousine': (.08, .90, 1.03, .12), 'oberklasse': (.42, .755, .92, .2), 'kleinkombi': (.12, .90, 1.0, .1), 'suv': (.65, .74, 1.17, .08)}
# Mitte des hinteren Kennzeichens: quer und hoch
HINTEN = {'limousine': (0, .793), 'elektro': (0, .74), 'oberklasse': (0, .465), 'kombi': (0, .75), 'kleinkombi': (0, .784), 'van': (-.24, .89), 'kleinvan': (0, .845),
          'suv': (0, 1.012), 'kleinsuv': (0, .865), 'kompakt': (0, .77), 'elektrokompakt': (0, .80)}
# Reihenfolge wie in src/start/auto3d.ts
STOFFE = ['lack', 'glas', 'chrom', 'felge', 'gummi', 'kunst', 'rueck', 'reflektor', 'tafel', 'haube', 'schrift', 'schwarz', 'orange']
GLEICH = {'dunkelglas': 'glas', 'schwarzglas': 'glas', 'linse': 'reflektor', 'led': 'reflektor', 'innen': 'kunst', 'innenhell': 'kunst', 'bremse': 'felge', 'steg': 'schwarz', 'bemalt': 'lack'}


def raeder(p, stoff):
    """Mitte, Halbmesser und halbe Breite der vier Räder. Die Felge sagt, wo die Achse sitzt, denn Gummi gibt es auch an Radkästen."""
    raus = []
    for vorn in (1, -1):
        for seite in (1, -1):
            def ecke(name):
                q = p[stoff == STOFFE.index(name)].reshape(-1, 3)
                return q[(q[:, 0] * vorn > .6) & (q[:, 1] * seite > .3) & (q[:, 2] < .75)]
            f, g = ecke('felge'), ecke('gummi')
            lo, hi = np.percentile(f, .2, 0), np.percentile(f, 99.8, 0)
            for _ in range(4):  # Teile in Felgenfarbe neben dem Rad fallen dabei heraus
                x, z = (lo[0] + hi[0]) / 2, (lo[2] + hi[2]) / 2
                q = f[np.hypot(f[:, 0] - x, f[:, 2] - z) < z]
                lo, hi = np.percentile(q, .2, 0), np.percentile(q, 99.8, 0)
            if abs((hi - lo)[0] - (hi - lo)[2]) > .04:  # Kein Kreis, da steckt noch etwas anderes in diesem Stoff
                lo, hi = np.percentile(g, .2, 0), np.percentile(g, 99.8, 0)
            x, z = (lo[0] + hi[0]) / 2, (lo[2] + hi[2]) / 2
            g = g[np.hypot(g[:, 0] - x, g[:, 2] - z) < z * 1.03]
            lo, hi = np.percentile(g, .5, 0), np.percentile(g, 99.5, 0)
            raus.append([x, (lo[1] + hi[1]) / 2, z, z, (hi[1] - lo[1]) / 2])
    return np.array(raus)


def rand_von(me):
    b = bmesh.new()
    b.from_mesh(me)
    raus = np.array([e.is_boundary for e in b.edges])
    b.free()
    return raus


def duenne(p, n, stoff, rad):
    """Je Stoff und Rad ausdünnen. Die Richtungen kommen aus dem feinen Modell, damit der Lack glatt spiegelt."""
    P, N, S, R, F, zahl = [], [], [], [], [], 0
    # Große Teile geben mehr ab als kleine, sonst werden Reifen und Stoßstangen eckig
    mal = np.array([{'lack': 2.8, 'gummi': 1.1, 'kunst': .8, 'chrom': .6, 'felge': .7, 'schwarz': .6}.get(x, 1) for x in STOFFE])
    menge = np.array([[((stoff == st) & (rad == r)).sum() for st in range(len(STOFFE))] for r in range(5)])
    soll = menge ** .7 * mal
    soll *= DREIECKE / soll.sum()
    for r in range(5):
        for st in range(len(STOFFE)):
            wahl = (stoff == st) & (rad == r)
            if STOFFE[st] == 'schrift':  # Von den Buchstaben sieht man nur die Flächen nach vorn und hinten
                wahl &= np.abs(n[:, :, 0].mean(1)) > .7
            q = p[wahl]
            if not len(q):
                continue
            anteil = soll[r, st] / len(q)
            ecken, idx = np.unique(np.round(q.reshape(-1, 3) * 5e3).astype(int), axis=0, return_inverse=True)
            idx = idx.reshape(-1, 3)
            idx = idx[(idx[:, 0] != idx[:, 1]) & (idx[:, 1] != idx[:, 2]) & (idx[:, 0] != idx[:, 2])]
            if not len(idx):
                continue
            me = bpy.data.meshes.new('a')
            me.from_pydata((ecken / 5e3).tolist(), [], idx.tolist())
            me.validate()
            o = bpy.data.objects.new('a', me)
            bpy.context.scene.collection.objects.link(o)
            m = o.modifiers.new('d', 'DECIMATE')
            if STOFFE[st] == 'schrift':
                m.decimate_type, m.angle_limit = 'DISSOLVE', .03
            elif len(idx) > 80:
                m.ratio = min(1, max(anteil, 40 / len(idx)))
                # Ränder bleiben möglichst stehen, damit zwischen den Teilen keine Spalten aufgehen
                rand = rand_von(me)
                g = o.vertex_groups.new(name='innen')
                ke = np.empty(len(me.edges) * 2, int)
                me.edges.foreach_get('vertices', ke)
                aussen = np.zeros(len(me.vertices), bool)
                aussen[ke.reshape(-1, 2)[rand].ravel()] = True
                g.add(np.flatnonzero(~aussen).tolist(), 1, 'REPLACE')
                if aussen.mean() < .3:
                    m.vertex_group, m.vertex_group_factor = 'innen', .0001
            k = o.modifiers.new('k', 'EDGE_SPLIT')
            k.split_angle = .55
            fertig = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
            for f in fertig.polygons:
                f.use_smooth = True
            fertig.calc_loop_triangles()
            v, nn, i = np.empty(len(fertig.vertices) * 3), np.empty(len(fertig.vertices) * 3), np.empty(len(fertig.loop_triangles) * 3, int)
            fertig.vertices.foreach_get('co', v), fertig.vertices.foreach_get('normal', nn), fertig.loop_triangles.foreach_get('vertices', i)
            v, nn = v.reshape(-1, 3), nn.reshape(-1, 3)
            # Große Flächen bestimmen die Richtung, sonst ziehen umgebördelte Blechkanten Wellen in die Türen
            i = i.reshape(-1, 3)
            schwer, nn = np.cross(v[i[:, 1]] - v[i[:, 0]], v[i[:, 2]] - v[i[:, 0]]), np.zeros_like(nn)
            for e in range(3):
                np.add.at(nn, i[:, e], schwer * np.linalg.norm(schwer, axis=1, keepdims=True) ** .5)
            nn /= np.maximum(1e-20, np.linalg.norm(nn, axis=1, keepdims=True))
            fein, fn = q, n[wahl]
            baum = BVHTree.FromPolygons(fein.reshape(-1, 3).tolist(), np.arange(len(fein) * 3).reshape(-1, 3).tolist())
            for j, a in enumerate(v):
                ort, _, t, _ = baum.find_nearest(V(a + nn[j] * .0005))
                if t is None:
                    continue
                e = fein[t]
                g = np.linalg.lstsq(np.vstack([e.T, np.ones(3)]), np.append(ort, 1), rcond=None)[0].clip(0, 1)
                w = g @ fn[t]
                l = np.linalg.norm(w)
                if l > 1e-6 and w @ nn[j] / l > .985:
                    nn[j] = w / l
            F.append(i.reshape(-1, 3) + zahl)
            P.append(v), N.append(nn), S.append(np.full(len(v), st)), R.append(np.full(len(v), r))
            zahl += len(v)
            bpy.data.objects.remove(o)
    P, N, S, R, F = map(np.concatenate, (P, N, S, R, F))
    # Punkte ohne brauchbare Richtung bekommen die ihres Dreiecks
    eben = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    F, eben = F[(l := np.linalg.norm(eben, axis=1)) > 1e-9], eben[l > 1e-9] / l[l > 1e-9, None]
    leer = np.linalg.norm(N, axis=1) < .5
    N[leer] = [0, 0, 1]
    for s in range(3):
        w = leer[F[:, s]]
        N[F[w, s]] = eben[w]
    da = np.zeros(len(P), bool)
    da[F] = True
    neu = np.cumsum(da) - 1
    return P[da], N[da], S[da], R[da], neu[F]


def zusammen(F, n):
    """Zu jedem Punkt eine Nummer, gleich für alles, was über Dreiecke zusammenhängt."""
    teil = np.arange(n)
    while True:
        k, neu = teil[F].min(1), teil.copy()
        for s in range(3):
            np.minimum.at(neu, F[:, s], k)
        neu = neu[neu]
        if (neu == teil).all():
            return teil
        teil = neu


def zeichen(p, quer, von, bis, breit):
    """Kleine lose Teile am Heck, die ganz in einem Bereich liegen."""
    nah = np.flatnonzero(p[:, :, 0].mean(1) < p[:, :, 0].min() * .8)
    ort = np.unique(np.round(p[nah].reshape(-1, 3) * 2e3).astype(int), axis=0, return_inverse=True)[1].reshape(-1, 3)
    teil = zusammen(ort, ort.max() + 1)
    weg = np.zeros(len(p), bool)
    for t in np.unique(teil):
        w = teil[ort[:, 0]] == t
        q = p[nah[w]].reshape(-1, 3)
        lo, hi = q.min(0), q.max(0)
        if max(-lo[1], hi[1]) < quer and lo[2] > von and hi[2] < bis and hi[1] - lo[1] < breit * 1.6:
            weg[nah[w]] = True
    return weg


def hinten(p, y0, z0, b=.52, h=.12, vor=.004):
    """Vier Ecken einer Tafel, die dort am Heck anliegt."""
    q = p[p[:, :, 0].min(1) < p[:, :, 0].min() * .8]
    baum = BVHTree.FromPolygons(q.reshape(-1, 3).tolist(), np.arange(len(q) * 3).reshape(-1, 3).tolist())
    Y, Z = (a.ravel() for a in np.meshgrid(np.linspace(-b / 2, b / 2, 15) + y0, np.linspace(-h / 2, h / 2, 9) + z0))
    x = np.array([t[0][0] if (t := baum.ray_cast(V((-6, y, z)), V((1, 0, 0)), 6))[0] else np.nan for y, z in zip(Y, Z)])
    ok = ~np.isnan(x) & (x < np.nanmedian(x) + .1)
    k = np.linalg.lstsq(np.c_[Z[ok] - z0, np.ones(ok.sum())], x[ok], rcond=None)[0]
    k[0] = np.clip(k[0], -.35, .35)
    k[1] = (x[ok] - k[0] * (Z[ok] - z0)).min() if vor else np.median(x[ok])
    return np.array([[k[1] - vor + k[0] * s * h / 2, y0 + r * b / 2, z0 + s * h / 2] for r, s in ((1, -1), (-1, -1), (-1, 1), (1, 1))])


def freiraum(P, N, F, baum, zufall):
    """Wie viel Himmel ein Punkt sieht. Zeigen die Richtungen eines Blechs ins Auto hinein, werden sie umgedreht."""
    strahlen = zufall.normal(size=(28, 3))
    strahlen /= np.linalg.norm(strahlen, axis=1, keepdims=True)
    frei, N = np.zeros(len(P)), N.copy()

    def zaehle(j, seite):
        a, nrm, g = P[j], N[j] * seite, 0.0
        for s in strahlen:
            r = nrm + s
            r /= max(1e-6, np.linalg.norm(r))
            if baum.ray_cast(V(a + nrm * .006), V(r), 1.2)[2] is None:
                # Nah am Boden kommt von unten kaum Licht
                g += 1 if r[2] >= 0 else min(1, a[2] / -r[2] / 1.2) * .8
        return g / len(strahlen)

    for j in range(len(P)):
        frei[j] = zaehle(j, 1)
    # Immer ein ganzes Blech umdrehen, sonst bekommt der Lack Beulen
    blech = zusammen(F, len(P))
    for b in np.unique(blech):
        w = np.flatnonzero(blech == b)
        if frei[w].mean() < .45:
            g = np.array([zaehle(j, -1) for j in w])
            if g.mean() > frei[w].mean() + .04:
                frei[w], N[w] = g, -N[w]
    return frei, N


def ordne(P):
    """Nachbarn im Raum stehen auch in der Datei nebeneinander, dann packt sie sich kleiner."""
    q = ((P - P.min(0)) / (P.max(0) - P.min(0)) * 1023).astype(np.int64)
    k = np.zeros(len(P), np.int64)
    for b in range(10):
        for a in range(3):
            k |= ((q[:, a] >> b) & 1) << (3 * b + a)
    return k


def schreibe(datei, kopf, felder):
    kopf['felder'], teile, ort = {}, [], 0
    for name, (a, art) in felder.items():
        a = np.asarray(a).reshape(len(a), -1).astype(np.int64)
        d = np.diff(a, axis=0, prepend=0)
        breit = 2 if art == 'u16' or art == 'i16' else 1
        if breit == 1:
            z = (np.where((e := ((d + 128) % 256) - 128) < 0, -2 * e - 1, 2 * e)).astype(np.uint32)
        else:
            z = (np.where((e := ((d + 32768) % 65536) - 32768) < 0, -2 * e - 1, 2 * e)).astype(np.uint32)
        for s in range(a.shape[1]):
            for b in range(breit):
                teile.append(((z[:, s] >> (8 * b)) & 255).astype(np.uint8).tobytes())
        kopf['felder'][name] = [art, len(a), a.shape[1], ort]
        ort += a.size * breit
    k = json.dumps(kopf, separators=(',', ':')).encode()
    roh = len(k).to_bytes(4, 'little') + k + b''.join(teile)
    with open(datei, 'wb') as f:
        f.write(gzip.compress(roh, 9, mtime=0))
    return os.path.getsize(datei)


def eines(arbeit, ziel, name):
    A = ANGABEN[name]
    roh = f'{arbeit}/{name}_form.npz'
    if not os.path.exists(roh):
        lauf = subprocess.run([sys.executable, f'{HIER}/studio.py', name, '100', '1', '/dev/null'], env={**os.environ, 'FORM': roh, 'MODELLE': arbeit}, capture_output=True, text=True)
        if not os.path.exists(roh):
            sys.exit(lauf.stdout[-800:] + lauf.stderr[-1500:])
    d = np.load(roh)
    ohne = d['rolle'] != 'linse'  # Klares Glas vor den Lampen bleibt weg, man sieht hinein
    p, n, rolle = d['p'][ohne], d['n'][ohne], d['rolle'][ohne]
    stoff = np.array([STOFFE.index(y if (y := GLEICH.get(x, x)) in STOFFE else 'kunst') for x in rolle])
    if 'farbe' in d and ANGABEN[name].get('textur'):
        # Hier stecken Leisten, Leuchten und Fugen in einer Textur. Was die Lackfarbe hat, ist Lack (wie in studio.py).
        f = d['farbe'][ohne]
        da = (f[:, 0] >= 0) & (f[:, 2] - f[:, 0] < .007)
        rot, hell = f[:, 0] > np.maximum(f[:, 1], f[:, 2]) * 2 + .02, f.mean(1)
        stoff[da] = np.select([rot, hell > .25, hell > .08], [STOFFE.index(x) for x in ('rueck', 'reflektor', 'chrom')], STOFFE.index('schwarz'))[da]
    stoff[(stoff == STOFFE.index('reflektor')) & (p[:, :, 0].mean(1) < -1.5) & (name == 'kleinsuv')] = STOFFE.index('rueck')
    if name == 'kleinkombi':  # Die Lampen sind in der Textur gemalt
        m = p.mean(1)
        lampe = (stoff != STOFFE.index('lack')) & (np.abs(m[:, 1]) > .42)
        stoff[lampe & (m[:, 0] > 1.7) & (m[:, 2] > .52) & (m[:, 2] < .78)] = STOFFE.index('reflektor')
        stoff[lampe & (m[:, 0] < -1.8) & (np.abs(m[:, 1]) > .55) & (m[:, 2] > .72) & (m[:, 2] < 1.02)] = STOFFE.index('rueck')
    if name in ZEICHEN:
        weg = zeichen(p, *ZEICHEN[name])
        print(name, 'Zeichen', weg.sum())
        p, n, stoff = p[~weg], n[~weg], stoff[~weg]
        d = {'schild': d['schild'][ohne][~weg]}
    else:
        d = {'schild': d['schild'][ohne]}
    tafel = hinten(p, *HINTEN[name])
    zusatz = [(tafel[[0, 1, 2]], 'tafel'), (tafel[[0, 2, 3]], 'tafel')]
    if name == 'elektro':  # Hier saß ein Zeichen in einem Loch
        kreis = [hinten(p, .05 * np.cos(w), .925 + .05 * np.sin(w), .004, .004, 0)[0] for w in np.linspace(0, 2 * np.pi, 25)]
        m = np.mean(kreis[:-1], 0)
        zusatz += [(np.array([m, b, a]), 'lack') for a, b in zip(kreis, kreis[1:])]
    for q, st in zusatz:
        r = np.cross(q[1] - q[0], q[2] - q[0])
        r *= np.sign(-r[0]) / np.linalg.norm(r)
        p, n, stoff = np.concatenate([p, q[None]]), np.concatenate([n, np.tile(r, (1, 3, 1))]), np.append(stoff, STOFFE.index(st))
    d['schild'] = np.append(d['schild'], np.zeros(len(zusatz), bool))
    zufall = np.random.default_rng(1)
    baum = BVHTree.FromPolygons(p.reshape(-1, 3).tolist(), np.arange(len(p) * 3).reshape(-1, 3).tolist())
    sieht = np.zeros(len(p), bool)
    lo, hi = p.reshape(-1, 3).min(0), p.reshape(-1, 3).max(0)
    m = 420000
    w, z = zufall.uniform(0, 2 * np.pi, m), zufall.uniform(-.03, .9, m)
    von = np.c_[np.cos(w) * np.sqrt(1 - z * z), np.sin(w) * np.sqrt(1 - z * z), z] * 9 + [0, 0, .6]
    nach = zufall.uniform(lo, hi, (m, 3))
    for a, b in zip(von, nach):  # Erst viele Blicke von außen, dann genauer nachsehen, was dabei übrig blieb
        t = baum.ray_cast(V(a), V(b - a).normalized(), 30)[2]
        if t is not None:
            sieht[t] = True
    mitte, eben = p.mean(1), np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
    eben /= np.maximum(1e-12, np.linalg.norm(eben, axis=1, keepdims=True))
    blicke = zufall.normal(size=(14, 3))
    blicke /= np.linalg.norm(blicke, axis=1, keepdims=True)
    for j in np.flatnonzero(~sieht):
        for b in blicke:
            for seite in (1, -1):
                r = eben[j] * seite * 1.05 + b
                r /= np.linalg.norm(r)
                if r[2] > -.05 and baum.ray_cast(V(mitte[j] + eben[j] * seite * .0008), V(r), 9)[2] is None:
                    sieht[j] = True
                    break
            if sieht[j]:
                break
    ort = np.unique(np.round(p.reshape(-1, 3) * 2e3).astype(int), axis=0, return_inverse=True)[1].reshape(-1, 3)
    for _ in range(2):
        punkte = np.zeros(ort.max() + 1, bool)
        punkte[ort[sieht].ravel()] = True
        sieht |= punkte[ort].sum(1) >= 2
    R = raeder(p, stoff)
    rad = np.zeros(len(p), int)
    weit = np.hypot(p[:, :, 0, None] - R[:, 0], p[:, :, 2, None] - R[:, 2]).max(1)
    for k in range(4):
        breit = np.abs(mitte[:, 1] - R[k, 1])
        reifen = np.isin(stoff, [STOFFE.index(s) for s in ('gummi', 'felge', 'chrom')])
        rad[((reifen & (weit[:, k] < R[k, 3] * 1.03)) | (weit[:, k] < R[k, 3] * .72)) & (breit < R[k, 4] * 1.35)] = k + 1
    P, N, S, W, F = duenne(p[sieht], n[sieht], stoff[sieht], rad[sieht])
    frei, N = freiraum(P, N, F, baum, zufall)
    o = np.argsort(ordne(P) + (W.astype(np.int64) << 40), kind='stable')
    neu = np.empty(len(P), int)
    neu[o] = np.arange(len(P))
    F = neu[F]
    F = np.take_along_axis(F, (F.argmin(1)[:, None] + np.arange(3)) % 3, 1)
    F = F[np.argsort(F[:, 0], kind='stable')]
    assert len(P) < 65536
    N = N[o] / np.maximum(1e-9, np.linalg.norm(N[o], axis=1, keepdims=True))
    kopf = {'raeder': np.round(R[:, :4], 4).tolist(), 'tafel': [A['tafel']['x'], A['tafel']['z']], 'led': A['led'], 'hinten': HINTEN[name], 'felge': [A.get('felgenton', 1), A.get('felge', 1)], 'schild': [A['schild']['x'], round(float(p[d['schild']].reshape(-1, 3)[:, 2].mean()), 3)],
            'kamera': [A.get('az', 42), A.get('mitte', .05), A.get('hoch', .80), A.get('breit', 5.55)], 'mass': np.round([*(hi - lo)], 3).tolist()}
    g = schreibe(f'{ziel}/{name}.bin', kopf, {'ort': (np.round(P[o] * 10000), 'i16'), 'richtung': (np.round(N * 1000), 'i16'), 'stoff': (S[o], 'u8'), 'rad': (W[o], 'u8'), 'frei': (np.round(frei[o].clip(0, 1) * 255), 'u8'), 'dreiecke': (F, 'u16')})
    print(name, len(p), 'sichtbar', sieht.sum(), 'Dreiecke', len(F), 'Punkte', len(P), g // 1024, 'KB', np.round(R, 2).tolist(), {STOFFE[k]: int((S == k).sum()) for k in np.unique(S)}, flush=True)


if __name__ == '__main__':
    os.makedirs(sys.argv[2], exist_ok=True)
    for x in sys.argv[3:] or ANGABEN:
        eines(*sys.argv[1:3], x)
