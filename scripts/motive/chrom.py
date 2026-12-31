"""Ein verdrehter Körper aus flüssigem Chrom vor durchsichtigem Grund. Aufruf: chrom.py <farbe 0..2> <ziel.png> [proben]"""
import bpy, math
from mathutils import Vector, noise
from gemeinsam import *

nr, ziel, *rest = argumente()
PALETTEN = [  # Licht, das sich im Chrom spiegelt: hell, Grundfarbe, Gegenfarbe, dunkel
    ('#ffffff', '#ff3d8b', '#5a2bff', '#12041f'),
    ('#ffffff', '#c8ff2e', '#00a37a', '#04130c'),
    ('#ffffff', '#ff5a1f', '#ffd23d', '#1c0503'),
]
hell, grund, gegen, dunkel = PALETTEN[int(nr)]
s = leer(1100, 1100, int(rest[0]) if rest else 160, True)

# Torusknoten, dessen Dicke sich entlang der Bahn stark ändert: dicke Tropfen, spitze Enden.
P, Q, N, M = 2, 3, 900, 64
ecken, flaechen = [], []
def bahn(t):
    r = 1.05 + .42 * math.cos(Q * t)
    return Vector((r * math.cos(P * t), r * math.sin(P * t) * 1.28, .62 * math.sin(Q * t)))
for i in range(N):
    t = 2 * math.pi * i / N
    p, v = bahn(t), (bahn(t + .001) - bahn(t - .001)).normalized()
    a = v.cross(Vector((.3, .2, 1))).normalized(); b = v.cross(a)
    d = .1 + .3 * (.5 + .5 * math.sin(3 * t + .8)) ** 2.2 + .07 * noise.noise(p * 1.7)
    for j in range(M):
        w = 2 * math.pi * j / M
        o = a * math.cos(w) * 1.25 + b * math.sin(w)
        q = p + o * d
        ecken.append(q + o * .025 * noise.noise(q * 1.6 + Vector((3, 1, 7))))
for i in range(N):
    for j in range(M):
        flaechen.append((i * M + j, i * M + (j + 1) % M, ((i + 1) % N) * M + (j + 1) % M, ((i + 1) % N) * M + j))
netz = bpy.data.meshes.new('Knoten'); netz.from_pydata(ecken, [], flaechen)
for f in netz.polygons: f.use_smooth = True
o = bpy.data.objects.new('Knoten', netz); bpy.context.collection.objects.link(o)
o.rotation_euler = (.35, -.3, .35)

m = bpy.data.materials.new('Chrom'); m.use_nodes = True
n = m.node_tree.nodes['Principled BSDF']
n.inputs['Metallic'].default_value = 1; n.inputs['Roughness'].default_value = .035; n.inputs['Base Color'].default_value = (.95, .95, .97, 1)
netz.materials.append(m)

# Umgebung wie ein Fotostudio: waagrechte Lichtbänder mit harten Kanten ergeben die typischen Chromlinien.
b = s.world.node_tree; bg = b.nodes['Background']
koord = b.nodes.new('ShaderNodeTexCoord'); rausch = b.nodes.new('ShaderNodeTexNoise'); rausch.inputs['Scale'].default_value = 1.3
trenn = b.nodes.new('ShaderNodeSeparateXYZ'); summe = b.nodes.new('ShaderNodeMath'); mal = b.nodes.new('ShaderNodeMath'); mal.operation = 'MULTIPLY'; mal.inputs[1].default_value = .55
b.links.new(koord.outputs['Generated'], rausch.inputs['Vector']); b.links.new(koord.outputs['Generated'], trenn.inputs[0])
b.links.new(rausch.outputs[0], mal.inputs[0]); b.links.new(trenn.outputs['Y'], summe.inputs[0]); b.links.new(mal.outputs[0], summe.inputs[1])
v = verlauf(b, [(0, dunkel), (.99, hell)]); v.color_ramp.interpolation = 'LINEAR'
for p, c in [(.12, dunkel), (.2, grund), (.32, gegen), (.36, dunkel), (.42, dunkel), (.45, hell), (.52, hell), (.56, grund), (.68, dunkel), (.74, gegen), (.8, hell)]:
    e = v.color_ramp.elements.new(p); e.color = farbe(c)
masst = b.nodes.new('ShaderNodeMapRange'); masst.inputs['From Min'].default_value = -.75; masst.inputs['From Max'].default_value = 1.3
b.links.new(summe.outputs[0], masst.inputs[0]); b.links.new(masst.outputs[0], v.inputs[0]); b.links.new(v.outputs[0], bg.inputs[0])
bg.inputs[1].default_value = 1.15

kamera((0, 0, 12), (0, 0, 0), 62)
rendern(ziel)
