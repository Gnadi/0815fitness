"""Lädt die 3D-Modelle (CC BY, siehe docs/QUELLEN.md) und den Abendhimmel (CC0). python lade.py <Ordner>"""
import json, os, sys, urllib.request
hier=os.path.dirname(os.path.abspath(__file__)); ziel=sys.argv[1]
def hole(adresse,datei):
    if os.path.exists(datei): return
    with urllib.request.urlopen(urllib.request.Request(adresse,headers={'User-Agent':'taksi-demo/1.0'}),timeout=120) as q, open(datei+'.teil','wb') as z: z.write(q.read())
    os.replace(datei+'.teil',datei); print(datei,os.path.getsize(datei))
for a in json.load(open(f'{hier}/modelle.json')).values():
    q=a['quelle']; hole('https://huggingface.co/datasets/allenai/objaverse/resolve/main/'+q['pfad'],f"{ziel}/{q['uid']}.glb")
hole('https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/2k/neuer_zollhof_2k.hdr',f'{ziel}/himmel.hdr')
