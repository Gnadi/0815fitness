#!/usr/bin/env bash
# Baut den Blick aus dem Taxi in src/demo/taxi/ neu: scripts/autos/taxi.sh [Arbeitsordner]. Dauert auf vier Kernen rund eine Stunde.
# Braucht dasselbe Python wie alle.sh und ffmpeg mit libx264 und libvpx-vp9.
set -euo pipefail
hier="$(cd "$(dirname "$0")" && pwd)"
ziel="$(cd "$hier/../.." && pwd)/src/demo/taxi"
arbeit="$(realpath "${1:-$(mktemp -d)}")"
py="${PYTHON:-python3}"
mkdir -p "$arbeit/innen" "$arbeit/halt" "$arbeit/film" "$ziel"
"$py" "$hier/lade.py" "$arbeit"
"$py" "$hier/taxi.py" "$arbeit" "$arbeit/innen" 1536 40
"$py" "$hier/strasse.py" "$arbeit" "$arbeit/halt" 1536 40 halt
"$py" "$hier/strasse.py" "$arbeit" "$arbeit/film" 960 9
"$py" - "$arbeit" "$ziel" <<'PY'
import shutil, sys
from PIL import Image
von, nach = sys.argv[1:]
for datei, groesse, guete in [(f'innen/{n}', (1536, 1024), 58) for n in ('ruhe', 'gelb', 'tuer', 'gast')] + [(f'halt/{n}', (1536, 512), 50) for n in ('standplatz', 'abholung', 'ziel')] + [('film/000', (960, 320), 50)]:
    bild = Image.open(f'{von}/{datei}.png')
    name = 'fahrt' if datei.startswith('film') else datei.split('/')[1]
    (bild if datei.startswith('innen') else bild.convert('RGB')).resize(groesse, 1).save(f'{nach}/{name}.avif', quality=guete, speed=3)
shutil.copy(f'{von}/innen/lage.json', f'{nach}/lage.json')
PY
film=(-v error -y -framerate 24 -i "$arbeit/film/%03d.png" -pix_fmt yuv420p -an)
ffmpeg "${film[@]}" -c:v libx264 -profile:v main -preset veryslow -crf 27 -movflags +faststart "$ziel/fahrt.mp4"
ffmpeg "${film[@]}" -c:v libvpx-vp9 -b:v 0 -crf 38 -row-mt 1 "$ziel/fahrt.webm"
