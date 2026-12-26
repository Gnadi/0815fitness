"""Rendert die Straße hinter der Scheibe als nahtlose Schleife: strasse.py <arbeitsordner> <ausgabeordner> [Breite] [Proben] [von] [bis]
               strasse.py <arbeitsordner> <ausgabeordner> [Breite] [Proben] halt

Dieselbe Kamera wie taxi.py. Alles wiederholt sich nach LAENGE Metern, deshalb schließt das letzte Bild ans erste an.
`halt` rendert drei Bilder am Straßenrand: am Standplatz hinter einem anderen Taxi, bei der Abholung und am Ziel.
Die Straße ist erfunden. Laternen leuchten weiß, denn Gelb gehört bei taksi dem Licht der App.
"""
import math
import random
import sys

import bpy
import mathutils as mu

import taxi
from taxi import V, stoff

LAENGE, BILDER, BILDRATE = 48.0, 96, 24
SPUR = -1.75                       # Mitte der eigenen Fahrspur
RAND = 5.6                         # Bordstein, dazwischen parken Autos
HAUS = 8.4                         # Hausfront


def kiste(x, y, z, bx, by, bz, m):
    """Quader mit der Unterkante auf z, die Mitte bei x und y."""
    return taxi.quader((x, y, z + bz / 2), (bx, by, bz), mu.Quaternion(), m, 0)


def auslage(name, farbe, kraft):
    """Beleuchtetes Fenster, hinter dem etwas steht: oben hell, unten Umrisse."""
    m = stoff(name, farbe, .2)
    n, l = m.node_tree.nodes, m.node_tree.links
    lage, rauschen, mal = n.new('ShaderNodeTexCoord'), n.new('ShaderNodeTexNoise'), n.new('ShaderNodeMath')
    rauschen.inputs['Scale'].default_value = 1.6
    l.new(lage.outputs['Object'], rauschen.inputs['Vector'])
    grau, misch = n.new('ShaderNodeRGBToBW'), n.new('ShaderNodeMapRange')
    l.new(rauschen.outputs['Color'], grau.inputs[0])
    l.new(grau.outputs[0], misch.inputs['Value'])
    misch.inputs['From Min'].default_value, misch.inputs['From Max'].default_value, misch.inputs['To Min'].default_value = .32, .68, .25
    mal.operation, mal.inputs[1].default_value = 'MULTIPLY', kraft
    l.new(misch.outputs[0], mal.inputs[0])
    l.new(mal.outputs[0], n['Principled BSDF'].inputs['Emission Strength'])
    n['Principled BSDF'].inputs['Emission Color'].default_value = (*farbe, 1)
    n['Principled BSDF'].inputs['Base Color'].default_value = (.03, .03, .035, 1)
    return m


def haus(x, seite, breite, geschosse, farbe, w, fenster, warm, kalt, dunkel, rahmen, sockel):
    hoch = 4.0 + geschosse * 3.3
    wand = stoff(f'putz{x}{seite}', farbe, .9)
    y = seite * HAUS
    kiste(x, y + seite * 4, 0, breite, 8, hoch, wand)
    kiste(x, y - seite * .02, 0, breite, .10, .7, sockel)
    kiste(x, y - seite * .14, hoch - .35, breite, .5, .35, rahmen)
    kiste(x, y - seite * .06, 3.75, breite, .22, .18, rahmen)
    achsen = max(3, round(breite / 2.6))
    schritt = breite / achsen
    for a in range(achsen):
        fx = x - breite / 2 + schritt * (a + .5)
        # Erdgeschoss: Auslagen und Türen
        hell = w.random() < .6
        kiste(fx, y - seite * .03, .55 if a % 3 else .05, schritt * .74, .10, 2.7 if a % 3 else 3.1, (warm if w.random() < .5 else kalt) if hell else dunkel)
        for g in range(geschosse):
            z = 4.7 + g * 3.3
            kiste(fx, y - seite * .03, z - .12, 1.36, .12, 2.10, rahmen)
            licht = w.random()
            kiste(fx, y - seite * .05, z, 1.08, .14, 1.84, warm if licht < .26 else kalt if licht < .34 else fenster)
            kiste(fx, y - seite * .07, z + 1.2, 1.08, .14, .07, rahmen)
            kiste(fx, y - seite * .07, z, .06, .14, 1.84, rahmen)


def laterne(x, seite, mast, kopf):
    y = seite * (RAND + .5)
    bpy.ops.mesh.primitive_cylinder_add(radius=.06, depth=6.4, location=(x, y, 3.2))
    bpy.context.object.data.materials.append(mast)
    kiste(x, y - seite * .8, 6.35, .08, 1.6, .08, mast)
    kiste(x, y - seite * 1.5, 6.27, .26, .55, .07, kopf)
    l = bpy.data.lights.new('laterne', 'SPOT')
    l.energy, l.color, l.spot_size, l.shadow_soft_size = 170, (1, .96, .91), 2.5, .2
    o = bpy.data.objects.new('laterne', l)
    bpy.context.scene.collection.objects.link(o)
    o.location = (x, y - seite * 1.5, 6.2)


def baum(x, seite, stamm, laub, w):
    y = seite * (RAND + 1.1)
    bpy.ops.mesh.primitive_cylinder_add(radius=.11, depth=2.6, location=(x, y, 1.3))
    bpy.context.object.data.materials.append(stamm)
    for _ in range(14):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=5, radius=w.uniform(.45, .8), location=(x + w.uniform(-.8, .8), y + w.uniform(-.7, .7), w.uniform(2.9, 4.6)))
        o = bpy.context.object
        o.data.materials.append(laub)
        t = bpy.data.textures.new('laub', 'CLOUDS')
        t.noise_scale = .16
        r = o.modifiers.new('laub', 'DISPLACE')
        r.texture, r.strength = t, .7


def lack(teile, farbe, stoffe):
    """Färbt das Auto. Chrom bekommt dieselbe Farbe, damit keine Herstellerzeichen auffallen."""
    for m in {s.material for o in teile for s in o.material_slots if s.material}:
        name = m.name.lower()
        m.use_nodes = True
        e = m.node_tree.nodes.get('Principled BSDF')
        if ('glass' in name and 'light' not in name) or '.004' in name:
            m.node_tree.nodes.clear()
            g, aus = m.node_tree.nodes.new('ShaderNodeBsdfPrincipled'), m.node_tree.nodes.new('ShaderNodeOutputMaterial')
            g.inputs['Base Color'].default_value, g.inputs['Roughness'].default_value = (.02, .022, .025, 1), .08
            m.node_tree.links.new(g.outputs[0], aus.inputs[0])
        elif e and any(k in name for k in stoffe):
            for l in list(e.inputs['Base Color'].links):
                m.node_tree.links.remove(l)
            e.inputs['Base Color'].default_value = (*farbe, 1)
            e.inputs['Roughness'].default_value, e.inputs['Metallic'].default_value = .3, 0


def abschnitt(arbeit):
    """Ein Stück Straße von LAENGE Metern, das sich nahtlos wiederholt."""
    w = random.Random(7)
    asphalt, weiss = stoff('asphalt', (.035, .037, .042), .38), stoff('weiss', (.62, .62, .60), .7)
    gehsteig, stein = stoff('gehsteig', (.17, .165, .16), .85), stoff('stein', (.30, .29, .28), .8)
    fenster, dunkel = stoff('fenster', (.03, .04, .055), .12), stoff('auslage', (.035, .035, .04), .15)
    warm, kalt = auslage('warm', (1, .70, .48), .5), auslage('kalt', (.72, .84, 1), .34)
    rahmen, sockel = stoff('rahmen', (.60, .58, .55), .8), stoff('sockel', (.13, .125, .12), .9)
    mast, kopf = stoff('mast', (.03, .035, .04), .4, .6), stoff('kopf', (1, .97, .93), leuchtet=9)
    stamm, laub = stoff('stamm', (.07, .05, .035), .9), stoff('laub', (.022, .04, .018), .95)
    m = LAENGE / 2
    kiste(m, 0, -.2, LAENGE, RAND * 2, .2, asphalt)
    for s in (-1, 1):
        kiste(m, s * (RAND + 1.7), -.2, LAENGE, 3.4, .33, gehsteig)
        kiste(m, s * (RAND + .08), -.2, LAENGE, .16, .345, stein)
        kiste(m, s * 3.45, .001, LAENGE, .10, .004, weiss)
    for i in range(8):
        kiste(i * 6 + 1.5, 0, .001, 3, .13, .004, weiss)
    putz = [(.44, .42, .40), (.34, .39, .43), (.50, .48, .47), (.42, .31, .28), (.36, .41, .38), (.52, .49, .46), (.33, .34, .37), (.46, .38, .36)]
    for s in (-1, 1):
        x = 0
        for k, b in enumerate((13, 11, 14, 10) if s > 0 else (10, 15, 12, 11)):
            haus(x + b / 2, s, b, w.choice((2, 3, 3, 4)), putz[(k + (4 if s > 0 else 0)) % 8], w, fenster, warm, kalt, dunkel, rahmen, sockel)
            x += b
    for x, s in ((6, 1), (18, -1), (30, 1), (42, -1)):
        laterne(x, s, mast, kopf)
    for x, s in ((12, -1), (36, -1), (18, 1), (42, 1)):
        baum(x, s, stamm, laub, w)
    # Jedes Modell wird nur einmal geladen, die zweite Aufstellung teilt sich die Daten.
    for form, farbe, stoffe, plaetze in (('kombi', (.04, .06, .10), ('.002',), ((9, -1), (14, 1))), ('limousine', (.42, .43, .45), ('body', 'chrome'), ((25, -1), (37, 1)))):
        teile = taxi.hole_auto(form, arbeit)
        lack(teile, farbe, stoffe)
        mitte = [o.matrix_world.copy() for o in teile]
        for i, (x, s) in enumerate(plaetze):
            lage = mu.Matrix.Translation((x, s * 4.5, 0)) @ mu.Matrix.Rotation(0 if s < 0 else math.pi, 4, 'Z')
            for o, m0 in zip(teile, mitte):
                if i:
                    o = o.copy()
                    bpy.context.scene.collection.objects.link(o)
                o.matrix_world = lage @ m0


def vordertaxi(arbeit):
    """Ein Taxi, das am Standplatz vor einem wartet. Das gelbe Schild heißt auch hier: frei."""
    vorher = set(bpy.data.objects)
    teile = taxi.hole_auto('limousine', arbeit)
    lack(teile, (.03, .03, .035), ('body', 'chrome'))
    for o in teile:
        o.matrix_world = mu.Matrix.Translation((36.6, -4.5, 0)) @ o.matrix_world
    bpy.context.view_layer.update()
    dach = max((o.matrix_world @ V(e)).z for o in teile for e in o.bound_box)
    taxi.quader((36.2, -4.5, dach + .06), (.14, .42, .13), mu.Quaternion(), stoff('dachschild', (1, .60, .02), leuchtet=1.6), .02)
    schrift = bpy.data.curves.new('taxi', 'FONT')
    schrift.body, schrift.size, schrift.align_x, schrift.align_y, schrift.offset = 'TAXI', .125, 'CENTER', 'CENTER', .003
    o = bpy.data.objects.new('taxi', schrift)
    bpy.context.scene.collection.objects.link(o)
    o.location, o.rotation_euler = (36.2 - .074, -4.5, dach + .06), (math.pi / 2, 0, -math.pi / 2)
    o.data.materials.append(stoff('schrift', (.01, .01, .01)))
    return [o for o in bpy.data.objects if o not in vorher]


def haupt():
    arbeit, ziel = sys.argv[1:3]
    halt = sys.argv[5:] == ['halt']
    breite, proben, von, bis = [int(sys.argv[i]) if len(sys.argv) > i and sys.argv[i].isdigit() else n for i, n in ((3, 1536), (4, 24), (5, 0), (6, BILDER))]
    sc = taxi.leer()
    abschnitt(arbeit)
    stueck = bpy.data.collections.new('stueck')
    for o in list(sc.collection.objects):
        sc.collection.objects.unlink(o)
        stueck.objects.link(o)
    for k in range(-1, 6):
        e = bpy.data.objects.new(f'stueck{k}', None)
        e.instance_type, e.instance_collection, e.location = 'COLLECTION', stueck, (k * LAENGE, 0, 0)
        sc.collection.objects.link(e)
    taxi.himmel(sc, arbeit, .30, .7, 0)
    auge = taxi.kamera(sc, breite)
    auge.location = taxi.AUGE + V((0, SPUR, 0))
    start = auge.location.copy()
    # Nur der Teil hinter der Scheibe
    r = sc.render
    r.use_border, r.use_crop_to_border = True, True
    r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = 0, 1, .5, 1
    r.use_persistent_data, r.use_motion_blur, r.motion_blur_shutter = True, False, .5
    sc.cycles.samples, sc.cycles.max_bounces = proben, 4
    sc.view_settings.exposure = .15
    if halt:
        taxi_davor = vordertaxi(arbeit)
        # Wer am Rand steht, steht dort, wo sonst ein geparktes Auto wäre. Die Plätze liegen in Lücken.
        for name, x in (('standplatz', 28.8), ('abholung', 12.5), ('ziel', 45)):
            auge.location = taxi.AUGE + V((x, -4.5, 0))
            for o in taxi_davor:
                o.hide_render = name != 'standplatz'
            r.filepath = f'{ziel}/{name}.png'
            bpy.ops.render.render(write_still=True)
        return
    for i in range(von, bis):
        auge.location = start + V((LAENGE * i / BILDER, 0, 0))
        r.filepath = f'{ziel}/{i:03d}.png'
        bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    haupt()
