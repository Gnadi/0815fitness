#!/usr/bin/env bash
# Baut alles für die 3D-Fahrt in src/demo/fahrt/daten/ und die Standbilder in src/demo/taxi/ neu: scripts/fahrt/fahrt.sh [Arbeitsordner]
# Dauert auf vier Kernen rund zwei Stunden, das meiste davon rechnet das Licht. Braucht dasselbe Python wie scripts/autos/alle.sh und Playwright.
set -euo pipefail
hier="$(cd "$(dirname "$0")" && pwd)"
wurzel="$(cd "$hier/../.." && pwd)"
arbeit="$(realpath "${1:-$(mktemp -d)}")"
py="${PYTHON:-python3}"
fahrt="$arbeit/fahrt"
roh="$fahrt/roh"
mkdir -p "$roh" "$fahrt/arbeit"
"$py" "$wurzel/scripts/autos/lade.py" "$arbeit"
"$py" "$hier/lade.py" "$arbeit"
ln -sf "$arbeit"/*.glb "$fahrt/arbeit/"
"$py" - "$wurzel/node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2" "$fahrt/arbeit/archivo.ttf" <<'PY'
import sys
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
f = instantiateVariableFont(TTFont(sys.argv[1]), {'wdth': 112, 'wght': 850}); f.flavor = None; f.save(sys.argv[2])
PY
"$py" "$hier/aufstellung.py"
"$py" "$hier/leute.py" "$fahrt/leute" "$roh"
"$py" "$hier/baum.py" "$fahrt/baum" "$roh/zweig"
"$py" "$hier/autos.py" "$fahrt/arbeit" "$roh"
"$py" "$hier/laeden.py" "$roh"
"$py" "$hier/stadt.py" "$fahrt/arbeit" "$roh" bauen
"$py" "$hier/stadt.py" "$fahrt/arbeit" "$roh" backen 4096 24
"$py" "$hier/kabine.py" "$fahrt/arbeit" "$roh" form
"$py" "$hier/kabine.py" "$fahrt/arbeit" "$roh" vorn:grund rund:grund lenkrad:grund innen:grund innen:innen
for licht in innen handy gegen laterne_vorn laterne_seite laterne_hinten; do "$py" "$hier/kabine.py" "$fahrt/arbeit" "$roh" "vorn:$licht" "rund:$licht" "lenkrad:$licht"; done
"$py" "$hier/packen.py" "$roh" "$fahrt" "$wurzel/src/demo/fahrt/daten"
cd "$wurzel"
npx vite --port 5199 --strictPort & server=$!
trap 'kill $server' EXIT
sleep 3
node "$hier/standbilder.mjs" "$roh"
"$py" "$hier/packen.py" "$roh" "$fahrt" "$wurzel/src/demo/taxi" standbilder
