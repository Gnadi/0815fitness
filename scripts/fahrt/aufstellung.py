"""Wo Autos und Bäume stehen: aufstellung.py. Schreibt aufstellung.json für stadt.py und den Browser.

Die Halteplätze stehen in src/demo/fahrt/strecke.ts. Dort bleibt vorn und hinten Platz zum Einparken und Losfahren.
"""
import json
import os

L, B, P, Q = 104.0, 76.0, 4.35, 6.5
autos = [(x, -P, 0) for x in (16, 22.5, 29, 66, 72.5, 86)] + [(x, P, 180) for x in (18, 24.6, 38, 44.5, 58, 71, 77.5, 88)]
autos += [(L - P, y, -90) for y in (-16, -22.5, -53, -59.5)] + [(L + P, y, 90) for y in (-18, -24.5, -44, -50.5, -57)]
autos += [(x, -B + P, 180) for x in (88, 81.5, 75, 45, 38.5, 25, 18.5)] + [(x, -B - P, 0) for x in (20, 33, 39.5, 52, 65, 71.5, 86)]
autos += [(P, y, 90) for y in (-60, -53.5, -23, -16.5)] + [(-P, y, -90) for y in (-18, -31, -37.5, -50, -57)]
autos += [(L + 18, P, 180), (L + 26, -P, 0), (L + 36, P, 180), (-18, P, 180), (-26, -P, 0), (L - P, -B - 18, -90), (L + P, -B - 25, 90), (-20, -B + P, 180), (-28, -B - P, 0), (P, 20, 90), (-P, 27, -90), (L + P, 19, 90), (-P, -B - 20, -90), (L + 22, -B + P, 180)]
baeume = [(x, -Q) for x in (26, 62, 80)] + [(x, Q) for x in (28, 47.5, 64, 82)] + [(L - Q, y) for y in (-24, -56)] + [(L + Q, y) for y in (-21, -38, -60)]
baeume += [(x, -B + Q) for x in (78, 42, 22)] + [(x, -B - Q) for x in (26, 46, 68)] + [(Q, y) for y in (-56, -20)] + [(-Q, y) for y in (-24, -44)] + [(L + 24, Q), (L + 33, -Q), (L - Q, -B - 24), (-24, -B + Q), (Q, 24)]
json.dump({'autos': autos, 'baeume': baeume}, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'aufstellung.json'), 'w'))
print(len(autos), 'Autos', len(baeume), 'Bäume')
