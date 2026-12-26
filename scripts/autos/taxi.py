"""Rendert den Blick vom Fahrersitz für die Demo: taxi.py <arbeitsordner> <ausgabeordner> [Breite] [Proben] [Zustand …]

Zustände: ruhe, gelb (es läutet), tuer (Innenlicht), gast (Fahrgast im Rückspiegel). Die Scheibe bleibt durchsichtig, dahinter läuft die Straße.
Vorbild ist ein echtes Taxi, Herstellerzeichen werden verdeckt. Wo das Handy sitzt, landet als Anteil des Bildes in lage.json.
Mit NUR_SPIEGEL=1 entsteht nur der Rückspiegel, der Rest bleibt leer. So lässt er sich schnell ausprobieren.
"""
import json
import math
import os
import sys

import bpy
import mathutils as mu
from bpy_extras.object_utils import world_to_camera_view

V = mu.Vector
HIER = os.path.dirname(os.path.abspath(__file__))
AUGE, BLICK, WINKEL, FORMAT = V((-.25, .25, 1.16)), V((.60, .125, .985)), 55, 3 / 2
HANDY, HANDY_BREITE = V((.33, .05, .955)), .105


def leer():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    return bpy.context.scene


def hole_auto(form, arbeit):
    """Lädt ein Automodell, dreht es nach +X und stellt es in echter Größe auf den Boden."""
    angabe = json.load(open(f'{HIER}/modelle.json'))[form]
    vorher = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=f"{arbeit}/{angabe['quelle']['uid']}.glb")
    neu = [o for o in bpy.data.objects if o not in vorher]
    teile = [o for o in neu if o.type == 'MESH']
    for o in teile:
        welt = o.matrix_world.copy()
        o.parent = None
        o.matrix_world = welt
    for o in neu:
        if o.type != 'MESH':
            bpy.data.objects.remove(o, do_unlink=True)
    dreh = mu.Matrix.Rotation(math.radians(angabe['dreh']), 4, 'Z')
    for o in teile:
        o.matrix_world = dreh @ o.matrix_world
    bpy.context.view_layer.update()
    ecken = [o.matrix_world @ V(e) for o in teile for e in o.bound_box]
    lo, hi = [[f(p[i] for p in ecken) for i in range(3)] for f in (min, max)]
    passt = mu.Matrix.Scale(angabe['laenge'] / (hi[0] - lo[0]), 4) @ mu.Matrix.Translation((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2]))
    for o in teile:
        o.matrix_world = passt @ o.matrix_world
    return teile


def himmel(sc, arbeit, kraft, saettigung=1.0, dreh=0):
    welt = bpy.data.worlds.new('himmel')
    sc.world = welt
    welt.use_nodes = True
    n, l = welt.node_tree.nodes, welt.node_tree.links
    bild = n.new('ShaderNodeTexEnvironment')
    bild.image = bpy.data.images.load(f'{arbeit}/himmel.hdr')
    lage = n.new('ShaderNodeMapping')
    lage.inputs['Rotation'].default_value[2] = math.radians(dreh)
    l.new(n.new('ShaderNodeTexCoord').outputs['Generated'], lage.inputs['Vector'])
    l.new(lage.outputs[0], bild.inputs['Vector'])
    farbe = n.new('ShaderNodeHueSaturation')
    farbe.inputs['Saturation'].default_value = saettigung
    l.new(bild.outputs[0], farbe.inputs['Color'])
    l.new(farbe.outputs[0], n['Background'].inputs[0])
    n['Background'].inputs[1].default_value = kraft


def kamera(sc, breite):
    k = bpy.data.cameras.new('auge')
    o = bpy.data.objects.new('auge', k)
    sc.collection.objects.link(o)
    sc.camera = o
    o.location = AUGE
    o.rotation_euler = (BLICK - AUGE).to_track_quat('-Z', 'Y').to_euler()
    k.sensor_fit = 'VERTICAL'
    k.angle = math.radians(WINKEL)
    k.clip_start = .02
    r = sc.render
    r.engine = 'CYCLES'
    r.resolution_x, r.resolution_y = breite, round(breite / FORMAT)
    r.threads_mode, r.threads = 'FIXED', int(os.environ.get('KERNE', 4))
    sc.cycles.use_denoising = True
    sc.view_settings.view_transform = 'Standard'
    return o


def stoff(name, farbe, rau=.5, metall=0.0, leuchtet=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    e = m.node_tree.nodes['Principled BSDF'].inputs
    e['Base Color'].default_value = (*farbe, 1)
    e['Roughness'].default_value = rau
    e['Metallic'].default_value = metall
    if leuchtet:
        e['Emission Color'].default_value = (*farbe, 1)
        e['Emission Strength'].default_value = leuchtet
    return m


def quader(ort, groesse, dreh, m, rund=.004):
    bpy.ops.mesh.primitive_cube_add(size=1, location=ort)
    o = bpy.context.object
    o.scale = groesse
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.rotation_mode, o.rotation_quaternion = 'QUATERNION', dreh
    o.data.materials.append(m)
    if rund:
        kante = o.modifiers.new('rund', 'BEVEL')
        kante.width, kante.segments = rund, 5
    return o


def toene(teile):
    """Schwarzes Leder statt braunem, dunkles Holz bleibt. Scheiben werden durchsichtig, der Spiegel spiegelt wirklich."""
    for m in {s.material for o in teile for s in o.material_slots if s.material}:
        name = m.name.lower()
        m.use_nodes = True
        nt = m.node_tree
        if 'glass' in name and 'light' not in name:
            nt.nodes.clear()
            klar, aus = nt.nodes.new('ShaderNodeBsdfTransparent'), nt.nodes.new('ShaderNodeOutputMaterial')
            nt.links.new(klar.outputs[0], aus.inputs[0])
        elif 'leather' in name:
            ein = nt.nodes['Principled BSDF'].inputs['Base Color']
            if ein.links:
                von = ein.links[0].from_socket
                grau = nt.nodes.new('ShaderNodeHueSaturation')
                grau.inputs['Saturation'].default_value, grau.inputs['Value'].default_value = .18, .55
                nt.links.new(von, grau.inputs['Color'])
                nt.links.new(grau.outputs[0], ein)
            else:
                ein.default_value = (.03, .03, .032, 1)


def spiegel(teile):
    """Das Glas im Rückspiegel spiegelt wirklich und zeigt auf die Rückbank. Verstellt wird nur die Richtung der Spiegelung, das Glas bleibt im Rahmen."""
    mitte, ziel = V((.366, .019, 1.238)), V((-1.0, -.30, 1.05))
    n = ((AUGE - mitte).normalized() + (ziel - mitte).normalized()).normalized()
    m = bpy.data.materials.new('spiegelglas')
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    glanz, richtung, aus = nt.nodes.new('ShaderNodeBsdfAnisotropic'), nt.nodes.new('ShaderNodeCombineXYZ'), nt.nodes.new('ShaderNodeOutputMaterial')
    glanz.inputs['Color'].default_value, glanz.inputs['Roughness'].default_value = (.80, .82, .85, 1), .055
    for i in range(3):
        richtung.inputs[i].default_value = n[i]
    nt.links.new(richtung.outputs[0], glanz.inputs['Normal'])
    nt.links.new(glanz.outputs[0], aus.inputs[0])
    blick = (AUGE - mitte).normalized()
    for o in teile:
        treffer = [f for f in o.data.polygons
                   if abs((c := o.matrix_world @ f.center).x - mitte.x) < .06 and abs(c.y - mitte.y) < .15 and abs(c.z - mitte.z) < .05
                   and (o.matrix_world.to_3x3() @ f.normal).normalized().dot(blick) > .8]
        if treffer:
            print('SPIEGEL', o.name, len(treffer), round(sum(f.area for f in treffer), 4))
            o.data.materials.append(m)
            for f in treffer:
                f.material_index = len(o.data.materials) - 1


def neutrale_nabe():
    """Verdeckt das Zeichen des Herstellers am Lenkrad."""
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.040, location=(.476, .361, .880), segments=64, ring_count=32)
    o = bpy.context.object
    o.scale, o.rotation_euler = (.36, 1.12, 1), (0, math.radians(26), 0)
    o.data.materials.append(stoff('nabe', (.018, .018, .02), .45))
    bpy.ops.object.shade_smooth()


def halterung(sc, auge):
    """Schwarzer Rahmen mit Arm. Den Bildschirm selbst legt der Browser darüber."""
    r = (AUGE - HANDY).normalized()
    hoch = (V((0, 0, 1)) - r * r.z).normalized()
    quer = hoch.cross(r)
    dreh = mu.Matrix((r, quer, hoch)).transposed().to_quaternion()
    b, h = HANDY_BREITE, HANDY_BREITE * 2
    schwarz = stoff('halter', (.012, .012, .013), .35)
    quader(HANDY - r * .006, (.010, b, h), dreh, schwarz, .0048)
    for seite in (-1, 1):
        quader(HANDY + quer * seite * (b / 2 + .004) - r * .004 - hoch * .02, (.022, .008, .05), dreh, schwarz, .003)
    quader(HANDY - r * .022 - hoch * .02, (.02, b * .72, .06), dreh, schwarz)
    von, nach = HANDY - r * .03 - hoch * .03, V((.70, HANDY.y, .87))
    quader((von + nach) / 2, ((nach - von).length, .018, .018), (nach - von).to_track_quat('X', 'Z'), schwarz)
    schein = bpy.data.lights.new('schein', 'AREA')
    schein.shape, schein.size, schein.size_y, schein.color, schein.energy = 'RECTANGLE', b, h, (1, .62, .04), 0
    o = bpy.data.objects.new('schein', schein)
    sc.collection.objects.link(o)
    o.location, o.rotation_euler, o.visible_camera, o.visible_glossy = HANDY + r * .006, r.to_track_quat('-Z', 'Y').to_euler(), False, False
    ecken = [world_to_camera_view(sc, auge, HANDY + quer * y * b / 2 + hoch * z * h / 2) for y, z in ((-1, 1), (1, 1), (1, -1), (-1, -1))]
    return schein, [[round(e.x, 4), round(1 - e.y, 4)] for e in ecken]


def figur():
    """Ein Umriss auf der Rückbank, nur für den Rückspiegel."""
    haut, haar, jacke = stoff('haut', (.42, .25, .18)), stoff('haar', (.05, .03, .02), .8), stoff('jacke', (.10, .16, .24), .9)
    y = float(os.environ.get('GAST_Y', '-.30'))
    teile = []
    for ort, gr, m in (((-.98, y, 1.10), (.085, .075, .115), haut), ((-1.00, y, 1.165), (.098, .094, .085), haar), ((-1.02, y, .80), (.13, .23, .23), jacke), ((-1.0, y, .98), (.05, .05, .07), haut), ((-.905, y - .03, 1.115), (.012, .017, .010), haar), ((-.905, y + .03, 1.115), (.012, .017, .010), haar), ((-.897, y, 1.065), (.012, .024, .006), stoff('mund', (.22, .08, .07)))):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=1, location=ort, segments=48, ring_count=24)
        o = bpy.context.object
        o.scale = gr
        o.data.materials.append(m)
        bpy.ops.object.shade_smooth()
        teile.append(o)
    return teile


def haupt():
    arbeit, ziel = sys.argv[1:3]
    breite, proben = int(sys.argv[3]) if len(sys.argv) > 3 else 1536, int(sys.argv[4]) if len(sys.argv) > 4 else 96
    zustaende = sys.argv[5:] or ['ruhe', 'gelb', 'tuer', 'gast']
    sc = leer()
    teile = hole_auto('limousine', arbeit)
    toene(teile)
    himmel(sc, arbeit, .2, .45, float(os.environ.get('DREH', 90)))
    auge = kamera(sc, breite)
    neutrale_nabe()
    spiegel(teile)
    schein, ecken = halterung(sc, auge)
    json.dump({'handy': ecken}, open(f'{ziel}/lage.json', 'w'))
    print('HANDY', ecken)
    lampe = bpy.data.lights.new('innenlicht', 'AREA')
    lampe.size, lampe.color, lampe.energy = .16, (1, .93, .84), 0
    o = bpy.data.objects.new('innenlicht', lampe)
    sc.collection.objects.link(o)
    o.location, o.visible_camera, o.visible_glossy = (.05, 0, 1.30), False, False
    gast = figur()
    hinten = bpy.data.lights.new('hinten', 'AREA')
    hinten.size, hinten.color, hinten.energy = .3, (1, .95, .9), 0
    o = bpy.data.objects.new('hinten', hinten)
    sc.collection.objects.link(o)
    o.location, o.visible_camera, o.visible_glossy = (-.62, -.05, 1.25), False, False
    o.rotation_euler = V((-.4, -.25, -.2)).to_track_quat('-Z', 'Y').to_euler()
    zurueck = bpy.data.lights.new('widerschein', 'AREA')
    zurueck.size, zurueck.color, zurueck.energy = .5, (1, .62, .04), 0
    o = bpy.data.objects.new('widerschein', zurueck)
    sc.collection.objects.link(o)
    o.location, o.visible_camera, o.visible_glossy = (-.35, .1, 1.2), False, False
    o.rotation_euler = V((1, -.1, -.35)).to_track_quat('-Z', 'Y').to_euler()
    sc.cycles.samples = proben
    sc.render.film_transparent = True
    sc.render.image_settings.color_mode = 'RGBA'
    sc.view_settings.exposure = 1.0
    if os.environ.get('NUR_SPIEGEL'):
        r = sc.render
        r.use_border, r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = True, .49, .81, .73, .91
    for z in zustaende:
        schein.energy = 9.0 if z == 'gelb' else 0
        zurueck.energy = 2.6 if z == 'gelb' else 0
        lampe.energy = 2.2 if z == 'tuer' else 0
        hinten.energy = .45 if z == 'gast' else 0
        for t in gast:
            t.hide_render = z != 'gast'
        sc.render.filepath = f'{ziel}/{z}.png'
        bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    haupt()
