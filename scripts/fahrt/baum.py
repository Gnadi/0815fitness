"""Blätterzweige als Bild für die Bäume der 3D-Fahrt: baum.py <ordner mit baum.gltf> <ausgabe.png>

Modell: „Tree Small 02“ von Poly Haven (CC0). Gerendert werden vier Ausschnitte der Krone, daraus baut der Browser ganze Kronen.
"""
import math
import sys

import bpy
import numpy as np

import auto
from auto import V

sc = auto.leer()
bpy.ops.import_scene.gltf(filepath=f'{sys.argv[1]}/baum.gltf')
teile = [o for o in sc.objects if o.type == 'MESH']
bpy.context.view_layer.update()
print([(o.name, len(o.data.polygons), [m.name for m in o.data.materials]) for o in teile])
ecken = np.array([o.matrix_world @ V(e) for o in teile for e in o.bound_box])
lo, hi = ecken.min(0), ecken.max(0)
print('MASSE', lo, hi)
w = bpy.data.worlds.new('w')
sc.world = w
w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1)
w.node_tree.nodes['Background'].inputs[1].default_value = 1.0
r = sc.render
r.engine, r.film_transparent, r.image_settings.color_mode = 'CYCLES', True, 'RGBA'
r.threads_mode, r.threads = 'FIXED', 2
r.resolution_x = r.resolution_y = 512
sc.cycles.samples, sc.cycles.use_denoising, sc.view_settings.view_transform = 24, False, 'Standard'
k = bpy.data.cameras.new('k')
k.type = 'ORTHO'
o = bpy.data.objects.new('k', k)
sc.collection.objects.link(o)
sc.camera = o
gross = (hi - lo).max()
mitte = (lo + hi) / 2
for i, (seite, hoch, teil) in enumerate(((0, .62, .34), (1.6, .72, .34), (3.1, .60, .34), (4.7, .78, .30))):
    ort = V((mitte[0], mitte[1], lo[2] + (hi[2] - lo[2]) * hoch))
    weg = V((math.cos(seite), math.sin(seite), .1)).normalized()
    # Nur eine dünne Scheibe der Krone, damit zwischen den Blättern Himmel bleibt
    o.location, o.rotation_euler = ort + weg * gross, (-weg).to_track_quat('-Z', 'Y').to_euler()
    k.ortho_scale = gross * teil
    k.clip_start, k.clip_end = gross * .72, gross * .90
    r.filepath = f'{sys.argv[2]}_{i}.png'
    bpy.ops.render.render(write_still=True)
