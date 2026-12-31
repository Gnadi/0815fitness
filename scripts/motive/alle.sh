#!/bin/sh
# Rendert alle Motive neu. PYTHON zeigt auf ein Python mit bpy, numpy und pillow.
set -e
cd "$(dirname "$0")"
PYTHON=${PYTHON:-.venv/bin/python}
AUS=$(mktemp -d)
for i in 0 1 2; do $PYTHON tor.py $i "$AUS/t$i.png"; $PYTHON chrom.py $i "$AUS/c$i.png"; done
$PYTHON crowd.py "$AUS"
$PYTHON faerben.py "$AUS"
