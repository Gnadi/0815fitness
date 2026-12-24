#!/usr/bin/env bash
# Baut die Automodelle in src/autos/ neu: scripts/autos/alle.sh [Arbeitsordner]. Dauert auf vier Kernen rund zehn Minuten.
# Braucht Python 3.13 mit: pip install bpy scikit-image scipy pillow fonttools brotli
set -euo pipefail
hier="$(cd "$(dirname "$0")" && pwd)"
wurzel="$(cd "$hier/../.." && pwd)"
arbeit="${1:-$(mktemp -d)}"
py="${PYTHON:-python3}"
cd "$arbeit"
"$py" - "$wurzel/node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2" <<'PY'
import sys
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
f = instantiateVariableFont(TTFont(sys.argv[1]), {'wdth': 112, 'wght': 850}); f.flavor = None; f.save('archivo.ttf')
PY
pids=()
for form in limousine kombi van suv; do
  ("$py" "$hier/modell.py" "$form" && "$py" "$hier/bild.py" "$form" 880 40 0a 1a 0n 1n) & pids+=($!)
done
for p in "${pids[@]}"; do wait "$p"; done
"$py" "$hier/misch.py" "$wurzel/src/autos"
