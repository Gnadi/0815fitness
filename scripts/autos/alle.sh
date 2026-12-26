#!/usr/bin/env bash
# Baut die Automodelle in src/autos/ und die Formen zum Drehen in src/start/formen/ neu: scripts/autos/alle.sh [Arbeitsordner] [Modell …]. Alle elf dauern auf vier Kernen rund eineinhalb Stunden.
# Braucht Python 3.13 mit: pip install bpy scipy pillow fonttools brotli. Bei PYTHON=… den ganzen Pfad angeben.
set -euo pipefail
hier="$(cd "$(dirname "$0")" && pwd)"
wurzel="$(cd "$hier/../.." && pwd)"
arbeit="$(realpath "${1:-$(mktemp -d)}")"; shift || true
py="${PYTHON:-python3}"
mkdir -p "$arbeit/roh" "$wurzel/src/autos"
"$py" "$hier/lade.py" "$arbeit"
"$py" - "$wurzel/node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2" "$arbeit/archivo.ttf" <<'PY'
import sys
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
f = instantiateVariableFont(TTFont(sys.argv[1]), {'wdth': 112, 'wght': 850}); f.flavor = None; f.save(sys.argv[2])
PY
modelle=("$@"); [ $# -gt 0 ] || mapfile -t modelle < <("$py" -c "import json,sys; print(*json.load(open(sys.argv[1])), sep='\n')" "$hier/modelle.json")
bilder=(maske:0); for licht in abend front schild gelb; do for lack in 0 1 m0 m1; do bilder+=("$licht:$lack"); done; done
export MODELLE="$arbeit" KERNE=2
printf '%s\n' "${modelle[@]}" | xargs -P 2 -I{} "$py" "$hier/studio.py" {} 1120 30 "$arbeit/roh" "${bilder[@]}"
"$py" "$hier/misch.py" "$arbeit/roh" "$wurzel/src/autos" "$@"
printf '%s\n' "${modelle[@]}" | xargs -P 2 -I{} "$py" "$hier/drehen.py" "$arbeit" "$wurzel/src/start/formen" {}
