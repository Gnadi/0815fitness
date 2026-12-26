"""Baut den Innenraum für die 3D-Fahrt: kabine.py <arbeitsordner> <ausgabeordner> <teil …>

Teile: form (sichtbare Flächen und Spiegel als npz), vorn/rund (Rundumbilder vom Auge aus), lenkrad, spiegel. Dahinter eine Lichtquelle, z. B. vorn:grund
Das Auge des Fahrers bewegt sich kaum. Deshalb reicht ein Rundumbild von dort als Oberfläche: Im Browser wird es auf die echte Form
geworfen, und man kann sich frei umschauen. Jede Lichtquelle bekommt ein eigenes Bild, gemischt wird im Browser.
Vorbild ist ein echtes Taxi, Herstellerzeichen werden verdeckt.
"""
import math
import os
import sys

import bpy
import mathutils as mu
import numpy as np
from mathutils.bvhtree import BVHTree

import auto
from auto import AUGE, HANDY, HANDY_BREITE, V, quader, stoff

# Längen- und Breitengrade der Rundumbilder, dazu die Größe in Pixeln für das Grundbild. Lichtbilder sind halb so groß.
BILDER = {'vorn': (-65, 65, -70, 40, 2400, 2032), 'rund': (-180, 180, -90, 90, 2880, 1440), 'lenkrad': (-32, 24, -46, -4, 1056, 792)}
LICHT = {
    'innen': dict(ort=(.05, 0, 1.30), nach=(.05, 0, 0), gross=.16, kraft=2.2),
    'handy': None,
    'gegen': dict(ort=(13, 4.2, .9), nach=(0, 0, 1), gross=.5, kraft=900),
    'laterne_vorn': dict(ort=(7.5, -4, 6.2), nach=(0, 0, 1), gross=1.6, kraft=1900),
    'laterne_seite': dict(ort=(.4, -4.6, 6.0), nach=(0, 0, 1), gross=1.6, kraft=1500),
    'laterne_hinten': dict(ort=(-7, -4, 6.2), nach=(0, 0, 1), gross=1.6, kraft=1900),
}
LENKRAD = V((.476, .361, .880))
GESTE = V((-.2, .30, 1.15))
# Mitte des Glases und Punkt, der darin zu sehen sein soll. Die Spiegel sind für den Fahrer eingestellt.
SPIEGEL = {
    'innen': (V((.367, .022, 1.235)), V((-3.0, -.42, 1.02)), .13, .05, 'Body_mat_inside_panel'),
    'links': (V((.597, .966, 1.018)), V((-12, 2.6, .7)), .10, .058, 'DoorFL_mat_chrome'),
    'rechts': (V((.597, -.966, 1.018)), V((-12, -2.9, .7)), .10, .058, 'DoorFR_mat_chrome'),
}


def spiegelflaeche(teile, mitte, weit, hoch, stoffname):
    """Die flachen Glasflächen rund um `mitte`, die zum Fahrer zeigen."""
    blick = (AUGE - mitte).normalized()
    raus = {}
    for o in (t for t in teile if stoffname in t.name):
        rot = o.matrix_world.to_3x3()
        treffer = [f.index for f in o.data.polygons
                   if abs((c := o.matrix_world @ f.center).x - mitte.x) < .09 and abs(c.y - mitte.y) < weit + .02 and abs(c.z - mitte.z) < hoch + .02
                   and (rot @ f.normal).normalized().dot(blick) > .78]
        if treffer:
            raus[o.name] = treffer
    return raus


def dreiecke(o):
    me = o.data
    me.calc_loop_triangles()
    p = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get('co', p)
    m = np.array(o.matrix_world)
    p = p.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3]
    i = np.empty(len(me.loop_triangles) * 3, np.int32)
    me.loop_triangles.foreach_get('vertices', i)
    f = np.empty(len(me.loop_triangles), np.int32)
    me.loop_triangles.foreach_get('polygon_index', f)
    return p, i.reshape(-1, 3), f


def ausduennen(p, i, anteil, name):
    """Verschweißt gleiche Punkte und nimmt Dreiecke heraus, die man nicht vermisst."""
    _, erste, neu = np.unique(np.round(p * 5e3).astype(np.int64), axis=0, return_index=True, return_inverse=True)
    i = neu.ravel()[i]
    i = i[(i[:, 0] != i[:, 1]) & (i[:, 1] != i[:, 2]) & (i[:, 0] != i[:, 2])]
    me = bpy.data.meshes.new(name)
    me.from_pydata(p[erste].tolist(), [], i.tolist())
    me.validate()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    if anteil < 1:
        d = o.modifiers.new('duenn', 'DECIMATE')
        d.ratio = anteil
    fertig = o.evaluated_get(bpy.context.evaluated_depsgraph_get())
    me2 = bpy.data.meshes.new_from_object(fertig)
    o.data = me2
    q, j, _ = dreiecke(o)
    bpy.data.objects.remove(o)
    return q, j


def form(teile, rad, glas, ziel):
    """Behält nur, was man vom Fahrersitz aus sehen kann, auch wenn der Kopf ein wenig wandert."""
    alle = [(o, *dreiecke(o)) for o in teile if o not in rad and o not in glas]
    p, i, von = [], [], []
    n = 0
    for k, (o, a, b, f) in enumerate(alle):
        p.append(a), i.append(b + n), von.append(np.full(len(b), k))
        n += len(a)
    p, i = np.concatenate(p), np.concatenate(i)
    baum = BVHTree.FromPolygons(p.tolist(), i.tolist())
    sieht = np.zeros(len(i), bool)
    for dx, dy, dz in ((0, 0, 0), (.05, 0, .01), (-.03, .05, 0), (-.03, -.05, 0), (0, 0, .04), (0, 0, -.04)):
        von_wo = AUGE + V((dx, dy, dz))
        for th in np.arange(-88, 89, .5):
            for ph in np.arange(-180, 180, .5 / max(.05, math.cos(math.radians(th)))):
                a, b = math.radians(ph), math.radians(th)
                t = baum.ray_cast(von_wo, V((math.cos(b) * math.cos(a), math.cos(b) * math.sin(a), math.sin(b))), 4)[2]
                if t is not None:
                    sieht[t] = True
    # Nachbarn dazu, damit an den Rändern keine Löcher bleiben
    ort = np.unique(np.round(p * 5e3).astype(np.int64), axis=0, return_inverse=True)[1].ravel()[i]
    for _ in range(2):
        punkte = np.zeros(ort.max() + 1, bool)
        punkte[ort[sieht].ravel()] = True
        sieht |= punkte[ort].any(1) & (np.linalg.norm(p[i].mean(1) - np.array(AUGE), axis=1) < 2.4)
    print('SICHTBAR', sieht.sum(), 'von', len(i))
    q, j = ausduennen(p, i[sieht], min(1, 42000 / sieht.sum()), 'kabine')
    rp, ri, n = [], [], 0
    for o in rad:
        a, b, _ = dreiecke(o)
        rp.append(a), ri.append(b + n)
        n += len(a)
    rq, rj = ausduennen(np.concatenate(rp), np.concatenate(ri), .8, 'lenkrad')
    print('KABINE', len(j), 'LENKRAD', len(rj))
    np.savez(f'{ziel}/kabine.npz', punkte=q, dreiecke=j, rad_punkte=rq, rad_dreiecke=rj)


def panorama(sc, name, halb):
    l0, l1, b0, b1, w, h = BILDER[name]
    k = bpy.data.cameras.new('rund')
    k.type, k.panorama_type = 'PANO', 'EQUIRECTANGULAR'
    k.longitude_min, k.longitude_max, k.latitude_min, k.latitude_max = [math.radians(x) for x in (l0, l1, b0, b1)]
    k.clip_start = .02
    o = bpy.data.objects.new('rund', k)
    sc.collection.objects.link(o)
    sc.camera, o.location, o.rotation_euler = o, AUGE, (math.pi / 2, 0, -math.pi / 2)
    sc.render.resolution_x, sc.render.resolution_y = (w // 2, h // 2) if halb else (w, h)


def spiegelbild(sc, name):
    """Kamera am gespiegelten Auge, blickt durch das Glas nach hinten."""
    mitte, ziel, weit, hoch, _ = SPIEGEL[name]
    n = ((AUGE - mitte).normalized() + (ziel - mitte).normalized()).normalized()
    auge = AUGE - 2 * (AUGE - mitte).dot(n) * n
    k = bpy.data.cameras.new('sp')
    o = bpy.data.objects.new('sp', k)
    sc.collection.objects.link(o)
    sc.camera, o.location = o, auge
    o.rotation_euler = (mitte - auge).to_track_quat('-Z', 'Y').to_euler()
    weg = (mitte - auge).length
    k.sensor_fit, k.angle, k.clip_start = 'HORIZONTAL', 2 * math.atan((weit + .02) / weg), weg + .06
    sc.render.resolution_x, sc.render.resolution_y = 640, round(640 * (hoch + .02) / (weit + .02))
    return auge, n


def haupt():
    arbeit, ziel = sys.argv[1:3]
    sc = auto.leer()
    teile = auto.hole_auto('limousine', arbeit)
    auto.toene(teile)
    auto.instrumente(teile)
    auto.himmel(sc, arbeit, .26, .55, 150)
    vorher = set(sc.collection.objects)
    auto.neutrale_nabe()
    nabe = [o for o in sc.collection.objects if o not in vorher]
    rad = [o for o in teile if 'SteeringWheel' in o.name] + nabe
    schein = auto.halterung(sc)
    halter = [o for o in sc.collection.objects if o.type == 'MESH' and o not in vorher and o not in nabe]
    glas = [o for o in teile if 'mat_glass' in o.name]
    dunkel = stoff('spiegelglas', (.01, .01, .012), .3)
    scheiben = {}
    for name, (mitte, _, weit, hoch, stoffname) in SPIEGEL.items():
        scheiben[name] = spiegelflaeche(teile, mitte, weit, hoch, stoffname)
        print('GLAS', name, {k: len(v) for k, v in scheiben[name].items()})
        for on, fl in scheiben[name].items():
            o = bpy.data.objects[on]
            o.data.materials.append(dunkel)
            for f in fl:
                o.data.polygons[f].material_index = len(o.data.materials) - 1
    r = sc.render
    r.engine, r.film_transparent, r.image_settings.color_mode = 'CYCLES', True, 'RGBA'
    r.threads_mode, r.threads = 'FIXED', int(os.environ.get('KERNE', 4))
    sc.cycles.use_denoising, sc.view_settings.view_transform, sc.cycles.max_bounces = True, 'Standard', 6
    proben = int(os.environ.get('PROBEN', 40))
    klein = float(os.environ.get('KLEIN', 1))
    for was in sys.argv[3:]:
        teil, _, licht = was.partition(':')
        if teil == 'form':
            aus = {}
            for name, d in scheiben.items():
                p, i, n = [], [], 0
                for on, fl in d.items():
                    a, b, f = dreiecke(bpy.data.objects[on])
                    b = b[np.isin(f, fl)]
                    p.append(a), i.append(b + n)
                    n += len(a)
                p, i = ausduennen(np.concatenate(p), np.concatenate(i), 1, name) if p else (np.zeros((0, 3)), np.zeros((0, 3), int))
                genutzt = np.unique(i)
                neu = np.zeros(len(p), int)
                neu[genutzt] = np.arange(len(genutzt))
                aus[name + '_punkte'], aus[name + '_dreiecke'] = p[genutzt], neu[i]
                print('SPIEGELFORM', name, len(genutzt), p[genutzt].min(0).round(3), p[genutzt].max(0).round(3))
            np.savez(f'{ziel}/spiegel.npz', **aus)
            form(teile + halter, rad, glas, ziel)
            continue
        quelle = None
        halb = licht != 'grund'
        if halb:
            sc.world.node_tree.nodes['Background'].inputs[1].default_value = 0
            auto.instrumente_aus()
            if licht == 'handy':
                schein.color, schein.energy = (1, 1, 1), 9
            else:
                a = LICHT[licht]
                l = bpy.data.lights.new(licht, 'AREA')
                l.size, l.energy = a['gross'], a['kraft']
                quelle = bpy.data.objects.new(licht, l)
                sc.collection.objects.link(quelle)
                quelle.location, quelle.visible_camera, quelle.visible_glossy = a['ort'], False, False
                quelle.rotation_euler = (V(a['nach']) - V(a['ort'])).to_track_quat('-Z', 'Y').to_euler()
        if teil in SPIEGEL:
            spiegelbild(sc, teil)
            for o in teile + nabe + halter:
                o.visible_camera = True
        else:
            panorama(sc, teil, halb)
            for o in teile + nabe + halter:
                o.visible_camera = (o in rad) if teil == 'lenkrad' else o not in rad
        r.resolution_percentage = round(100 * klein)
        sc.cycles.samples = proben if not halb else round(proben * 1.4)
        # Mehr Belichtung im Grundbild, weil acht Bit im Dunkeln sonst Stufen zeigen. Der Browser rechnet das zurück.
        sc.view_settings.exposure = 1.6 if not halb else 0
        r.filepath = f'{ziel}/{teil}_{licht}.png'
        bpy.ops.render.render(write_still=True)
        print('FERTIG', was, flush=True)
        if quelle:
            bpy.data.objects.remove(quelle)
        schein.energy = 0


if __name__ == '__main__':
    haupt()
