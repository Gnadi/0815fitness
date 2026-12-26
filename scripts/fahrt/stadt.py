"""Baut die Stadt für die 3D-Fahrt: stadt.py <arbeitsordner> <ausgabeordner> <bauen|backen|entrauschen|schau> [Größe] [Proben]

Vier Straßen um einen Häuserblock, dazu Stücke der Querstraßen. Die Stadt ist erfunden, Vorbild sind österreichische Innenstädte.
Alles besteht aus Vierecken. Jedes bekommt seinen eigenen Platz im Lichtbild, dort steht das in Blender berechnete Licht.
Laternen und Fenster leuchten weiß, denn Gelb gehört bei taksi dem Licht der App.
"""
import json
import math
import os
import random
import sys

import numpy as np

# Mittellinien der Straßen, Abstände von der Mitte. Dieselben Werte stehen in src/demo/fahrt/strecke.ts
LANG, BREIT, SPUR, BORD, HAUS, WEITER = 104.0, 76.0, 1.6, 5.4, 8.8, 64.0
PUTZ, STEIN, DACH, GLATT, ASPHALT, GEHSTEIG, PFLASTER, FENSTER, AUSLAGE, SCHILD, LAMPE, STRICH = range(12)
RAHMEN, SOCKEL, DUNKEL = (.62, .60, .56), (.24, .235, .23), (.035, .04, .045)
FARBEN = [(.66, .62, .54), (.50, .57, .54), (.64, .50, .44), (.60, .60, .59), (.46, .52, .60), (.70, .66, .60), (.55, .42, .40), (.56, .58, .50), (.68, .58, .52), (.40, .43, .47)]
# Welcher Innenraum aus laeden.py zu welchem Schild gehört
LADENART = [0, 5, 4, 1, 2, 4, 2, 7, 4, 2, 1, 4, 0, 6, 3, 1]
LADEN = ['Bäckerei', 'Blumen', 'Apotheke', 'Café', 'Buchhandlung', 'Optik', 'Trafik', 'Schuhe', 'Friseur', 'Papier', 'Weinbar', 'Uhren', 'Konditorei', 'Fahrräder', 'Schneiderei', 'Gasthaus']


class Bau:
    """Sammelt Vierecke: Ecken gegen den Uhrzeigersinn von außen gesehen, Farbe, Stoff, eigene Koordinaten, Leuchtkraft, Lichtauflösung."""

    def __init__(self):
        self.ecken, self.farbe, self.stoff, self.uv, self.glut, self.dichte = [], [], [], [], [], []

    def q(self, a, b, c, d, farbe, stoff, uv=((0, 0),) * 4, glut=0.0, dichte=1.0, zufall=0.0):
        self.ecken.append((a, b, c, d)), self.farbe.append((*farbe, zufall)), self.stoff.append(stoff), self.uv.append(uv), self.glut.append(glut), self.dichte.append(dichte)


class Wand:
    """Eine Hausfront in eigenen Koordinaten: u läuft an der Straße entlang, v zeigt zur Straße, z nach oben."""

    def __init__(self, bau, ort, laengs, raus, dichte):
        self.b, self.o, self.t, self.n, self.d = bau, np.array([*ort, 0.0]), np.array([*laengs, 0.0]), np.array([*raus, 0.0]), dichte
        # Die Ecken sollen von der Straße aus gegen den Uhrzeigersinn laufen.
        self.dreht = np.cross(self.t, [0, 0, 1]) @ self.n < 0

    def p(self, u, v, z):
        return tuple(self.o + self.t * u + self.n * v + np.array([0, 0, z]))

    def q(self, punkte, farbe, stoff, uv=((0, 0),) * 4, **k):
        punkte = [self.p(*x) for x in punkte]
        if self.dreht:
            punkte, uv = punkte[::-1], tuple(uv)[::-1]
        self.b.q(*punkte, farbe, stoff, uv, dichte=self.d * k.pop('fein', 1), **k)

    def front(self, u0, u1, z0, z1, v, farbe, stoff, **k):
        self.q([(u0, v, z0), (u1, v, z0), (u1, v, z1), (u0, v, z1)], farbe, stoff, **k)

    def kasten(self, u0, u1, v0, v1, z0, z1, farbe, stoff, seiten=True, oben=True, unten=True):
        self.front(u0, u1, z0, z1, v1, farbe, stoff)
        if seiten:
            self.q([(u0, v0, z0), (u0, v1, z0), (u0, v1, z1), (u0, v0, z1)], farbe, stoff)
            self.q([(u1, v1, z0), (u1, v0, z0), (u1, v0, z1), (u1, v1, z1)], farbe, stoff)
        if oben:
            self.q([(u0, v1, z1), (u1, v1, z1), (u1, v0, z1), (u0, v0, z1)], farbe, stoff)
        if unten:
            self.q([(u0, v0, z0), (u1, v0, z0), (u1, v1, z0), (u0, v1, z0)], farbe, stoff)

    def loch(self, u0, u1, z0, z1, tief, farbe):
        """Laibung einer Öffnung."""
        self.q([(u0, 0, z0), (u0, -tief, z0), (u0, -tief, z1), (u0, 0, z1)], farbe, PUTZ)
        self.q([(u1, -tief, z0), (u1, 0, z0), (u1, 0, z1), (u1, -tief, z1)], farbe, PUTZ)
        self.q([(u0, 0, z0), (u1, 0, z0), (u1, -tief, z0), (u0, -tief, z0)], farbe, STEIN)
        self.q([(u0, -tief, z1), (u1, -tief, z1), (u1, 0, z1), (u0, 0, z1)], farbe, PUTZ)


def fenster(w, r, u, z, b, h, stil, farbe, nah, hell):
    a, e = u - b / 2, u + b / 2
    tief = .16
    w.loch(a, e, z, z + h, tief, farbe)
    licht = r.random() < hell
    ton = r.choice([(1, .80, .60), (1, .86, .70), (1, .74, .52), (.86, .92, 1)]) if licht else (.05, .06, .08)
    staerke = r.uniform(.5, 1.0) if licht else 0
    w.front(a, e, z, z + h, -tief, [c * (staerke if licht else 1) for c in ton], FENSTER, uv=((-b / 2, 0), (b / 2, 0), (b / 2, h), (-b / 2, h)), glut=staerke * .9, zufall=r.random(), fein=.3)
    holz = (.66, .65, .62) if stil != 2 else (.10, .11, .12)
    if nah:
        s, v = .055, -tief + .035
        for x0, x1, y0, y1 in ((a, a + s, z, z + h), (e - s, e, z, z + h), (a, e, z, z + s), (a, e, z + h - s, z + h)):
            w.front(x0, x1, y0, y1, v, holz, GLATT)
        w.kasten(u - .035, u + .035, -tief, v + .012, z, z + h, holz, GLATT, oben=False, unten=False)
        if stil != 2:
            w.kasten(a, e, -tief, v + .012, z + h * .68, z + h * .68 + .05, holz, GLATT, seiten=False)
    if stil == 2:
        return
    f, k = .13, .05
    if not nah:
        # Von Weitem reicht der flache Rahmen.
        for x0, x1, y0, y1 in ((a - f, a, z, z + h), (e, e + f, z, z + h), (a - f, e + f, z + h, z + h + .17), (a - f - .06, e + f + .06, z - .12, z)):
            w.front(x0, x1, y0, y1, k, RAHMEN, STEIN)
        return
    w.kasten(a - f - .06, e + f + .06, 0, .13, z - .12, z, RAHMEN, STEIN)
    w.kasten(a - f, a, 0, k, z, z + h, RAHMEN, STEIN, oben=False, unten=False)
    w.kasten(e, e + f, 0, k, z, z + h, RAHMEN, STEIN, oben=False, unten=False)
    w.kasten(a - f, e + f, 0, k + .015, z + h, z + h + .17, RAHMEN, STEIN)
    if stil == 0 and nah:
        w.kasten(a - f - .1, e + f + .1, 0, .22, z + h + .34, z + h + .43, RAHMEN, STEIN)
        w.front(a - f, e + f, z + h + .17, z + h + .34, .03, farbe, PUTZ)


def reihe(w, u0, u1, z0, z1, achsen, b, h, unten, farbe, r, stil, nah, hell):
    """Ein Geschoss: Wand mit Öffnungen, darin Fenster."""
    s = (u1 - u0) / achsen
    w.front(u0, u1, z0, z0 + unten, 0, farbe, PUTZ)
    w.front(u0, u1, z0 + unten + h, z1, 0, farbe, PUTZ)
    x = u0
    for i in range(achsen):
        m = u0 + s * (i + .5)
        w.front(x, m - b / 2, z0 + unten, z0 + unten + h, 0, farbe, PUTZ)
        x = m + b / 2
        fenster(w, r, m, z0 + unten, b, h, stil, farbe, nah, hell)
    w.front(x, u1, z0 + unten, z0 + unten + h, 0, farbe, PUTZ)


def ladenart(name, zufall):
    return int(zufall * 8) if name is None else LADENART[name]


def erdgeschoss(w, breite, hoch, farbe, r, nah, laeden):
    """Sockelzone mit Geschäften oder Haustor."""
    stein = tuple(c * .82 for c in farbe)
    achsen = max(2, round(breite / 4.4))
    s = breite / achsen
    tor = r.randrange(achsen)
    w.front(0, breite, hoch - .55, hoch, 0, stein, PUTZ)
    for i in range(achsen):
        u0, u1 = i * s, (i + 1) * s
        rand = .42
        a, e, oben = u0 + rand, u1 - rand, hoch - .55
        w.front(u0, a, 0, oben, 0, stein, STEIN)
        w.front(e, u1, 0, oben, 0, stein, STEIN)
        if i == tor:
            m = (a + e) / 2
            w.front(a, m - .85, 0, oben, 0, stein, STEIN)
            w.front(m + .85, e, 0, oben, 0, stein, STEIN)
            w.front(m - .85, m + .85, 2.75, oben, 0, stein, STEIN)
            w.loch(m - .85, m + .85, .12, 2.75, .32, stein)
            tuer = r.choice([(.10, .055, .035), (.05, .09, .075), (.045, .055, .08)])
            w.front(m - .85, m + .85, .12, 2.2, -.32, tuer, GLATT)
            w.front(m - .85, m + .85, 2.2, 2.75, -.32, (.9, .74, .58), FENSTER, uv=((-.85, 0), (.85, 0), (.85, .55), (-.85, .55)), glut=.7, zufall=r.random(), fein=.3)
            for x in (-.43, .43):
                w.kasten(m + x - .3, m + x + .3, -.32, -.28, .35, 1.0, tuer, GLATT)
                w.kasten(m + x - .3, m + x + .3, -.32, -.28, 1.2, 2.05, tuer, GLATT)
            w.kasten(m - 1.05, m + 1.05, 0, .28, 0, .12, SOCKEL, STEIN)
            continue
        name = laeden.pop() if laeden and nah else None
        an = r.random() < (.92 if name is not None else .5)
        ton = r.choice([(1, .84, .68), (1, .90, .80), (.92, .96, 1), (1, .78, .60)])
        kraft = r.uniform(.8, 1.15) if an else 0
        dunkel = r.choice([(.045, .05, .055), (.08, .035, .03), (.03, .065, .055), (.035, .05, .085), (.13, .12, .11)])
        sockel, b, h = .42, e - a, oben - .42 - .62
        w.front(a, e, 0, sockel, 0, dunkel, GLATT)
        w.loch(a, e, sockel, sockel + h, .22, dunkel)
        w.front(a, e, sockel, sockel + h, -.22, [c * kraft for c in ton] if an else (.05, .055, .065), AUSLAGE, uv=((-b / 2, 0), (b / 2, 0), (b / 2, h), (-b / 2, h)), glut=kraft * 1.5, zufall=(ladenart(name, r.random()) + .5) / 8, fein=.3)
        for x in (a + .03, (a + e) / 2 - .03 + b * .18, e - .03):
            w.kasten(x - .03, x + .03, -.22, -.15, sockel, sockel + h, dunkel, GLATT, oben=False, unten=False)
        w.kasten(a, e, 0, .12, sockel + h, oben, dunkel, GLATT)
        if name is not None:
            zeile = name
            sb, sh = min(b * .9, 3.0), min(b * .9, 3.0) / 6
            m, zm = (a + e) / 2, sockel + h + .31
            v0, v1 = 1 - (zeile + 1) / 16, 1 - zeile / 16
            w.front(m - sb / 2, m + sb / 2, zm - sh / 2, zm + sh / 2, .13, (1, .97, .92), SCHILD, uv=[((1 - x) if w.dreht else x, y) for x, y in ((0, v0), (1, v0), (1, v1), (0, v1))], fein=.2)
            if r.random() < .45:
                stoff = r.choice([(.30, .06, .05), (.05, .13, .11), (.07, .10, .20), (.42, .40, .36)])
                z = sockel + h + .02
                w.q([(a, 1.15, z - .55), (e, 1.15, z - .55), (e, .12, z + .1), (a, .12, z + .1)], stoff, GLATT)
                w.q([(a, .12, z + .1), (e, .12, z + .1), (e, 1.15, z - .55), (a, 1.15, z - .55)], stoff, GLATT)
                w.front(a, e, z - .75, z - .55, 1.15, stoff, GLATT)
    w.kasten(0, breite, 0, .16, hoch - .02, hoch + .2, RAHMEN, STEIN, seiten=False)


def haus(bau, ort, laengs, raus, breite, geschosse, farbe, stil, r, nah, laeden, dichte):
    w = Wand(bau, ort, laengs, raus, dichte)
    eg = 4.1 if stil != 2 else 3.8
    erdgeschoss(w, breite, eg, farbe, r, nah, laeden)
    achsen = max(2, round(breite / (2.75 if stil != 2 else 3.4)))
    z = eg
    hell = .30
    for g in range(geschosse):
        hoch = 3.7 if g == 0 and stil == 0 else 3.3
        reihe(w, 0, breite, z, z + hoch, achsen, 1.12 if stil != 2 else 2.1, 2.05 if stil == 0 else 1.75, .85, farbe, r, stil if stil != 0 or g < 2 else 1, nah, hell)
        z += hoch
        if g == 0 and stil == 0:
            w.kasten(0, breite, 0, .1, z - .08, z + .06, RAHMEN, STEIN, seiten=False)
    if stil == 0 and nah:
        for u in (0, breite - .5):
            for k in range(int((z - eg) / .5)):
                w.kasten(u, u + (.5 if k % 2 else .36) if u == 0 else u + .5, 0, .045, eg + .25 + k * .5, eg + .25 + k * .5 + .42, RAHMEN, STEIN)
    if stil == 2:
        w.kasten(0, breite, -.4, .06, z, z + .9, tuple(c * .8 for c in farbe), PUTZ)
        w.q([(0, -.4, z + .5), (breite, -.4, z + .5), (breite, -9, z + .5), (0, -9, z + .5)], SOCKEL, STEIN)
        z += .9
    else:
        w.front(0, breite, z, z + .45, 0, farbe, PUTZ)
        w.kasten(0, breite, 0, .28, z + .18, z + .34, RAHMEN, STEIN)
        w.kasten(0, breite, 0, .52, z + .34, z + .52, RAHMEN, STEIN)
        w.kasten(0, breite, .3, .62, z + .52, z + .62, (.16, .17, .17), GLATT)
        z += .58
        dach = r.choice([(.30, .13, .09), (.26, .12, .09), (.17, .15, .145), (.33, .16, .11)])
        tief, hoehe = 5.5, r.uniform(3.6, 4.8)
        w.q([(0, .5, z), (breite, .5, z), (breite, -tief, z + hoehe), (0, -tief, z + hoehe)], dach, DACH, uv=((0, 0), (breite, 0), (breite, 7), (0, 7)), fein=.6)
        steil = hoehe / (tief + .5)
        for u in (0, breite):
            punkte = [(u, .4, z), (u, -tief, z), (u, -tief, z + hoehe), (u, -tief, z + hoehe)]
            w.q(punkte if u else [punkte[1], punkte[0], punkte[2], punkte[3]], farbe, PUTZ, fein=.4)
        for k in range(1, achsen, 2 if r.random() < .6 else 3):
            u = breite / achsen * (k + .5)
            if u > breite - 1:
                break
            v0 = -1.0
            zz = z + steil * 1.5
            w.front(u - .62, u + .62, zz - .1, zz + 1.45, v0, RAHMEN, PUTZ)
            w.front(u - .42, u + .42, zz + .15, zz + 1.25, v0 + .02, (.05, .06, .08) if r.random() < .7 else (1, .8, .6), FENSTER, uv=((-.42, 0), (.42, 0), (.42, 1.1), (-.42, 1.1)), zufall=r.random(), fein=.3)
            rueck = v0 - 1.45 / steil - .3
            w.q([(u - .62, rueck, zz + 1.3), (u - .62, v0, zz - .1), (u - .62, v0, zz + 1.45), (u - .62, rueck, zz + 1.45)], RAHMEN, PUTZ)
            w.q([(u + .62, v0, zz - .1), (u + .62, rueck, zz + 1.3), (u + .62, rueck, zz + 1.45), (u + .62, v0, zz + 1.45)], RAHMEN, PUTZ)
            w.kasten(u - .78, u + .78, rueck, v0 + .18, zz + 1.45, zz + 1.56, (.16, .17, .17), GLATT)
        for _ in range(r.choice((1, 2, 2))):
            u = r.uniform(1, breite - 1.6)
            w.kasten(u, u + .55, -4.6, -3.7, z + steil * 3.6, z + hoehe + 1.1, (.34, .25, .22), PUTZ, unten=False)
        z += hoehe
    w.front(0, breite, 0, z - 1, -9.5, SOCKEL, PUTZ, fein=.2)
    return z


def zeile(bau, von, nach, raus, r, nah, laeden, dichte, ecke=(0, 0)):
    """Füllt eine Häuserzeile zwischen zwei Punkten."""
    von, nach = np.array(von, float), np.array(nach, float)
    lang = np.linalg.norm(nach - von)
    t = (nach - von) / lang
    n = max(1, round(lang / 14))
    teile = np.array([r.uniform(.8, 1.25) for _ in range(n)])
    teile *= lang / teile.sum()
    u, letzte = 0, None
    for b in teile:
        farbe = r.choice([f for f in FARBEN if f != letzte])
        letzte = farbe
        haus(bau, von + t * u, t, raus, b, r.choice((2, 3, 3, 3, 4)), farbe, r.choice((0, 0, 1, 1, 2) if nah else (0, 1, 1)), r, nah, laeden, dichte)
        u += b


def boden(bau):
    L, B, K, H, W = LANG, BREIT, BORD, HAUS, WEITER
    asphalt, strich = (.060, .062, .068), (.62, .62, .60)

    def feld(x0, x1, y0, y1, z, farbe, stoff, teile=1, **k):
        for i in range(teile):
            if x1 - x0 > y1 - y0:
                a, b = x0 + (x1 - x0) * i / teile, x0 + (x1 - x0) * (i + 1) / teile
                bau.q((a, y0, z), (b, y0, z), (b, y1, z), (a, y1, z), farbe, stoff, **k)
            else:
                a, b = y0 + (y1 - y0) * i / teile, y0 + (y1 - y0) * (i + 1) / teile
                bau.q((x0, a, z), (x1, a, z), (x1, b, z), (x0, b, z), farbe, stoff, **k)

    F = 3.25                                   # ab hier Pflaster zum Parken
    xs, ys = (0, L), (-B, 0)
    laeufe = []                                # Straßenstücke ohne Kreuzungen: (waagrecht?, Mitte, von, bis, nah)
    for y in ys:
        laeufe += [(True, y, -W, -H, False), (True, y, H, L - H, True), (True, y, L + H, L + W, False)]
    for x in xs:
        laeufe += [(False, x, -B - W, -B - H, False), (False, x, -B + H, -H, True), (False, x, H, W, False)]
    for waag, m, a, b, nah in laeufe:
        d = 1.0 if nah else .45

        def f(q0, q1, z, farbe, stoff, **k):
            if waag:
                feld(a, b, m + q0, m + q1, z, farbe, stoff, max(1, round((b - a) / 24)), dichte=d, **k)
            else:
                feld(m + q0, m + q1, a, b, z, farbe, stoff, max(1, round((b - a) / 24)), dichte=d, **k)

        f(-F, F, 0, asphalt, ASPHALT)
        for s in (-1, 1):
            f(*sorted((s * F, s * K)), 0, (.20, .195, .19), PFLASTER)
            f(*sorted((s * K, s * (K + .16))), .13, (.40, .39, .37), STEIN)
            f(*sorted((s * (K + .16), s * (H + .4))), .13, (.30, .29, .28), GEHSTEIG)
            # Kante des Bordsteins
            if waag:
                p = [(a, m + s * K, 0), (b, m + s * K, 0), (b, m + s * K, .13), (a, m + s * K, .13)]
            else:
                p = [(m + s * K, b, 0), (m + s * K, a, 0), (m + s * K, a, .13), (m + s * K, b, .13)]
            bau.q(*(p if s > 0 else p[::-1]), (.36, .35, .33), STEIN, dichte=d)
        z = .006
        n = int((b - a - 8) / 6)
        for i in range(n):
            u = a + 4 + i * 6
            if waag:
                bau.q((u, m - .06, z), (u + 3, m - .06, z), (u + 3, m + .06, z), (u, m + .06, z), strich, STRICH, dichte=.5)
            else:
                bau.q((m - .06, u, z), (m + .06, u, z), (m + .06, u + 3, z), (m - .06, u + 3, z), strich, STRICH, dichte=.5)
        # Zebrastreifen an der Kreuzungsseite
        for ende, an in ((a, nah or a > 0), (b, nah or b < 0)):
            if not an:
                continue
            rein = 1 if ende == a else -1
            for i in range(8):
                q = -F + .35 + i * .82
                u0, u1 = sorted((ende + rein * .4, ende + rein * 3.4))
                if waag:
                    bau.q((u0, m + q, z), (u1, m + q, z), (u1, m + q + .45, z), (u0, m + q + .45, z), strich, STRICH, dichte=.5)
                else:
                    bau.q((m + q, u0, z), (m + q + .45, u0, z), (m + q + .45, u1, z), (m + q, u1, z), strich, STRICH, dichte=.5)
    # Kreuzungen mit runden Ecken
    R = H - K
    for x in xs:
        for y in ys:
            feld(x - H, x + H, y - K, y + K, 0, asphalt, ASPHALT)
            for s in (-1, 1):
                feld(x - K, x + K, *sorted((y + s * K, y + s * H)), 0, asphalt, ASPHALT)
                for t in (-1, 1):
                    m = (x + t * H, y + s * H)
                    ecken = 6
                    for i in range(ecken):
                        w0, w1 = math.pi / 2 * i / ecken, math.pi / 2 * (i + 1) / ecken

                        def pkt(w, rad, z):
                            return (m[0] - t * math.cos(w) * rad, m[1] - s * math.sin(w) * rad, z)
                        dreh = s * t > 0
                        for (r0, r1, farbe, stoff) in ((0, R - .16, (.30, .29, .28), GEHSTEIG), (R - .16, R, (.40, .39, .37), STEIN)):
                            p = [pkt(w0, r0, .13), pkt(w0, r1, .13), pkt(w1, r1, .13), pkt(w1, r0, .13)]
                            bau.q(*(p if dreh else p[::-1]), farbe, stoff)
                        p = [pkt(w0, R, 0), pkt(w1, R, 0), pkt(w1, R, .13), pkt(w0, R, .13)]
                        bau.q(*(p if dreh else p[::-1]), (.36, .35, .33), STEIN)
                        # Asphalt in der Ecke außerhalb der Rundung
                        aus = (x + t * K, y + s * K, 0)
                        p = [pkt(w0, R, 0), aus, aus, pkt(w1, R, 0)]
                        bau.q(*(p if dreh else p[::-1]), asphalt, ASPHALT)
                    # Gehsteig bis unter die Hausecke
                    feld(*sorted((m[0], m[0] + t * .4)), *sorted((m[1], m[1] + s * .4)), .13, (.30, .29, .28), GEHSTEIG)


def rohr(bau, x, y, z0, z1, r0, r1, farbe, stoff=GLATT, n=8):
    for i in range(n):
        a, b = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
        bau.q((x + math.cos(a) * r0, y + math.sin(a) * r0, z0), (x + math.cos(b) * r0, y + math.sin(b) * r0, z0), (x + math.cos(b) * r1, y + math.sin(b) * r1, z1), (x + math.cos(a) * r1, y + math.sin(a) * r1, z1), farbe, stoff, dichte=.5)


def klotz(bau, x0, x1, y0, y1, z0, z1, farbe, stoff=GLATT, glut=0.0, unten=None):
    d = dict(dichte=.6)
    bau.q((x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1), farbe, stoff, **d)
    bau.q((x1, y1, z0), (x0, y1, z0), (x0, y1, z1), (x1, y1, z1), farbe, stoff, **d)
    bau.q((x0, y1, z0), (x0, y0, z0), (x0, y0, z1), (x0, y1, z1), farbe, stoff, **d)
    bau.q((x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1), farbe, stoff, **d)
    bau.q((x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1), farbe, stoff, **d)
    bau.q((x0, y1, z0), (x1, y1, z0), (x1, y0, z0), (x0, y0, z0), unten or farbe, LAMPE if unten else stoff, glut=glut, **d)


def laternen(bau):
    """Stehen am Rand des Gehsteigs, der Arm ragt über die Straße. Gibt die Lampenorte zurück."""
    orte = []
    L, B, q = LANG, BREIT, BORD + .55
    for i, u in enumerate((14, 34, 54, 74, 92)):
        orte += [(u, -q, 0, 1) if i % 2 == 0 else (u, q, 0, -1), (L - u, -B + q, 0, -1) if i % 2 == 0 else (L - u, -B - q, 0, 1)]
    for i, u in enumerate((14, 31, 48, 65)):
        orte += [(L - q, -u, 1, 0) if i % 2 == 0 else (L + q, -u, -1, 0), (q, -B + u, -1, 0) if i % 2 == 0 else (-q, -B + u, 1, 0)]
    for u in (18, 44):
        orte += [(L + u, q, 0, -1), (-u, -B - q, 0, 1), (L + q, -B - u, -1, 0), (-q, u, 1, 0), (-u, -q, 0, 1), (L + u, -B + q, 0, -1), (L - q, u, 1, 0), (q, -B - u, -1, 0)]
    mast = (.035, .038, .042)
    lampen = []
    for x, y, dx, dy in orte:
        rohr(bau, x, y, .13, 1.0, .10, .085, mast)
        rohr(bau, x, y, 1.0, 6.3, .06, .045, mast)
        ax, ay = x + dx * 1.5, y + dy * 1.5
        klotz(bau, min(x, ax) - .03, max(x, ax) + .03, min(y, ay) - .03, max(y, ay) + .03, 6.24, 6.30, mast)
        b = (.34, .15) if dx else (.15, .34)
        klotz(bau, ax - b[0], ax + b[0], ay - b[1], ay + b[1], 6.20, 6.30, mast, glut=8, unten=(1, .90, .78))
        lampen.append((ax, ay, 6.15))
    return lampen


def moebel(bau, r):
    """Bänke, Mistkübel, Poller und Pflanztröge."""
    L, B, q = LANG, BREIT, HAUS - .55
    for x, y, waag in ((22, -q, 1), (66, -q, 1), (L - q, -28, 0), (L - 30, -B + q, 1), (q, -30, 0), (48, q, 1), (L + q, -46, 0), (60, -B - q, 1), (-q, -50, 0)):
        if waag:
            klotz(bau, x - .9, x + .9, y - .22, y + .22, .52, .58, (.16, .09, .055))
            for s in (-.7, .7):
                klotz(bau, x + s - .04, x + s + .04, y - .2, y + .2, .13, .52, DUNKEL)
        else:
            klotz(bau, x - .22, x + .22, y - .9, y + .9, .52, .58, (.16, .09, .055))
            for s in (-.7, .7):
                klotz(bau, x - .2, x + .2, y + s - .04, y + s + .04, .13, .52, DUNKEL)
    for x, y in ((25, -q), (69, -q), (L - q, -31.5), (L - 33, -B + q), (q, -33), (51, q), (L + q, -49)):
        rohr(bau, x, y, .13, 1.0, .2, .2, (.10, .12, .11), n=10)
    for x, y in ((L - 10.5, -6.1), (L - 6.1, -10.5), (L - 6.1, -B + 10.5), (L - 10.5, -B + 6.1), (10.5, -B + 6.1), (6.1, -B + 10.5), (6.1, -10.5), (10.5, -6.1)):
        rohr(bau, x, y, .13, 1.0, .06, .06, (.09, .095, .10))


def turm(bau, x, y):
    """Kirchturm am Ende der ersten Straße, das Wahrzeichen der Stadt."""
    farbe, w = (.70, .66, .58), 3.4
    for z0, z1, b in ((0, 24, w), (24, 33, w - .35)):
        klotz(bau, x - b, x + b, y - b, y + b, z0, z1, farbe, PUTZ)
        klotz(bau, x - b - .3, x + b + .3, y - b - .3, y + b + .3, z1 - .5, z1, RAHMEN, STEIN)
    for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
        t = Wand(bau, (x + dx * (w - .35) - dy * 0, y + dy * (w - .35)), (dy, -dx) if dx == 0 else (0, dx), (dx, dy), .5)
        t.front(-.8, .8, 25.2, 28.6, .03, (.05, .06, .08), GLATT)
        t.front(-1.15, 1.15, 29.4, 31.7, .04, (.95, .90, .80), LAMPE, glut=1.2)
        t.front(-.05, .05, 30.5, 31.4, .06, DUNKEL, GLATT)
        t.front(-.05, .6, 30.5, 30.62, .06, DUNKEL, GLATT)
    gruen, n = (.16, .30, .26), 12
    profil = [(33, 3.6), (34.5, 3.7), (36.5, 3.0), (38, 1.7), (39, 1.3), (40.5, 1.6), (42, 1.0), (46, .06)]
    for (z0, r0), (z1, r1) in zip(profil, profil[1:]):
        rohr(bau, x, y, z0, z1, r0, r1, gruen, GLATT, n)


def baue():
    r = random.Random(11)
    bau = Bau()
    boden(bau)
    L, B, H, W = LANG, BREIT, HAUS, WEITER
    laeden = list(range(16)) + list(range(16)) + list(range(16)) + list(range(8))
    r.shuffle(laeden)
    # Der Block in der Mitte liegt beim Fahren rechts
    for von, nach, raus in (((H, -H), (L - H, -H), (0, 1)), ((L - H, -H), (L - H, -B + H), (1, 0)), ((L - H, -B + H), (H, -B + H), (0, -1)), ((H, -B + H), (H, -H), (-1, 0))):
        zeile(bau, von, nach, raus, r, True, laeden, 1.0)
    for von, nach, raus in (((H, H), (L - H, H), (0, -1)), ((L + H, -H), (L + H, -B + H), (-1, 0)), ((L - H, -B - H), (H, -B - H), (0, 1)), ((-H, -B + H), (-H, -H), (1, 0))):
        zeile(bau, von, nach, raus, r, True, laeden, .8)
    # Querstraßen bis zum Abschluss am Ende
    for x, s in ((L, 1), (0, -1)):
        for y in (0, -B):
            for t in (-1, 1):
                if (y == 0 and t < 0) or (y == -B and t > 0):
                    zeile(bau, (x + s * H, y + t * H), (x + s * W, y + t * H), (0, -t), r, False, [], .4)
                else:
                    zeile(bau, (x + s * H, y + t * H), (x + s * W, y + t * H), (0, -t), r, False, [], .5)
    for y, s in ((0, 1), (-B, -1)):
        for x in (0, L):
            for t in (-1, 1):
                zeile(bau, (x + t * H, y + s * H), (x + t * H, y + s * W), (-t, 0), r, False, [], .4)
    for y in (0, -B):
        zeile(bau, (L + W, y - 13), (L + W, y + 13), (-1, 0), r, False, [], .4)
        zeile(bau, (-W, y - 13), (-W, y + 13), (1, 0), r, False, [], .4)
    for x in (0, L):
        zeile(bau, (x - 13, W), (x + 13, W), (0, -1), r, False, [], .4)
        zeile(bau, (x - 13, -B - W), (x + 13, -B - W), (0, 1), r, False, [], .4)
    turm(bau, L + W + 6, 3)
    lampen = laternen(bau)
    moebel(bau, r)
    return bau, lampen


def packe(ecken, dichte, groesse, je_meter):
    """Legt jedes Viereck als Rechteck ins Lichtbild. Zeilenweise, die höchsten zuerst."""
    e = np.array(ecken)
    b = np.maximum(np.linalg.norm(e[:, 1] - e[:, 0], axis=1), np.linalg.norm(e[:, 2] - e[:, 3], axis=1))
    h = np.maximum(np.linalg.norm(e[:, 3] - e[:, 0], axis=1), np.linalg.norm(e[:, 2] - e[:, 1], axis=1))
    d = je_meter * np.array(dichte)
    pb, ph = np.clip(np.ceil(b * d), 2, groesse[0] - 4).astype(int) + 2, np.clip(np.ceil(h * d), 2, groesse[1] - 4).astype(int) + 2
    quer = ph > pb
    lang, kurz = np.maximum(pb, ph), np.minimum(pb, ph)
    x = y = zeile_h = 0
    uv = np.zeros((len(e), 4, 2))
    for i in np.lexsort((-lang, -kurz)):
        if x + lang[i] > groesse[0]:
            x, y, zeile_h = 0, y + zeile_h, 0
        if y + kurz[i] > groesse[1]:
            return None
        x0, x1, y0, y1 = x + 1.0, x + lang[i] - 1.0, y + 1.0, y + kurz[i] - 1.0
        uv[i] = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)] if not quer[i] else [(x0, y0), (x0, y1), (x1, y1), (x1, y0)]
        x += lang[i]
        zeile_h = max(zeile_h, kurz[i])
    print('GEPACKT', je_meter, 'bis Zeile', y + zeile_h, 'von', groesse[1])
    return uv / np.array(groesse)


def blender_szene(arbeit, d):
    import bpy
    import auto
    sc = auto.leer()
    n = len(d['stoff'])
    me = bpy.data.meshes.new('stadt')
    me.from_pydata(d['ecken'].reshape(-1, 3).tolist(), [], np.arange(n * 4).reshape(-1, 4).tolist())
    uv = me.uv_layers.new(name='licht')
    uv.data.foreach_set('uv', d['licht'].astype(np.float32).ravel())
    for name, w in (('farbe', np.repeat(np.c_[d['farbe'][:, :3], np.ones(n)], 4, 0)), ('glut', np.repeat(np.c_[d['farbe'][:, :3] / np.maximum(1e-3, d['farbe'][:, :3].max(1, keepdims=True)) * d['glut'][:, None], np.ones(n)], 4, 0))):
        a = me.color_attributes.new(name, 'FLOAT_COLOR', 'CORNER')
        a.data.foreach_set('color', w.astype(np.float32).ravel())
    m = auto.stoff('stadt', (.5, .5, .5), .9)
    nt = m.node_tree
    e = nt.nodes['Principled BSDF'].inputs
    for name, ziel in (('farbe', 'Base Color'), ('glut', 'Emission Color')):
        a = nt.nodes.new('ShaderNodeVertexColor')
        a.layer_name = name
        nt.links.new(a.outputs[0], e[ziel])
    e['Emission Strength'].default_value, e['Specular IOR Level'].default_value = 1, 0
    me.materials.append(m)
    o = bpy.data.objects.new('stadt', me)
    sc.collection.objects.link(o)
    auto.himmel(sc, arbeit, .17, .95, 0)
    for x, y, z in d['lampen']:
        l = bpy.data.lights.new('laterne', 'SPOT')
        l.energy, l.color, l.spot_size, l.spot_blend, l.shadow_soft_size = 900, (1, .84, .66), 2.75, .7, .12
        p = bpy.data.objects.new('laterne', l)
        sc.collection.objects.link(p)
        p.location = (x, y, z)
    sc.render.engine = 'CYCLES'
    sc.render.threads_mode, sc.render.threads = 'FIXED', int(os.environ.get('KERNE', 4))
    sc.cycles.max_bounces = 4
    return sc, o


def schatten(sc, arbeit):
    """Geparkte Autos und Bäume werfen im Lichtbild Schatten. Gebacken wird nur die Stadt."""
    import bpy
    import mathutils as mu
    import auto
    liste = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'aufstellung.json')))
    teile = auto.hole_auto('kombi', arbeit)
    grau = auto.stoff('schattenauto', (.1, .1, .11), .5)
    for x, y, dreh in liste['autos']:
        for t in teile:
            c = t.copy()
            sc.collection.objects.link(c)
            c.matrix_world = mu.Matrix.Translation((x, y, 0)) @ mu.Matrix.Rotation(math.radians(dreh), 4, 'Z') @ t.matrix_world
            for s in c.material_slots:
                s.material = grau
    for t in teile:
        bpy.data.objects.remove(t)
    laub = auto.stoff('schattenlaub', (.05, .09, .04), .9)
    r = random.Random(3)
    for x, y in liste['baeume']:
        for _ in range(26):
            w, h = r.uniform(0, 6.283), r.uniform(3.2, 6.4)
            rad = r.uniform(.2, 1.5)
            bpy.ops.mesh.primitive_plane_add(size=r.uniform(.7, 1.2), location=(x + math.cos(w) * rad, y + math.sin(w) * rad, h), rotation=(r.uniform(0, 3), r.uniform(0, 3), 0))
            bpy.context.object.data.materials.append(laub)


def entrausche(ziel):
    """Der Entrauscher von Cycles arbeitet nur beim Rendern. Also wird das Lichtbild als leuchtende Tafel noch einmal gerendert."""
    import bpy
    a = np.load(f'{ziel}/licht_roh.npy').astype(np.float32)
    h, b = a.shape[:2]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    bild = bpy.data.images.new('roh', b, h, float_buffer=True, alpha=False)
    bild.colorspace_settings.name = 'Non-Color'
    bild.pixels.foreach_set(np.concatenate([a, np.ones((h, b, 1), np.float32)], -1).ravel())
    bild.update()
    bpy.ops.mesh.primitive_plane_add(size=2)
    tafel = bpy.context.object
    tafel.scale = (1, h / b, 1)
    m = bpy.data.materials.new('tafel')
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    n.clear()
    t, e, o = n.new('ShaderNodeTexImage'), n.new('ShaderNodeEmission'), n.new('ShaderNodeOutputMaterial')
    t.image, t.interpolation = bild, 'Closest'
    l.new(t.outputs[0], e.inputs[0]), l.new(e.outputs[0], o.inputs[0])
    tafel.data.materials.append(m)
    k = bpy.data.cameras.new('k')
    k.type, k.ortho_scale = 'ORTHO', 2
    c = bpy.data.objects.new('k', k)
    sc.collection.objects.link(c)
    sc.camera, c.location = c, (0, 0, 1)
    r = sc.render
    r.engine, r.resolution_x, r.resolution_y, r.filter_size = 'CYCLES', b, h, .01
    r.threads_mode, r.threads = 'FIXED', int(os.environ.get('KERNE', 4))
    r.image_settings.file_format, r.image_settings.color_depth, r.filepath = 'OPEN_EXR', '16', f'{ziel}/licht.exr'
    sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.pixel_filter_type = 1, True, 'BOX'
    sc.view_settings.view_transform = 'Raw'
    bpy.ops.render.render(write_still=True)
    fertig = bpy.data.images.load(f'{ziel}/licht.exr')
    fertig.colorspace_settings.name = 'Non-Color'
    q = np.empty(b * h * 4, np.float32)
    fertig.pixels.foreach_get(q)
    q = q.reshape(h, b, 4)[:, :, :3]
    print('ENTRAUSCHT', a.mean(), q.mean())
    np.save(f'{ziel}/licht.npy', q.astype(np.float16))


def haupt():
    arbeit, ziel, was = sys.argv[1:4]
    if was == 'entrauschen':
        return entrausche(ziel)
    if was == 'bauen':
        bau, lampen = baue()
        groesse = (4096, 2048)
        d = 16.0
        while (uv := packe(bau.ecken, bau.dichte, groesse, d)) is None:
            d *= .96
        np.savez(f'{ziel}/stadt.npz', ecken=np.array(bau.ecken), farbe=np.array(bau.farbe), stoff=np.array(bau.stoff), uv=np.array(bau.uv, float), glut=np.array(bau.glut), licht=uv, lampen=np.array(lampen))
        print('VIERECKE', len(bau.ecken), 'je Stoff', np.bincount(bau.stoff))
        return
    d = np.load(f'{ziel}/stadt.npz')
    import bpy
    sc, o = blender_szene(arbeit, d)
    if was == 'schau':
        import auto
        k = bpy.data.cameras.new('k')
        k.angle = 1.2
        c = bpy.data.objects.new('k', k)
        sc.collection.objects.link(c)
        sc.camera = c
        for i, (ort, nach) in enumerate((((30, -1.6, 1.3), (60, -1.4, 2.2)), ((LANG - 14, -2, 1.3), (LANG + 20, -14, 3)), ((52, -40, 90), (52, -38, 0)))):
            c.location = ort
            c.rotation_euler = (auto.V(nach) - auto.V(ort)).to_track_quat('-Z', 'Y').to_euler()
            sc.render.resolution_x, sc.render.resolution_y = 800, 500
            sc.cycles.samples, sc.cycles.use_denoising = 12, True
            sc.view_settings.view_transform = 'AgX'
            sc.view_settings.exposure = .6
            sc.render.filepath = f'{ziel}/schau{i}.png'
            bpy.ops.render.render(write_still=True)
        return
    schatten(sc, arbeit)
    gr, proben = int(sys.argv[4]) if len(sys.argv) > 4 else 4096, int(sys.argv[5]) if len(sys.argv) > 5 else 64
    bild = bpy.data.images.new('licht', gr, gr // 2, float_buffer=True, alpha=False)
    m = o.data.materials[0]
    n = m.node_tree.nodes.new('ShaderNodeTexImage')
    n.image = bild
    m.node_tree.nodes.active = n
    for x in sc.objects:
        x.select_set(x is o)
    bpy.context.view_layer.objects.active = o
    sc.cycles.samples = proben
    b = sc.render.bake
    b.use_pass_direct = b.use_pass_indirect = True
    b.use_pass_color = False
    b.margin = 2
    bpy.ops.object.bake(type='DIFFUSE')
    a = np.empty(gr * gr // 2 * 4, np.float32)
    bild.pixels.foreach_get(a)
    np.save(f'{ziel}/licht_roh.npy', a.reshape(gr // 2, gr, 4)[:, :, :3].astype(np.float16))
    print('GEBACKEN', a.max(), flush=True)
    entrausche(ziel)


if __name__ == '__main__':
    haupt()
