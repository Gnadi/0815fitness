"""Das Taxi für die 3D-Fahrt in Blender: laden, umfärben, Zeichen verdecken, Handyhalterung bauen. Benutzt von kabine.py und stadt.py."""
import json
import math
import os

import bpy
import mathutils as mu

V = mu.Vector
HIER = os.path.dirname(os.path.abspath(__file__))
# Augen des Fahrers und Mitte des Handys. Das Auto schaut nach +X, links ist +Y. Dieselben Werte stehen in src/demo/fahrt/fahrt.ts
AUGE = V((-.25, .25, 1.16))
HANDY, HANDY_BREITE = V((.33, .05, .955)), .105
_leuchtet = []


def leer():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    return bpy.context.scene


def hole_auto(form, arbeit):
    """Lädt ein Automodell, dreht es nach +X und stellt es in echter Größe auf den Boden."""
    angabe = json.load(open(f'{HIER}/../autos/modelle.json'))[form]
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


def instrumente(teile):
    """Tacho, Tasten und Klimaanzeige leuchten mit ihrer eigenen Aufschrift."""
    for m in {s.material for o in teile for s in o.material_slots if s.material and 'gauges' in s.material.name.lower()}:
        e = m.node_tree.nodes['Principled BSDF'].inputs
        if e['Base Color'].links:
            m.node_tree.links.new(e['Base Color'].links[0].from_socket, e['Emission Color'])
        e['Emission Strength'].default_value = .16
        _leuchtet.append(e['Emission Strength'])


def instrumente_aus():
    for e in _leuchtet:
        e.default_value = 0


def neutrale_nabe():
    """Verdeckt das Zeichen des Herstellers am Lenkrad."""
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.040, location=(.476, .361, .880), segments=64, ring_count=32)
    o = bpy.context.object
    o.scale, o.rotation_euler = (.36, 1.12, 1), (0, math.radians(26), 0)
    o.data.materials.append(stoff('nabe', (.018, .018, .02), .45))
    bpy.ops.object.shade_smooth()


def halterung(sc):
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
    return schein
