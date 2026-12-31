"""Eine Menge mit freien Händen im Gegenlicht, in zwei Ebenen: licht.png und menge.png. Aufruf: crowd.py <Ordner> [proben]"""
import bpy, math, random, os
import numpy as np
from mathutils import Vector
from gemeinsam import *

ziel, *rest = argumente()
s = leer(proben=int(rest[0]) if rest else 96, durchsichtig=True)
random.seed(11)

# Lichtstrahlen als Bild auf einer Leinwand hinter der Menge
B, H = 1000, 1414
yy, xx = np.mgrid[0:H, 0:B] / 1000.0
bild = np.zeros((H, B))
for qx, winkel, breit, stark in [(.5, -4, .055, .9), (.5, 17, .05, .75), (.5, -25, .05, .75), (.12, 24, .045, .6), (.88, -27, .045, .6), (.12, 2, .04, .5), (.88, -3, .04, .5), (.5, 38, .04, .45), (.5, -46, .04, .45)]:
    qy = 1.02; w = math.radians(winkel); dx, dy = xx - qx, qy - yy
    laengs = dx * math.sin(w) + dy * math.cos(w); quer = dx * math.cos(w) - dy * math.sin(w)
    bild += np.where(laengs > 0, stark * np.exp(-(quer / (.012 + laengs * breit)) ** 2) * np.exp(-laengs * .55), 0)
for qx in (.12, .5, .88): bild += 1.3 * np.exp(-((xx - qx) ** 2 + (yy - 1.02) ** 2) / .006) + .55 * np.exp(-((xx - qx) ** 2 + (yy - 1.02) ** 2) / .07)
bild += .42 * np.exp(-((yy - 1.05) / .2) ** 2)
bild = 1 - np.exp(-bild * 1.25)
tex = bpy.data.images.new('Licht', B, H, float_buffer=True); tex.colorspace_settings.name = 'Non-Color'
roh = np.repeat(bild[::-1, :, None], 4, 2).astype(np.float32); roh[..., 3] = 1
tex.pixels.foreach_set(roh.ravel()); tex.filepath_raw = os.path.join(ziel, 'licht.png'); tex.file_format = 'PNG'; tex.save()

stoffe = {}
def stoff(y):
    """Je weiter hinten, desto mehr Dunst liegt vor den Leuten."""
    k = round(y)
    if k not in stoffe:
        m = bpy.data.materials.new(f'S{k}'); m.use_nodes = True; n = m.node_tree; n.nodes.clear()
        e = n.nodes.new('ShaderNodeEmission'); g = .012 + .36 * min(1, max(0, (y - 2) / 26)) ** 1.25; e.inputs[0].default_value = (g, g, g, 1)
        o = n.nodes.new('ShaderNodeOutputMaterial'); n.links.new(e.outputs[0], o.inputs[0]); stoffe[k] = m
    return stoffe[k]
# Tausende kleine Körper: Die Netze werden je Reihe gesammelt und erst am Ende einmal angelegt, das ist hundertmal schneller.
RING, STUFEN = 16, 9
EINHEIT = [(math.sin(math.pi * i / STUFEN) * math.cos(2 * math.pi * j / RING), math.sin(math.pi * i / STUFEN) * math.sin(2 * math.pi * j / RING), math.cos(math.pi * i / STUFEN)) for i in range(STUFEN + 1) for j in range(RING)]
KUGELNETZ = [(i * RING + j, i * RING + (j + 1) % RING, (i + 1) * RING + (j + 1) % RING, (i + 1) * RING + j) for i in range(STUFEN) for j in range(RING)]
sammlung = {}
def lege(m, e, f):
    ee, ff = sammlung.setdefault(m.name, ([], [])); k = len(ee); ee.extend(e); ff.extend(tuple(x + k for x in q) for q in f)
def kugel(p, r, m, z=1):
    lege(m, [(p[0] + r * a, p[1] + r * b, p[2] + r * z * c) for a, b, c in EINHEIT], KUGELNETZ)
def kapsel(p, q, r, r2, m):
    p, q = Vector(p), Vector(q); v = (q - p).normalized(); a = v.orthogonal().normalized(); b = v.cross(a); e = []
    for o, k in ((p, r), (q, r2)): e += [tuple(o + (a * math.cos(2 * math.pi * j / RING) + b * math.sin(2 * math.pi * j / RING)) * k) for j in range(RING)]
    lege(m, e, [(j, (j + 1) % RING, RING + (j + 1) % RING, RING + j) for j in range(RING)])
    kugel(p, r, m); kugel(q, r2, m)
def hand(p, richt, seite, m, art):
    """Handfläche mit fünf Fingern. Kein Handy in keiner Hand."""
    p = Vector(p); u = Vector(richt).normalized(); q = Vector((u.z, 0, -u.x)) * seite
    kapsel(p, p + u * .075, .034, .042, m)
    zu = {'offen': (1, 1, 1, 1), 'zwei': (1, 1, .3, .3), 'faust': (.3, .3, .3, .3), 'eins': (1, .3, .3, .3)}[art]
    for i, l in enumerate(zu):
        a = p + u * .085 + q * (.034 - .023 * i); w = (u + q * (.2 - .15 * i)).normalized()
        kapsel(a, a + w * .088 * l * (1, 1.08, 1, .8)[i], .0125, .0105, m)
    d = p + u * .03 + q * .035; kapsel(d, d + (u * .7 + q * .75).normalized() * .07, .015, .012, m)
def mensch(x, y, haltung):
    m = stoff(y); g = random.uniform(.94, 1.07); n = random.uniform(-.05, .05)
    H = lambda a, z: (x + a * g + n * z, y, z * g)
    kapsel(H(0, -.6), H(0, .95), .21 * g, .17 * g, m); kapsel(H(0, .95), H(0, 1.3), .17 * g, .19 * g, m); kapsel(H(-.15, 1.38), H(.15, 1.38), .085 * g, .085 * g, m); kapsel(H(0, 1.4), H(0, 1.55), .06 * g, .055 * g, m)
    kugel(H(0, 1.66), .105 * g, m, 1.22)
    if random.random() < .5:  # lange Haare oder Kappe
        kapsel(H(0, 1.7), H(-.09, 1.36), .115 * g, .035 * g, m); kapsel(H(0, 1.7), H(.09, 1.36), .115 * g, .035 * g, m)
    for seite in (-1, 1):
        if haltung < 2 and seite != (1 if haltung else -1): continue
        eb = H(seite * random.uniform(.24, .36), random.uniform(1.55, 1.75)); ha = H(seite * random.uniform(.12, .42), random.uniform(1.98, 2.2))
        kapsel(H(seite * .18, 1.38), eb, .055 * g, .045 * g, m); kapsel(eb, ha, .043 * g, .03 * g, m)
        hand(ha, Vector(ha) - Vector(eb), -seite, m, random.choice(['offen', 'offen', 'offen', 'zwei', 'faust', 'eins']))
for reihe in range(11):
    y = 2.6 + reihe * 1.15 + reihe ** 1.6 * .32; halb = 1.0 + y * .42; x = -halb + random.uniform(0, .5)
    while x < halb:
        mensch(x, y + random.uniform(-.2, .2), random.choice([0, 1, 2, 2, 2, 3 if reihe else 2]) if random.random() < .86 else -9)
        x += random.uniform(.55, .8)
for name, (e, f) in sammlung.items():
    d = bpy.data.meshes.new(name); d.from_pydata(e, [], f); d.materials.append(bpy.data.materials[name])
    bpy.context.collection.objects.link(bpy.data.objects.new(name, d))
kamera((0, -1.4, 1.62), (0, 20, 5.4), 30, schaerfe=6.2, blende=1.6)
rendern(os.path.join(ziel, 'menge.png'))
