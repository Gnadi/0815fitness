"""Ein leuchtendes Tor in einer Berglandschaft am Wasser, kleine Leute gehen darauf zu. Aufruf: tor.py <farbe 0..2> <ziel.png> [proben]"""
import bpy, math, random
from mathutils import Vector, noise
from gemeinsam import *

nr, ziel, *rest = argumente()
PALETTEN = [  # Himmel unten, Mitte, oben, Berge, Torlicht, Dunst
    ('#ff9f6b', '#e0569b', '#3b2a8c', '#2a1c52', '#fff0c2', '#f08a8f'),
    ('#d9f7e8', '#5cc9d6', '#0e4f8f', '#0c3558', '#ff5c39', '#9be0dc'),
    ('#ffd8ec', '#b69bff', '#4b3fd1', '#352a86', '#eaff5e', '#d9b8f5'),
]
unten, mitte, oben, berg, licht, dunst = PALETTEN[int(nr)]
s = leer(proben=int(rest[0]) if rest else 128)
random.seed(4)

b = s.world.node_tree; bg = b.nodes['Background']
k = b.nodes.new('ShaderNodeTexCoord'); t = b.nodes.new('ShaderNodeSeparateXYZ'); v = verlauf(b, [(0, unten), (.62, oben), (.16, mitte)])
b.links.new(k.outputs['Generated'], t.inputs[0]); b.links.new(t.outputs['Z'], v.inputs[0]); b.links.new(v.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = 1

def stoff(name, grundton, rau=.9, nebel=60., strahl=0):
    """Fläche, die mit der Entfernung im Dunst verschwindet."""
    m = bpy.data.materials.new(name); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links
    p = n['Principled BSDF']; p.inputs['Base Color'].default_value = farbe(grundton); p.inputs['Roughness'].default_value = rau
    if strahl: p.inputs['Emission Color'].default_value = farbe(grundton); p.inputs['Emission Strength'].default_value = strahl
    if nebel:
        e = n.new('ShaderNodeEmission'); e.inputs[0].default_value = farbe(dunst)
        c = n.new('ShaderNodeCameraData'); r = n.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value = 14; r.inputs['From Max'].default_value = nebel; r.inputs['To Max'].default_value = .93
        x = n.new('ShaderNodeMixShader'); l.new(c.outputs['View Distance'], r.inputs[0]); l.new(r.outputs[0], x.inputs[0])
        l.new(p.outputs[0], x.inputs[1]); l.new(e.outputs[0], x.inputs[2]); l.new(x.outputs[0], n['Material Output'].inputs[0])
    return m

def netz(name, e, f, m, glatt=True):
    d = bpy.data.meshes.new(name); d.from_pydata(e, [], f); d.materials.append(m)
    for q in d.polygons: q.use_smooth = glatt
    o = bpy.data.objects.new(name, d); bpy.context.collection.objects.link(o); return o

# Drei Bergketten hintereinander, in der Mitte offen für das Tor.
for i, (y, hoch, saat) in enumerate([(30, 7, 1.3), (48, 14, 7.7), (75, 26, 3.1)]):
    B, T = 260, 60; e, f = [], []
    for a in range(B):
        x = (a / (B - 1) - .5) * (60 + i * 50)
        for c in range(T):
            q = c / (T - 1); p = Vector((x * .09 + saat, q * 1.6 + saat, saat))
            h = (.45 + .8 * noise.ridged_multi_fractal(p, .95, 2.1, 6, 1.0, 2.0, noise_basis='PERLIN_ORIGINAL') / 2.2) * hoch * .5
            offen = min(1, abs(x) / (8 + i * 9)) ** 1.3
            e.append((x, y + q * 14, max(-1, h * math.sin(q * math.pi) * (.16 + .84 * offen))))
    for a in range(B - 1):
        for c in range(T - 1): f.append((a * T + c, (a + 1) * T + c, (a + 1) * T + c + 1, a * T + c + 1))
    netz(f'Berg{i}', e, f, stoff(f'Berg{i}', berg, nebel=[62, 74, 104][i]))

# Wasser
w = netz('Wasser', [(-200, -20, 0), (200, -20, 0), (200, 200, 0), (-200, 200, 0)], [(0, 1, 2, 3)], stoff('Wasser', berg, .04, 0))
n = w.data.materials[0].node_tree; p = n.nodes['Principled BSDF']; p.inputs['Metallic'].default_value = .75; p.inputs['Base Color'].default_value = farbe('#cfd3ea')
r = n.nodes.new('ShaderNodeTexNoise'); r.inputs['Scale'].default_value = 1.1; r.inputs['Detail'].default_value = 5; u = n.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value = .07
kk = n.nodes.new('ShaderNodeTexCoord'); mm = n.nodes.new('ShaderNodeMapping'); mm.inputs['Scale'].default_value = (.5, 2.2, 1)
n.links.new(kk.outputs['Object'], mm.inputs[0]); n.links.new(mm.outputs[0], r.inputs[0]); n.links.new(r.outputs[0], u.inputs['Height']); n.links.new(u.outputs[0], p.inputs['Normal'])

# Das Tor: Rundbogen mit dickem Rahmen, innen Licht.
def bogen(rad, hoch, y, teile=64):
    return [(-rad, y, -.2)] + [(rad * math.cos(math.pi - math.pi * i / teile), y, hoch - rad + rad * math.sin(math.pi * i / teile)) for i in range(teile + 1)] + [(rad, y, -.2)]
YT = 19
innen = bogen(1.75, 6.6, YT + .25); netz('Licht', innen, [tuple(range(len(innen)))], stoff('Licht', licht, nebel=0, strahl=2.6), False)
a, c, a2, c2 = bogen(1.75, 6.6, YT - .5), bogen(2.15, 7.05, YT - .5), bogen(1.75, 6.6, YT + .6), bogen(2.15, 7.05, YT + .6)
L = len(a); f = []
for i in range(L - 1):
    f += [(i, i + 1, L + i + 1, L + i), (i, 2 * L + i, 2 * L + i + 1, i + 1), (L + i, L + i + 1, 3 * L + i + 1, 3 * L + i)]
netz('Rahmen', a + c + a2 + c2, f, stoff('Rahmen', '#f4efff', .35, 0), False)
la = bpy.data.lights.new('Schein', 'AREA'); la.energy = 1500; la.color = farbe(licht)[:3]; la.size = 3; la.size_y = 6; la.shape = 'RECTANGLE'
lo = bpy.data.objects.new('Schein', la); lo.location = (0, YT - .7, 3.2); lo.rotation_euler = (math.radians(90), 0, 0); bpy.context.collection.objects.link(lo)

# Steg und Leute
steg = stoff('Steg', '#1b1433', .5, 0)
for i in range(46):
    y = 1.5 + i * .38
    netz('Brett', [(-.62, y, .1), (.62, y, .1), (.62, y + .31, .1), (-.62, y + .31, .1), (-.62, y, .02), (.62, y, .02)], [(0, 1, 2, 3), (4, 5, 1, 0)], steg, False)
dunkel = stoff('Leute', '#1a0f33', .8, 0)
def mensch(x, y, g, sch, arm=0, rock=0, haar=0):
    """Aus Kapseln gebaut und dann zu einem Körper verschmolzen, damit die Silhouette weich ist."""
    H = lambda *p: Vector((x + p[0] * g, y + p[1] * g, .1 + p[2] * g)); teile = []
    def kugel(p, r): bpy.ops.mesh.primitive_uv_sphere_add(radius=r * g, location=p, segments=20, ring_count=12); teile.append(bpy.context.object)
    def kapsel(p, q, r, r2=None):
        d = q - p; r2 = r2 or r
        bpy.ops.mesh.primitive_cone_add(radius1=r * g, radius2=r2 * g, depth=d.length, location=(p + q) / 2, rotation=d.to_track_quat('Z', 'Y').to_euler(), vertices=20); teile.append(bpy.context.object)
        kugel(p, r); kugel(q, r2)
    for s_ in (-1, 1):
        kapsel(H(s_ * .1, s_ * sch, .07), H(s_ * .095, s_ * sch * .3, .5), .07, .085); kapsel(H(s_ * .095, s_ * sch * .3, .5), H(s_ * .085, 0, .92), .085, .115)
        if s_ > 0 and arm: kapsel(H(.2, 0, 1.4), H(.36, 0, 1.62), .062, .05); kapsel(H(.36, 0, 1.62), H(.3, 0, 1.98), .048, .036); kugel(H(.29, 0, 2.03), .05)
        else: kapsel(H(s_ * .2, 0, 1.4), H(s_ * .275, s_ * -sch * .3, 1.14), .068, .055); kapsel(H(s_ * .275, s_ * -sch * .3, 1.14), H(s_ * .26, s_ * -sch * .9, .88), .052, .04)
    kapsel(H(0, 0, .95), H(0, 0, 1.34), .165, .175); kapsel(H(-.13, 0, 1.4), H(.13, 0, 1.4), .09); kapsel(H(0, 0, 1.42), H(0, 0, 1.58), .06)
    if rock: kapsel(H(0, 0, .74), H(0, 0, 1.05), .225, .14)
    kugel(H(0, 0, 1.68), .118); kugel(H(0, 0, 1.73), .118)
    if haar: kapsel(H(0, -.03, 1.72), H(0, -.06, 1.42), .125, .09)
    bpy.ops.object.select_all(action='DESELECT')
    for o in teile: o.select_set(True)
    bpy.context.view_layer.objects.active = teile[0]; bpy.ops.object.join(); o = bpy.context.object
    r = o.modifiers.new('eins', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = .016; r.use_smooth_shade = True
    w = o.modifiers.new('weich', 'SMOOTH'); w.iterations = 9
    o.data.materials.clear(); o.data.materials.append(dunkel)
mensch(-.34, 12.2, .92, .15, haar=1, rock=1); mensch(.3, 12.6, .98, -.14, arm=1); mensch(-.02, 16.6, .95, .12); mensch(-.42, 17.2, .9, -.1, haar=1)

sonne = bpy.data.lights.new('Sonne', 'SUN'); sonne.energy = 2.2; sonne.color = farbe(unten)[:3]; sonne.angle = .1
so = bpy.data.objects.new('Sonne', sonne); so.rotation_euler = (math.radians(62), 0, math.radians(-58)); bpy.context.collection.objects.link(so)
kamera((0, -3.2, 2.1), (0, 20, 6.9), 27)
rendern(ziel)
