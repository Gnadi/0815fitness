"""Hilfen für die Plakatmotive. Gerendert wird mit dem Python-Modul bpy (Blender), siehe README in diesem Ordner."""
import bpy, math, sys

def leer(b=1000, h=1414, proben=96, durchsichtig=False):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.cycles.samples = proben
    s.cycles.use_denoising = True
    s.render.resolution_x, s.render.resolution_y = b, h
    s.render.film_transparent = durchsichtig
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGBA' if durchsichtig else 'RGB'
    s.view_settings.view_transform = 'Standard'
    s.world = bpy.data.worlds.new('Welt')
    s.world.use_nodes = True
    return s

def farbe(hexwert):
    """Hex nach linear"""
    c = [int(hexwert[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (1,)

def kamera(ort, ziel, brennweite, schaerfe=None, blende=2.0):
    from mathutils import Vector
    k = bpy.data.objects.new('Kamera', bpy.data.cameras.new('Kamera'))
    bpy.context.collection.objects.link(k)
    k.location = ort
    k.rotation_euler = (Vector(ziel) - Vector(ort)).to_track_quat('-Z', 'Y').to_euler()
    k.data.lens = brennweite
    k.data.sensor_fit = 'VERTICAL'
    if schaerfe:
        k.data.dof.use_dof = True
        k.data.dof.focus_distance = schaerfe
        k.data.dof.aperture_fstop = blende
    bpy.context.scene.camera = k
    return k

def verlauf(baum, stufen):
    r = baum.nodes.new('ShaderNodeValToRGB')
    r.color_ramp.interpolation = 'EASE'
    for i, (p, c) in enumerate(stufen):
        e = r.color_ramp.elements[i] if i < 2 else r.color_ramp.elements.new(p)
        e.position = p
        e.color = farbe(c)
    return r

def rendern(ziel):
    bpy.context.scene.render.filepath = ziel
    bpy.ops.render.render(write_still=True)

argumente = lambda: sys.argv[1:]
