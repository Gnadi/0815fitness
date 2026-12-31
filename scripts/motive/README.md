# Motive für die Plakate

Alle Motive sind selbst gebaut. `chrom.py`, `tor.py` und `crowd.py` rendern mit Blender (Python-Modul `bpy`), `faerben.py` macht daraus die Farbvarianten
und die Bilder für den Stil Aura. Fertige Dateien liegen in `src/plakat/motive/`.

```bash
python3 -m venv .venv && .venv/bin/pip install bpy numpy pillow
sh alle.sh        # dauert ein paar Minuten
```
