"""Rendert die Geschäfte hinter den Schaufenstern: laeden.py <ausgabeordner> [name …]. Mit PROBE=1 klein und körnig.

Je Laden zwei Bilder: raum_<name>.png ist der Raum, genau durch die vordere Öffnung gesehen, auslage_<name>.png die Ware gleich
hinter dem Glas mit durchsichtigem Hintergrund. Der Shader legt den Raum wieder auf Boden, Wände und Decke, deshalb stimmt die Perspektive beim Vorbeifahren.
Alles ist hier selbst gebaut. Maße in Metern: x nach rechts, y in den Raum hinein, z nach oben.
"""
import math
import os
import random
import sys

import bpy
import numpy as np

import auto
from auto import V

B, H, T = 5.0, 3.2, 4.0
AUGE = 3.5
AUSLAGE_HOCH = 2.0
BREIT, PROBEN = (384, 12) if os.environ.get('PROBE') else (640, 40)
MATT, GLANZ, METALL, LICHT, GLAS = range(5)


class Form:
    def __init__(self, r):
        self.p, self.f, self.c, self.m, self.n, self.r = [], [], [], [], 0, r

    def teil(self, punkte, flaechen, farbe, stoff=MATT):
        self.p += [tuple(q) for q in punkte]
        self.f += [tuple(i + self.n for i in f) for f in flaechen]
        self.c += [farbe] * len(flaechen)
        self.m += [stoff] * len(flaechen)
        self.n += len(punkte)

    def kasten(self, x, y, z, b, t, h, farbe, stoff=MATT, dreh=0.0, kipp=0.0):
        """Unterkante mittig bei x, y, z. `kipp` neigt seitlich, wie ein schräg stehendes Buch."""
        q = []
        for dz in (0, h):
            for dx, dy in ((-b / 2, -t / 2), (b / 2, -t / 2), (b / 2, t / 2), (-b / 2, t / 2)):
                u, w = dx * math.cos(kipp) + dz * math.sin(kipp), dz * math.cos(kipp) - dx * math.sin(kipp)
                q.append((x + u * math.cos(dreh) - dy * math.sin(dreh), y + u * math.sin(dreh) + dy * math.cos(dreh), z + w))
        self.teil(q, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], farbe, stoff)

    def rund(self, x, y, z, umriss, farbe, stoff=MATT, n=18, breit=1.0, tief=1.0, dreh=0.0):
        """Drehkörper aus (Radius, Höhe)."""
        q = []
        for r, h in umriss:
            for i in range(n):
                a = i / n * math.tau
                u, w = r * math.cos(a) * breit, r * math.sin(a) * tief
                q.append((x + u * math.cos(dreh) - w * math.sin(dreh), y + u * math.sin(dreh) + w * math.cos(dreh), z + h))
        f = [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for k in range(len(umriss) - 1) for i in range(n)]
        self.teil(q, f + [tuple(range(n))[::-1], tuple(range((len(umriss) - 1) * n, len(umriss) * n))], farbe, stoff)

    def rohr(self, a, b, r, farbe, stoff=METALL, n=8):
        a, b = V(a), V(b)
        w = (b - a).normalized()
        s = w.cross(V((0, 0, 1)) if abs(w.z) < .9 else V((1, 0, 0))).normalized()
        t = w.cross(s)
        q = [p + (s * math.cos(i / n * math.tau) + t * math.sin(i / n * math.tau)) * r for p in (a, b) for i in range(n)]
        self.teil(q, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], farbe, stoff)

    def reifen(self, x, y, z, r, d, farbe, stoff=MATT, n=40, m=8, neig=0.0):
        """Ring, dessen Achse nach hinten zeigt."""
        q = [(x + (r + d * math.cos(v)) * math.cos(u), y + d * math.sin(v), z + (r + d * math.cos(v)) * math.sin(u)) for u in np.linspace(0, math.tau, n, False) for v in np.linspace(0, math.tau, m, False)]
        self.teil(q, [(i * m + j, ((i + 1) % n) * m + j, ((i + 1) % n) * m + (j + 1) % m, i * m + (j + 1) % m) for i in range(n) for j in range(m)], farbe, stoff)

    def kugel(self, x, y, z, a, b, c, farbe, stoff=MATT, dreh=0.0):
        """Ellipsoid, das auf z aufliegt."""
        self.rund(x, y, z + c, [(max(.02, math.cos(w)), math.sin(w) * c) for w in np.linspace(-1.5, 1.5, 9)], farbe, stoff, 16, a, b, dreh)

    def blatt(self, x, y, z, richtung, steig, lang, breit, farbe):
        d, s = V((math.cos(richtung), math.sin(richtung), steig)).normalized(), V((-math.sin(richtung), math.cos(richtung), 0))
        o = V((x, y, z))
        self.teil([o, o + d * lang * .5 + s * breit / 2, o + d * lang + V((0, 0, -lang * .15)), o + d * lang * .5 - s * breit / 2], [(0, 1, 2, 3)], farbe, MATT)

    def objekt(self, sc, stoffe, weich=False):
        me = bpy.data.meshes.new('waren')
        me.from_pydata(self.p, [], self.f)
        for m in stoffe:
            me.materials.append(m)
        me.polygons.foreach_set('material_index', self.m)
        a = me.color_attributes.new('farbe', 'FLOAT_COLOR', 'CORNER')
        a.data.foreach_set('color', np.repeat(np.c_[np.array(self.c, np.float32), np.ones(len(self.c))], [len(f) for f in self.f], 0).ravel())
        me.update()
        o = bpy.data.objects.new('waren', me)
        sc.collection.objects.link(o)
        return o


def stoffe():
    raus = []
    for name, rau, metall in (('matt', .8, 0), ('glanz', .25, 0), ('metall', .25, 1), ('licht', .5, 0), ('glas', .05, 0)):
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        n, l = m.node_tree.nodes, m.node_tree.links
        e = n['Principled BSDF'].inputs
        f = n.new('ShaderNodeVertexColor')
        f.layer_name = 'farbe'
        l.new(f.outputs[0], e['Base Color'])
        e['Roughness'].default_value, e['Metallic'].default_value = rau, metall
        if name == 'licht':
            l.new(f.outputs[0], e['Emission Color'])
            e['Emission Strength'].default_value = 5
        if name == 'glas':
            e['Alpha'].default_value = .14
        raus.append(m)
    return raus


HOLZ, HELLHOLZ, DUNKEL, WEISS, MESSING = (.30, .17, .085), (.52, .36, .21), (.05, .045, .045), (.80, .79, .76), (.75, .52, .24)
BUCH = [(.42, .07, .05), (.06, .13, .24), (.62, .52, .36), (.07, .20, .14), (.72, .68, .60), (.12, .11, .12), (.58, .27, .08), (.26, .10, .16), (.20, .32, .38), (.66, .44, .14)]
STOFF = [(.08, .10, .17), (.52, .46, .38), (.24, .10, .09), (.15, .19, .15), (.62, .58, .52), (.06, .06, .07), (.33, .24, .17), (.30, .36, .42)]
BLUETE = [(.75, .16, .22), (.85, .62, .60), (.86, .80, .70), (.70, .36, .12), (.42, .22, .50), (.80, .55, .16)]
GRUEN = [(.06, .16, .05), (.10, .22, .07), (.16, .26, .10), (.05, .13, .07)]
FLASCHE = [(.03, .09, .04), (.10, .04, .02), (.05, .07, .06), (.32, .22, .08), (.20, .03, .03)]


def raum(f, wand, boden, decke=(.72, .70, .66), rueck=None):
    rueck = rueck or wand
    f.teil([(-B / 2, 0, 0), (B / 2, 0, 0), (B / 2, T, 0), (-B / 2, T, 0)], [(0, 1, 2, 3)], boden, GLANZ)
    f.teil([(-B / 2, 0, H), (B / 2, 0, H), (B / 2, T, H), (-B / 2, T, H)], [(3, 2, 1, 0)], decke)
    f.teil([(-B / 2, T, 0), (B / 2, T, 0), (B / 2, T, H), (-B / 2, T, H)], [(0, 1, 2, 3)], rueck)
    for s in (-1, 1):
        f.teil([(s * B / 2, 0, 0), (s * B / 2, T, 0), (s * B / 2, T, H), (s * B / 2, 0, H)], [(0, 1, 2, 3)], wand)
    for y in np.arange(.33, T, .33):
        f.kasten(0, y, 0, B, .008, .002, tuple(c * .5 for c in boden))


def regal(f, ort, dreh, breit, faecher, tief, farbe, ware, z0=.1, hoch=.36):
    """Wandregal. ware(f, u0, u1, z, nach) stellt ein Fach voll, nach(u, v) rechnet in den Raum um."""
    c, s = math.cos(dreh), math.sin(dreh)

    def nach(u, v):
        return ort[0] + u * c - v * s, ort[1] + u * s + v * c
    for i in range(faecher + 1):
        f.kasten(*nach(0, tief / 2), z0 + i * hoch, breit, tief, .028, farbe, MATT, dreh)
    for u in np.linspace(-breit / 2, breit / 2, max(2, round(breit / 1.1) + 1)):
        f.kasten(*nach(u, tief / 2), z0, .03, tief, faecher * hoch, farbe, MATT, dreh)
    f.kasten(*nach(0, tief), z0, breit, .015, faecher * hoch, tuple(x * .6 for x in farbe), MATT, dreh)
    for i in range(faecher):
        ware(f, -breit / 2 + .04, breit / 2 - .04, z0 + i * hoch + .028, nach, dreh, hoch - .05)


def buecher(f, u0, u1, z, nach, dreh, hoch):
    r, u = f.r, u0
    while u < u1 - .05:
        if r.random() < .05:
            u += r.uniform(.06, .2)
            continue
        b, h = r.uniform(.018, .05), hoch * r.uniform(.62, .95)
        f.kasten(*nach(u + b / 2, .13), z, b * .93, .17, h, r.choice(BUCH), GLANZ if r.random() < .3 else MATT, dreh, .16 if r.random() < .05 else 0)
        u += b


def schachteln(f, u0, u1, z, nach, dreh, hoch):
    r, u = f.r, u0
    while u < u1 - .1:
        b, h, farbe = r.uniform(.05, .11), hoch * r.uniform(.4, .8), r.choice([(.80, .82, .82), (.70, .80, .84), (.82, .80, .74), (.25, .48, .50), (.80, .62, .50), (.44, .60, .42), (.76, .78, .80)])
        for _ in range(r.randrange(2, 5)):
            if u + b < u1:
                f.kasten(*nach(u + b / 2, .1), z, b * .95, .1, h, farbe, GLANZ, dreh)
                f.kasten(*nach(u + b / 2, .048), z + h * .3, b * .95, .003, h * .22, tuple(c * .35 for c in farbe), GLANZ, dreh)
            u += b
        u += r.uniform(.01, .06)


def flaschen(f, u0, u1, z, nach, dreh, hoch):
    r, u = f.r, u0
    while u < u1 - .09:
        if r.random() < .12:
            u += .1
            continue
        h, w = hoch * r.uniform(.78, .98), r.uniform(.034, .042)
        x, y = nach(u + .045, .13)
        f.rund(x, y, z, [(w, 0), (w, h * .58), (w * .45, h * .74), (w * .36, h), (w * .3, h)], r.choice(FLASCHE), GLANZ, 12)
        f.rund(x, y, z + h * .16, [(w * 1.03, 0), (w * 1.03, h * .26)], r.choice([(.75, .70, .58), (.70, .66, .60), (.42, .08, .06)]), MATT, 12)
        u += .092


def brote(f, u0, u1, z, nach, dreh, hoch):
    r, u = f.r, u0
    while u < u1 - .2:
        art, farbe = r.random(), r.choice([(.42, .21, .075), (.50, .28, .11), (.33, .15, .05), (.58, .36, .16)])
        if art < .4:
            f.kugel(*nach(u + .14, .16), z, .13, .12, .07, farbe, MATT, dreh)
            for k in (-.05, 0, .05):
                f.kasten(*nach(u + .14 + k, .16), z + .132, .012, .12, .008, (.70, .52, .32), MATT, dreh + .5)
            u += .29
        elif art < .7:
            for k in range(5):
                f.rohr((*nach(u + .03 + k * .055, .2), z), (*nach(u + .06 + k * .055, .08), z + hoch * 1.05), .026, farbe, MATT, 10)
            u += .34
        else:
            f.kasten(*nach(u + .15, .16), z, .28, .22, .07, (.38, .25, .13), MATT, dreh)
            for k in range(11):
                f.kugel(*nach(u + .04 + (k % 4) * .072, .1 + (k // 4) * .06), z + .06 + r.uniform(0, .02), .04, .034, .028, farbe, GLANZ, r.random() * 3)
            u += .32


def stapel(f, u0, u1, z, nach, dreh, hoch):
    """Gefaltete Pullover, dazwischen Taschen."""
    for u in np.arange(u0 + .16, u1 - .12, .33):
        if f.r.random() < .25:
            f.kasten(*nach(u, .15), z, .24, .12, .19, f.r.choice([(.34, .17, .07), (.07, .06, .06), (.48, .33, .20)]), GLANZ, dreh)
            continue
        farbe = f.r.choice(STOFF)
        for k in range(f.r.randrange(3, 7)):
            f.kasten(*nach(u + f.r.uniform(-.006, .006), .15), z + k * .042, .27, .24, .038, farbe if f.r.random() < .7 else f.r.choice(STOFF), MATT, dreh)


def helme(f, u0, u1, z, nach, dreh, hoch):
    for u in np.arange(u0 + .16, u1 - .12, .34):
        farbe = f.r.choice([(.46, .08, .06), (.70, .69, .66), (.06, .07, .08), (.09, .24, .28), (.72, .50, .12)])
        if f.r.random() < .6:
            f.kugel(*nach(u, .16), z - .03, .11, .14, .09, farbe, GLANZ, dreh)
        else:
            f.kasten(*nach(u, .16), z, .22, .2, .2, farbe, MATT, dreh)
            f.kasten(*nach(u, .058), z + .06, .14, .004, .07, WEISS, MATT, dreh)


def pflanzen(f, u0, u1, z, nach, dreh, hoch):
    for u in np.arange(u0 + .16, u1 - .1, .34):
        topf(f, *nach(u, .16), z, .085, f.r.choice(('lang', 'strauss')))


def schuh(f, x, y, z, dreh, farbe, absatz=0.0):
    c, s = math.cos(dreh), math.sin(dreh)
    n, q, F = 12, [], []
    for i, (u, w, h) in enumerate(((-.13, .026, .085), (-.10, .034, .10), (-.04, .036, .10), (.02, .038, .075), (.08, .043, .055), (.125, .034, .042), (.145, .012, .028))):
        for k in range(n):
            a = k / n * math.tau
            v, hh = w * math.cos(a), max(0, .5 + .5 * math.sin(a)) * h + absatz * max(0, .4 - (u + .13) * 2)
            q.append((x + u * c - v * s, y + u * s + v * c, z + .012 + hh))
        if i:
            F += [((i - 1) * n + k, (i - 1) * n + (k + 1) % n, i * n + (k + 1) % n, i * n + k) for k in range(n)]
    f.teil(q, F + [tuple(range(n)), tuple(range(6 * n, 7 * n))], farbe, GLANZ)
    f.kasten(x, y, z, .27, .075, .014, tuple(k * .4 for k in farbe), MATT, dreh)


def schuhe(f, u0, u1, z, nach, dreh, hoch):
    for u in np.arange(u0 + .14, u1 - .1, .3):
        farbe = f.r.choice([(.22, .11, .05), (.05, .045, .045), (.45, .28, .13), (.55, .52, .48), (.24, .05, .05), (.10, .13, .20)])
        for d in (-.05, .05):
            schuh(f, *nach(u + d, .13), z, dreh - 1.57, farbe, f.r.choice((0, 0, .03)))


def kleider(f, x0, x1, y, dreh=0.0, z=1.45):
    r = f.r
    f.rohr((x0, y, z), (x1, y, z), .012, (.6, .6, .6))
    for x in (x0, x1):
        f.rohr((x, y, 0), (x, y, z), .014, (.6, .6, .6))
    x = x0 + .06
    while x < x1 - .05:
        farbe, lang, b, d = r.choice(STOFF), r.uniform(.72, 1.05), r.uniform(.03, .05), r.uniform(-.12, .12)
        q = [(x + dx * k + d * dy, y + dy, z + dz) for k in (-1, 1) for dx, dy, dz in ((b * .3, -.02, -.03), (b * .5, -.21, -.10), (b, -.22, -lang), (b, .22, -lang), (b * .5, .21, -.10), (b * .3, .02, -.03))]
        f.teil(q, [(0, 1, 2, 3, 4, 5), (11, 10, 9, 8, 7, 6)] + [(i, (i + 1) % 6, (i + 1) % 6 + 6, i + 6) for i in range(6)], farbe)
        x += r.uniform(.055, .10)


def puppe(f, x, y, oben, unten, dreh=0.0, z=.06):
    haut = (.66, .62, .57)
    f.rund(x, y, 0, [(.17, 0), (.17, z * .6)], (.55, .54, .52), GLANZ, 24)
    for s in (-1, 1):
        f.rund(x + s * .085, y, z, [(.05, 0), (.055, .30), (.062, .48), (.085, .84)], unten, MATT, 14)
        f.kugel(x + s * .085, y - .05, z - .02, .045, .11, .035, (.06, .05, .05), GLANZ)
        f.rohr((x + s * .20, y, z + 1.36), (x + s * .27, y - .02, z + 1.08), .046, oben, MATT, 12)
        f.rohr((x + s * .27, y - .02, z + 1.08), (x + s * .25, y - .10, z + .84), .038, oben, MATT, 12)
        f.kugel(x + s * .25, y - .11, z + .74, .03, .035, .06, haut)
    f.rund(x, y, z + .74, [(.17, 0), (.175, .10), (.145, .30), (.17, .48), (.20, .60), (.16, .68), (.055, .71)], oben, MATT, 20, 1.0, .62)
    f.rund(x, y, z + 1.42, [(.05, 0), (.045, .11)], haut, MATT, 14)
    f.kugel(x, y - .01, z + 1.49, .078, .095, .12, haut)


def topf(f, x, y, z, g, art):
    r = f.r
    f.rund(x, y, z, [(g * .55, 0), (g * .75, g * .9), (g * .80, g * 1.0), (g * .7, g * 1.0)], r.choice([(.44, .20, .11), (.62, .60, .56), (.12, .13, .14), (.32, .38, .36)]), MATT, 18)
    o = z + g * .95
    if art == 'strauss':
        farbe = r.choice(BLUETE)
        for _ in range(26):
            a, w, h = r.random() * 6.28, r.random() ** .5 * g * 1.5, g * r.uniform(1.6, 2.9)
            p = (x + math.cos(a) * w, y + math.sin(a) * w, o + h * (1 - (w / g) ** 2 * .12))
            f.rohr((x + math.cos(a) * w * .2, y + math.sin(a) * w * .2, o - g * .2), p, .004, r.choice(GRUEN), MATT, 4)
            k = g * r.uniform(.20, .34)
            for j in range(3):
                f.rund(p[0], p[1], p[2] - k * .2 * j, [(k * .25, 0), (k * (.55 + .2 * j), k * .5), (k * (.35 + .2 * j), k * .8)], tuple(c * (1 - .16 * j) for c in farbe), MATT, 9)
        for _ in range(26):
            f.blatt(x, y, o + g * r.uniform(0, 1.2), r.random() * 6.28, r.uniform(.3, 1.4), g * r.uniform(1, 1.9), g * .4, r.choice(GRUEN))
    elif art == 'strauch':
        for _ in range(150):
            a, h = r.random() * 6.28, r.random()
            w = g * 1.6 * math.sin(h * 2.6 + .4) * r.random() ** .4
            f.blatt(x + math.cos(a) * w, y + math.sin(a) * w, o + h * g * 4.2, a + r.uniform(-1, 1), r.uniform(-.3, 1), g * r.uniform(.5, .9), g * .34, r.choice(GRUEN))
        f.rohr((x, y, o), (x, y, o + g * 3), g * .08, HOLZ, MATT)
    else:
        for i in range(22):
            f.blatt(x, y, o, i * 2.4, r.uniform(.7, 3.2), g * r.uniform(2.4, 4.4), g * .34, r.choice(GRUEN))


def rad(f, x, y, farbe, z=0.0, spiegel=1):
    """Fahrrad von der Seite."""
    r = .33
    P = {k: (x + spiegel * a, y, z + b) for k, (a, b) in {'h': (-.52, r), 'v': (.52, r), 't': (-.08, .28), 's': (-.20, .80), 'l': (.36, .82), 'k': (.40, .70), 'o': (.33, .96)}.items()}
    for a, b, d in (('h', 't', .010), ('h', 's', .009), ('t', 's', .017), ('t', 'k', .021), ('s', 'l', .017), ('k', 'v', .014), ('l', 'k', .020), ('l', 'o', .013)):
        f.rohr(P[a], P[b], d, farbe, GLANZ, 10)
    for m in ('h', 'v'):
        f.reifen(P[m][0], y, z + r, r - .018, .019, (.02, .02, .02))
        f.reifen(P[m][0], y, z + r, r - .042, .009, (.7, .7, .7), METALL)
        for i in range(18):
            a = i / 18 * math.tau
            f.rohr((P[m][0], y + (.02 if i % 2 else -.02), z + r), (P[m][0] + math.cos(a) * (r - .045), y, z + r + math.sin(a) * (r - .045)), .0016, (.7, .7, .7), METALL, 4)
    f.kasten(x - spiegel * .22, y, z + .90, .27, .13, .05, (.10, .05, .03), GLANZ)
    f.rohr(P['s'], (x - spiegel * .215, y, z + .90), .012, (.7, .7, .7))
    f.rohr((P['o'][0], y - .26, z + 1.0), (P['o'][0], y + .26, z + 1.0), .012, (.7, .7, .7))
    for s in (-.24, .24):
        f.rohr((P['o'][0], y + s, z + 1.0), (P['o'][0] - spiegel * .13, y + s, z + .99), .017, (.12, .06, .03), MATT)
    f.reifen(P['t'][0], y - .03, z + .28, .075, .007, (.6, .6, .6), METALL, 24)
    f.rohr((P['t'][0], y - .05, z + .28), (P['t'][0] + spiegel * .10, y - .06, z + .15), .009, (.5, .5, .5))


def lampe(f, x, y, z, r=.16, farbe=(.05, .05, .05), art='schirm'):
    f.rohr((x, y, z + r), (x, y, H), .006, (.05, .05, .05), MATT, 6)
    if art == 'kugel':
        f.kugel(x, y, z - r * .6, r * .8, r * .8, r * .8, (1, .80, .56), LICHT)
    else:
        f.rund(x, y, z, [(r, 0), (r * .8, r * .4), (r * .25, r * .9), (r * .12, r)], farbe, GLANZ, 24)
        f.kugel(x, y, z - .02, r * .35, r * .35, r * .3, (1, .84, .62), LICHT)


def theke(f, x, y, b, t, h, farbe, platte, dreh=0.0):
    f.kasten(x, y, 0, b, t, h, farbe, MATT, dreh)
    f.kasten(x, y, h, b + .08, t + .08, .04, platte, GLANZ, dreh)
    for u in np.linspace(-b / 2 + .1, b / 2 - .1, max(3, round(b / .28))):
        f.kasten(x + u * math.cos(dreh) + (t / 2 + .006) * math.sin(dreh), y + u * math.sin(dreh) - (t / 2 + .006) * math.cos(dreh), .1, .02, .02, h - .16, tuple(c * .6 for c in farbe), MATT, dreh)


def tisch(f, x, y, stuehle=2):
    r = f.r
    f.rund(x, y, 0, [(.2, 0), (.2, .02), (.025, .05), (.025, .72)], DUNKEL, METALL, 18)
    f.rund(x, y, .72, [(.34, 0), (.34, .03)], HOLZ, GLANZ, 28)
    f.rund(x + .05, y, .75, [(.03, 0), (.03, .10)], (1, .62, .30), LICHT, 12)
    f.rund(x - .12, y + .08, .75, [(.03, 0), (.036, .07)], WEISS, GLANZ, 12)
    for i in range(stuehle):
        a = i * math.pi + r.uniform(-.25, .25)
        sx, sy = x + math.cos(a) * .52, y + math.sin(a) * .5
        f.rund(sx, sy, .44, [(.19, 0), (.2, .03)], HOLZ, GLANZ, 16)
        for k in range(4):
            w = a + .78 + k * 1.571
            f.rohr((sx + math.cos(w) * .16, sy + math.sin(w) * .16, .44), (sx + math.cos(w) * .2, sy + math.sin(w) * .2, 0), .012, HOLZ, MATT)
        for k in np.linspace(-.8, .8, 7):
            w = a + k
            f.rohr((sx + math.cos(w) * .18, sy + math.sin(w) * .18, .46), (sx + math.cos(w) * .22, sy + math.sin(w) * .22, .84), .009, HOLZ, MATT, 6)


def seiten(f, ware, holz, **k):
    for s in (-1, 1):
        regal(f, (s * (B / 2 - .33), 2.0), -s * math.pi / 2, 3.4, k.get('n', 6), .33, holz, ware, z0=k.get('z0', .1), hoch=k.get('hoch', .38))


def brot(f, a):
    raum(f, (.62, .52, .40), (.30, .20, .13), rueck=(.26, .30, .27))
    regal(f, (0, T - .36), 0, 4.2, 4, .34, HELLHOLZ, brote, .95, .42)
    theke(f, .2, 2.35, 3.6, .6, .95, (.42, .30, .19), (.62, .58, .52))
    f.kasten(-.2, 2.25, .99, 2.4, .45, .38, (.8, .9, .9), GLAS)
    brote(f, -1.35, 1.0, 1.0, lambda u, v: (u, 2.05 + v), 0, .2)
    f.kasten(1.55, 2.35, .99, .34, .3, .30, (.10, .10, .11), GLANZ)
    seiten(f, brote, HELLHOLZ, n=4, hoch=.42, z0=.7)
    for x in (-1.3, -.2, .9, 1.9):
        lampe(f, x, 2.2, 2.15, .17, (.10, .16, .15))
    for x in (-2.0, 2.05):
        topf(f, x, 1.2, 0, .17, 'strauch')
    a.kasten(0, .3, .12, B, .5, .05, HELLHOLZ)
    for i, x in enumerate(np.arange(-2.2, 2.3, .62)):
        if i % 3 == 0:
            a.rund(x, .3, .17, [(.11, 0), (.02, .02), (.02, .16), (.20, .18), (.20, .195)], WEISS, GLANZ, 28)
            a.rund(x, .3, .365, [(.15, 0), (.15, .09), (.14, .10)], a.r.choice([(.55, .30, .16), (.80, .72, .62), (.20, .09, .05)]), GLANZ, 28)
            for k in range(8):
                a.kugel(x + math.cos(k * .785) * .11, .3 + math.sin(k * .785) * .11, .462, .02, .02, .02, (.55, .06, .07), GLANZ)
        elif i % 3 == 1:
            a.rund(x, .3, .17, [(.17, 0), (.25, .13), (.26, .15), (.24, .14)], (.42, .27, .13), MATT, 22)
            for k in range(16):
                a.kugel(x + a.r.uniform(-.17, .17), .3 + a.r.uniform(-.15, .15), .26 + a.r.uniform(0, .09), .065, .045, .035, a.r.choice([(.46, .24, .08), (.55, .33, .13)]), GLANZ, a.r.random() * 3)
        else:
            for k in range(4):
                a.kugel(x + a.r.uniform(-.02, .02), .3, .17 + k * .11 if k < 2 else .17 + (k - 2) * .11, .19, .11, .06, (.40, .20, .07), MATT, a.r.uniform(-.2, .2))


def lokal(f, a):
    raum(f, (.34, .25, .17), (.17, .10, .06), (.30, .26, .22), rueck=(.10, .16, .14))
    regal(f, (.5, T - .30), 0, 3.4, 3, .24, HOLZ, flaschen, 1.25, .40)
    theke(f, .5, 2.95, 3.4, .5, 1.08, (.12, .19, .17), HOLZ)
    f.kasten(1.5, 2.95, 1.12, .62, .4, .36, (.6, .6, .6), METALL)
    for x in (-.7, .1, .9):
        f.rund(x, 2.3, 0, [(.18, 0), (.02, .03), (.02, .70), (.17, .72), (.17, .77)], (.30, .15, .08), GLANZ, 20)
        lampe(f, x + .1, 2.8, 2.0, .15, MESSING, 'kugel')
    for x, y in ((-1.7, 2.5), (-1.55, 1.15), (.1, 1.05), (1.7, 1.3)):
        tisch(f, x, y)
        lampe(f, x, y, 1.95, .2, MESSING)
    for y in (1.0, 1.9, 2.8):
        for s in (-1, 1):
            f.kasten(s * (B / 2 - .02), y, 1.45, .03, .45, .6, MESSING, GLANZ)
            f.kasten(s * (B / 2 - .04), y, 1.5, .03, .36, .5, f.r.choice(STOFF), MATT)
            f.kasten(s * (B / 2 - .01), y, 0, .03, .86, 1.15, HOLZ)
    a.rohr((-B / 2, .1, .95), (B / 2, .1, .95), .012, MESSING)
    q, n = [], 400
    for i in range(n + 1):
        x = -B / 2 + B * i / n
        q += [(x, .1 + .025 * math.sin(i * .62), .1), (x, .1 + .025 * math.sin(i * .62), .94)]
    a.teil(q, [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(n)], (.62, .56, .47))
    for x in (-2.1, 2.15):
        topf(a, x, .4, .1, .19, 'strauch')


def buch(f, a):
    raum(f, (.56, .48, .38), (.26, .16, .09), rueck=(.30, .20, .13))
    regal(f, (0, T - .32), 0, 4.3, 7, .3, HOLZ, buecher, hoch=.37)
    seiten(f, buecher, HOLZ, n=7, hoch=.37)
    for x, y in ((-.75, 1.7), (.85, 2.3)):
        f.kasten(x, y, .72, 1.1, .75, .05, HELLHOLZ, GLANZ)
        for dx in (-.48, .48):
            for dy in (-.3, .3):
                f.kasten(x + dx, y + dy, 0, .06, .06, .72, HELLHOLZ)
        for i in range(4):
            for j in range(2):
                farbe = f.r.choice(BUCH)
                for k in range(f.r.randrange(2, 8)):
                    f.kasten(x - .4 + i * .27, y - .17 + j * .34, .77 + k * .026, .17, .24, .024, farbe, GLANZ, f.r.uniform(-.06, .06))
    for x in (-1.2, 0, 1.2):
        lampe(f, x, 2.0, 2.3, .2, (.08, .12, .11))
    a.kasten(0, .3, .1, B, .5, .05, HOLZ)
    for i, x in enumerate(np.arange(-2.25, 2.35, .33)):
        farbe, z = a.r.choice(BUCH), .15
        for k in range(a.r.randrange(0, 7)):
            a.kasten(x, .3, z, .22, .16, .03, a.r.choice(BUCH), GLANZ, a.r.uniform(-.1, .1))
            z += .031
        h = a.r.uniform(.24, .33)
        a.kasten(x, .22, z, .19, .025, h, farbe, GLANZ, a.r.uniform(-.2, .2))
        a.kasten(x, .205, z + h * .62, .13, .02, h * .10, (.82, .78, .68), MATT)
        a.kasten(x, .205, z + h * .16, .08, .02, h * .26, tuple(min(1, c * 2.2 + .05) for c in farbe), MATT)


def mode(f, a):
    raum(f, (.66, .62, .56), (.40, .30, .20), rueck=(.44, .40, .36))
    kleider(f, -2.1, -.5, 3.2)
    kleider(f, .5, 2.1, 3.2)
    kleider(f, -1.9, -.6, 1.9, z=1.35)
    seiten(f, stapel, HELLHOLZ, n=5, hoch=.40)
    f.kasten(0, T - .03, .3, .9, .03, 2.1, (.50, .52, .54), METALL)
    f.kasten(1.35, 1.9, .70, 1.3, .7, .05, HELLHOLZ, GLANZ)
    f.kasten(1.35, 1.9, 0, 1.1, .5, .70, (.55, .52, .47))
    for i in range(5):
        farbe = f.r.choice(STOFF)
        for k in range(f.r.randrange(3, 7)):
            f.kasten(.85 + i * .25, 1.88, .75 + k * .035, .21, .28, .032, farbe if k % 2 else f.r.choice(STOFF), MATT, f.r.uniform(-.04, .04))
    for x in np.arange(-1.9, 2.0, .76):
        for y in (1.2, 2.8):
            f.rund(x, y, H - .06, [(.06, 0), (.06, .06)], (1, .88, .70), LICHT, 14)
    a.kasten(0, .3, 0, B, .55, .08, (.55, .52, .48))
    puppe(a, -1.65, .3, (.10, .13, .21), (.40, .35, .28), z=.12)
    puppe(a, -.95, .32, (.55, .48, .38), (.07, .08, .11), z=.12)
    puppe(a, 1.35, .3, (.30, .09, .09), (.10, .10, .11), z=.12)
    a.kasten(.2, .3, .08, .34, .34, .55, (.62, .59, .54))
    a.kasten(.2, .3, .63, .30, .13, .21, (.34, .17, .07), GLANZ)
    a.reifen(.2, .3, .86, .07, .008, (.34, .17, .07), GLANZ, 24)


def hell(f, a):
    raum(f, (.74, .77, .77), (.46, .46, .44), (.80, .80, .78), rueck=(.58, .70, .69))
    regal(f, (0, T - .30), 0, 4.2, 6, .28, (.78, .79, .78), schachteln, .3, .34)
    seiten(f, schachteln, (.76, .77, .76), n=6, hoch=.34)
    theke(f, 0, 2.6, 2.6, .55, .98, (.72, .74, .73), (.35, .52, .50))
    f.kasten(.6, 2.55, 1.02, .38, .05, .28, (.03, .03, .035), GLANZ)
    for y in (1.0, 2.3):
        f.kasten(0, y, H - .05, 3.2, .16, .04, (1, .96, .90), LICHT)
    a.kasten(0, .3, .0, B, .5, .14, (.76, .77, .76), GLANZ)
    for i, x in enumerate(np.arange(-2.1, 2.2, .7)):
        h = (.25, .5, .36)[i % 3]
        a.kasten(x, .32, .14, .42, .34, h, (.80, .81, .80), GLANZ)
        farbe = a.r.choice([(.30, .52, .50), (.78, .70, .58), (.62, .72, .78), (.70, .44, .36)])
        for k in range(3):
            if i % 2:
                a.rund(x - .12 + k * .12, .27, .14 + h, [(.035, 0), (.04, .02), (.04, .13), (.016, .16), (.016, .20)], farbe, GLANZ, 16)
            else:
                a.kasten(x - .12 + k * .12, .27, .14 + h, .09, .06, .17 + .04 * (k % 2), farbe, GLANZ, a.r.uniform(-.15, .15))
                a.kasten(x - .12 + k * .12, .236, .21 + h, .07, .004, .05, WEISS, MATT)


def gruen(f, a):
    raum(f, (.40, .42, .36), (.33, .31, .28), rueck=(.24, .29, .23))
    for reihe, (y, z) in enumerate(((3.6, 1.25), (3.2, .82), (2.8, .42), (2.35, .05))):
        f.kasten(0, y, z - .04, 4.3, .4, .04, HELLHOLZ)
        for x in (-2.1, -.7, .7, 2.1):
            f.kasten(x, y, 0, .05, .36, max(.01, z - .04), HELLHOLZ)
        for x in np.arange(-2.0, 2.1, .37):
            topf(f, x + f.r.uniform(-.04, .04), y, z, f.r.uniform(.10, .14), f.r.choice(('strauss', 'strauss', 'strauch', 'lang')))
    for x in (-1.6, -.5, .6, 1.7):
        topf(f, x, 2.6, 2.35, .13, 'lang')
        f.rohr((x, 2.6, 2.4), (x, 2.6, H), .006, DUNKEL, MATT)
        lampe(f, x + .5, 1.6, 2.4, .15, (.10, .14, .10))
    seiten(f, pflanzen, HELLHOLZ, n=4, hoch=.52)
    a.kasten(0, .3, .06, B, .5, .05, HELLHOLZ)
    for i, x in enumerate(np.arange(-2.2, 2.3, .42)):
        topf(a, x, .3 + (i % 2) * .12, .11, a.r.uniform(.12, .17), ('strauss', 'strauch', 'strauss', 'lang')[i % 4])


def raeder(f, a):
    raum(f, (.58, .56, .52), (.30, .29, .28), rueck=(.20, .24, .27))
    farben = [(.05, .16, .14), (.42, .08, .05), (.60, .54, .42), (.06, .10, .20), (.50, .30, .08), (.55, .55, .55)]
    for i, (x, z) in enumerate(((-1.15, 1.75), (.85, 1.75), (-1.0, .75), (.95, .75))):
        rad(f, x, T - .2, farben[i], z, 1 if i % 2 else -1)
    for i, x in enumerate((-1.1, .9)):
        rad(f, x, 2.4 - .25 * (i % 2), farben[(i + 2) % 6], 0, -1 if i % 2 else 1)
    seiten(f, helme, (.36, .30, .24), n=5, hoch=.42)
    for x in (-1.2, .4, 1.8):
        lampe(f, x, 2.1, 2.5, .24, (.06, .07, .08))
    a.kasten(0, .3, 0, B, .55, .07, HOLZ)
    rad(a, -1.25, .3, (.06, .17, .15), .07)
    rad(a, 1.15, .3, (.55, .47, .34), .07, -1)
    a.kugel(0, .3, .07, .16, .16, .10, (.46, .08, .06), GLANZ)


def treter(f, a):
    raum(f, (.60, .50, .42), (.34, .23, .15), rueck=(.42, .34, .28))
    regal(f, (0, T - .34), 0, 4.2, 6, .30, HELLHOLZ, schuhe, .25, .36)
    seiten(f, schuhe, HELLHOLZ, n=6, hoch=.36)
    f.kasten(0, 2.1, .16, 1.9, .55, .28, (.25, .11, .07), GLANZ)
    f.kasten(0, 2.1, 0, 1.7, .4, .16, HOLZ)
    for x in (-1.2, 0, 1.2):
        lampe(f, x, 2.2, 2.35, .17, MESSING)
    a.kasten(0, .3, 0, B, .55, .10, HELLHOLZ)
    for i, x in enumerate(np.arange(-2.15, 2.2, .48)):
        h, farbe = (.12, .38, .24)[i % 3], a.r.choice([(.24, .12, .05), (.05, .045, .045), (.48, .30, .14), (.26, .05, .05), (.58, .54, .48)])
        a.kasten(x, .3, .10, .36, .32, h, (.66, .60, .52))
        for d in (-.055, .055):
            schuh(a, x + d, .28 + d, .10 + h, -.55, farbe, .04 if i % 2 else 0)


LAEDEN = {'brot': brot, 'lokal': lokal, 'buch': buch, 'mode': mode, 'hell': hell, 'gruen': gruen, 'raeder': raeder, 'schuhe': treter}


def rendere(name, ziel):
    sc = auto.leer()
    r = random.Random(name)
    f, a = Form(r), Form(r)
    LAEDEN[name](f, a)
    st = stoffe()
    hinten, vorn = f.objekt(sc, st), a.objekt(sc, st)
    w = bpy.data.worlds.new('w')
    sc.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (.5, .6, .8, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = .25
    kalt = name == 'hell'
    for x in (-1.5, 0, 1.5):
        for y in (.7, 1.9, 3.1):
            l = bpy.data.lights.new('l', 'AREA')
            l.energy, l.color, l.size, l.spread = 30 if kalt else 24, (1, .95, .88) if kalt else (1, .80, .58), .22, 2.2
            o = bpy.data.objects.new('l', l)
            o.location = (x, y, H - .03)
            sc.collection.objects.link(o)
    # Strahler für die Auslage, von schräg vorn oben
    for x in (-1.8, -.6, .6, 1.8):
        l = bpy.data.lights.new('l', 'SPOT')
        l.energy, l.color, l.spot_size, l.spot_blend, l.shadow_soft_size = 95, (1, .93, .84) if kalt else (1, .82, .62), 1.1, .8, .06
        o = bpy.data.objects.new('l', l)
        o.location = (x, -.75, 2.9)
        o.rotation_euler = (V((x * .96, .3, .3)) - o.location).to_track_quat('-Z', 'Y').to_euler()
        sc.collection.objects.link(o)
    R = sc.render
    R.engine, R.film_transparent, R.image_settings.color_mode = 'CYCLES', True, 'RGBA'
    R.threads_mode, R.threads = 'FIXED', 3
    c = sc.cycles
    c.samples, c.use_adaptive_sampling, c.adaptive_threshold, c.use_denoising, c.denoiser, c.max_bounces = PROBEN, True, .03, True, 'OPENIMAGEDENOISE', 6
    sc.view_settings.view_transform = 'Standard'
    k = bpy.data.cameras.new('k')
    o = bpy.data.objects.new('k', k)
    sc.collection.objects.link(o)
    sc.camera = o
    o.rotation_euler = (math.pi / 2, 0, 0)
    # Raum: Die vordere Öffnung füllt das Bild genau aus
    k.sensor_width, k.lens = 36, 36 * AUGE / B
    k.clip_start = AUGE + .01
    o.location = (0, -AUGE, H / 2)
    R.resolution_x, R.resolution_y = BREIT, round(BREIT * H / B)
    vorn.visible_camera = False
    R.filepath = f'{ziel}/raum_{name}.png'
    bpy.ops.render.render(write_still=True)
    vorn.visible_camera, hinten.visible_camera = True, False
    k.type, k.ortho_scale, k.clip_start = 'ORTHO', B, .01
    o.location = (0, -2, AUSLAGE_HOCH / 2)
    R.resolution_y = round(BREIT * AUSLAGE_HOCH / B)
    R.filepath = f'{ziel}/auslage_{name}.png'
    bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    for name in sys.argv[2:] or LAEDEN:
        rendere(name, sys.argv[1])
        print('LADEN', name, flush=True)
