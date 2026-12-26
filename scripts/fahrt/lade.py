"""Lädt, was die 3D-Fahrt braucht: lade.py <ordner>. Automodelle holt scripts/autos/lade.py. Lizenzen stehen in docs/QUELLEN.md."""
import json
import os
import sys
import urllib.request

ZIEL = sys.argv[1]
POLY = 'https://dl.polyhaven.org/file/ph-assets'
ROCKETBOX = 'https://huggingface.co/datasets/codepawl/rocketbox-{}-glb/resolve/main/engine/{}/{}.glb'
STOFFE = ['asphalt_02', 'plastered_wall_04', 'cobblestone_pavement', 'precast_stone_paving', 'clay_roof_tiles_02', 'concrete_pavement']
FIGUREN = ['female-adult-09', 'male-adult-03', 'female-adult-07', 'male-adult-12', 'business-male-04']
BEWEGUNGEN = ['f-wave-01', 'f-idle-waiting-01', 'f-sit-chair-idle-look-around', 'm-idle-waiting-01', 'm-cell-phone-textmessage', 'f-cell-phone-textmessage', 'm-gestic-talk-neutral-01']


def hole(adresse, datei):
    if os.path.exists(datei):
        return
    os.makedirs(os.path.dirname(datei), exist_ok=True)
    with urllib.request.urlopen(urllib.request.Request(adresse, headers={'User-Agent': 'taksi-demo/1.0'}), timeout=180) as q, open(datei + '.teil', 'wb') as z:
        z.write(q.read())
    os.replace(datei + '.teil', datei)
    print(datei, os.path.getsize(datei))


hole(f'{POLY}/HDRIs/hdr/2k/belfast_sunset_puresky_2k.hdr', f'{ZIEL}/fahrt/arbeit/himmel.hdr')
for s in STOFFE:
    for art in ('diff', 'nor_gl', 'rough'):
        hole(f'{POLY}/Textures/jpg/1k/{s}/{s}_{art}_1k.jpg', f'{ZIEL}/fahrt/tex/{s}_{art}.jpg')
for f in FIGUREN:
    hole(ROCKETBOX.format('avatars', f, f), f'{ZIEL}/fahrt/leute/{f}.glb')
for b in BEWEGUNGEN:
    hole(ROCKETBOX.format('motions', b, b), f'{ZIEL}/fahrt/leute/{b}.glb')
hole('https://api.polyhaven.com/files/tree_small_02', f'{ZIEL}/fahrt/baum/dateien.json')
g = json.load(open(f'{ZIEL}/fahrt/baum/dateien.json'))['gltf']['1k']['gltf']
hole(g['url'], f'{ZIEL}/fahrt/baum/baum.gltf')
for name, v in g['include'].items():
    if '..' not in name and not name.startswith('/'):
        hole(v['url'], f'{ZIEL}/fahrt/baum/{name}')
