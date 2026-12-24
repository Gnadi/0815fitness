"""Rendert ein Modell aus modell.py mit Blender. Lack schwarz und hell getrennt, misch.py macht daraus jede Farbe."""
import bpy, os, sys, math, numpy as np
from mathutils import Vector
from modell import AUTOS
# python bild.py <modell> <breite> <proben> <variante …>, Variante = Lack 0|1 + Schild a|n, z. B. 1a
name,breite,proben,varianten=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4:]
LACK={'0':.02,'1':.80}
a=AUTOS[name]; d=np.load(f'{name}.npz'); bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
def netz(nm,v,f,glatt=True):
    m=bpy.data.meshes.new(nm); m.from_pydata(v.tolist() if hasattr(v,'tolist') else v,[],f.tolist() if hasattr(f,'tolist') else f); m.update()
    if glatt: m.polygons.foreach_set('use_smooth',[True]*len(m.polygons))
    o=bpy.data.objects.new(nm,m); sc.collection.objects.link(o); return o
def stoff(nm,farbe,rauh=.4,metall=0,klar=0,leucht=None,staerke=0):
    m=bpy.data.materials.new(nm); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*farbe,1); b.inputs['Roughness'].default_value=rauh; b.inputs['Metallic'].default_value=metall
    b.inputs['Coat Weight'].default_value=klar; b.inputs['Coat Roughness'].default_value=.04
    if leucht: b.inputs['Emission Color'].default_value=(*leucht,1); b.inputs['Emission Strength'].default_value=staerke
    return m
k=netz('karosserie',d['v'],d['f'][:,::-1])
for q in ('glas','rand','fuge','licht','led','chrom','matt','rueck'):
    k.data.attributes.new(q,'FLOAT','POINT').data.foreach_set('value',d[q].astype(np.float32))
m=bpy.data.materials.new('auto'); m.use_nodes=True; nt=m.node_tree; N=nt.nodes; aus_n=N['Material Output']; N.remove(N['Principled BSDF'])
def bsdf(farbe,rauh,metall=0,klar=0,leucht=None,staerke=0):
    b=N.new('ShaderNodeBsdfPrincipled'); b.inputs['Base Color'].default_value=(*farbe,1); b.inputs['Roughness'].default_value=rauh; b.inputs['Metallic'].default_value=metall; b.inputs['Coat Weight'].default_value=klar; b.inputs['Coat Roughness'].default_value=.03
    if leucht: b.inputs['Emission Color'].default_value=(*leucht,1); b.inputs['Emission Strength'].default_value=staerke
    return b
lackstoff=bsdf((.5,)*3,.42,0,1); akt=lackstoff.outputs[0]
for q,b in [('fuge',bsdf((.004,)*3,.8)),('matt',bsdf((.012,.013,.014),.55)),('chrom',bsdf((.75,.76,.78),.18,1)),('rand',bsdf((.006,)*3,.22,0,.6)),('glas',bsdf((.012,.017,.022),.03,0,1)),
            ('rueck',bsdf((.35,.01,.01),.2,0,1,(1,.03,.02),.25)),('licht',bsdf((.10,.11,.125),.08,0,1)),('led',bsdf((.9,.95,1),.2,0,0,(.92,.96,1),2.2))]:
    at=N.new('ShaderNodeAttribute'); at.attribute_name=q; mr=N.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value=-.0015; mr.inputs['From Max'].default_value=.0015
    nt.links.new(at.outputs['Fac'],mr.inputs['Value']); mx=N.new('ShaderNodeMixShader'); nt.links.new(mr.outputs[0],mx.inputs[0]); nt.links.new(akt,mx.inputs[1]); nt.links.new(b.outputs[0],mx.inputs[2]); akt=mx.outputs[0]
nt.links.new(akt,aus_n.inputs['Surface']); k.data.materials.append(m)
# Räder
reifen,felge,dunkel=stoff('reifen',(.012,)*3,.75),stoff('felge',(.55,.56,.58),.28,1),stoff('dunkel',(.008,)*3,.6)
def dreh(nm,prof,mat,n=96):
    v=[(p*math.cos(t),y,p*math.sin(t)) for t in np.linspace(0,2*math.pi,n,endpoint=False) for p,y in prof]; q=len(prof)
    f=[(i*q+j,((i+1)%n)*q+j,((i+1)%n)*q+j+1,i*q+j+1) for i in range(n) for j in range(q-1)]
    o=netz(nm,np.array(v),np.array(f)); o.data.materials.append(mat); return o
r=a['r']; teile=[]
for xq in a['achsen']:
    for s in (-1,1):
        y0=a['W']-.018
        ob=[dreh('r',[(r*.70,-.02),(r*.72,0),(r*.80,.012),(r*.93,.004),(r*.985,-.02),(r,-.05),(r,-.20)],reifen),
            dreh('h',[(r*.70,-.015),(r*.715,.004),(r*.68,.006),(r*.655,-.012),(r*.64,-.05)],felge), dreh('s',[(.001,-.075),(r*.70,-.075)],dunkel), dreh('n',[(.001,.0),(.030,.0),(.036,-.03)],felge,32)]
        sp=[]; fl=[]
        for i in range(5):
            for vz in (-1,1):
                w=2*math.pi*i/5+.3; w0,w1=w+vz*.10,w+vz*.24
                e=[(.055,w+vz*.05,-.012),(r*.67,w1,-.010)]
                for tiefe in (0,-.035):
                    for (p,t,y) in e:
                        for b in (-1,1):
                            br=(.030 if p<.1 else .026)*b/p; sp.append((p*math.cos(t+br*.5),y+tiefe,p*math.sin(t+br*.5)))
                g=len(sp)-8; fl+=[(g,g+1,g+3,g+2),(g,g+2,g+6,g+4),(g+1,g+5,g+7,g+3),(g+4,g+6,g+7,g+5)]
        so=netz('sp',np.array(sp),np.array(fl),False); so.data.materials.append(felge); ob.append(so)
        for o in ob:
            o.location=(xq,s*y0,r); o.scale=(1,s,1)
def kasten(nm,gr,ort,mat,rund=.02,dreh=(0,0,0)):
    bpy.ops.mesh.primitive_cube_add(size=1,location=ort,rotation=dreh); o=bpy.context.object; o.scale=gr; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    b=o.modifiers.new('b','BEVEL'); b.width=rund; b.segments=5; o.data.materials.append(mat); bpy.ops.object.shade_smooth(); return o
# Kennzeichen vorn, blank
sx=float(d['spitze']); kasten('kz',(.012,.50,.115),(sx+.012,0,.40),stoff('kz',(.85,.85,.85),.4),.004)
for dz in (-.054,.054): kasten('kr',(.014,.50,.010),(sx+.0125,0,.40+dz),stoff('kr',(.5,.01,.01),.4),.002)
# Dachschild: quer am Dach, Schrift nach vorn und hinten. Etwas größer als echt, es ist die Marke.
gelb=(.30,.15,0)
sm=stoff('schild',gelb,.35,0,.4,(1,.50,0),1)
xs=(a['dach'][0]*.35+a['dach'][1]*.65); xs=max(xs,1.9); zd=np.interp(xs,*zip(*[(p[0],p[1]) for p in a['oben']])); 
bw,bh,bt=.86,.235,.20
v=[]
for z,b,t in ((0,1,1),(1,.90,.62)):
    for sxx,sy in ((-1,-1),(1,-1),(1,1),(-1,1)): v.append((sxx*bt/2*t,sy*bw/2*b,z*bh))
o=netz('schild',np.array(v),[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]); bm=o.modifiers.new('b','BEVEL'); bm.width=.035; bm.segments=6; o.data.materials.append(sm); z0=zd+.02; o.location=(xs,0,z0)
fuss=kasten('fuss',(.15,.70,.05),(xs,0,zd+.0),dunkel,.02)
fo=bpy.data.fonts.load('archivo.ttf'); neig=math.atan((bt*.38/2)/bh)
for s in (1,-1):
    c=bpy.data.curves.new('t','FONT'); c.body='taksi'; c.font=fo; c.size=.265; c.align_x='CENTER'; c.align_y='CENTER'; c.extrude=.003; c.space_character=.95
    t=bpy.data.objects.new('t',c); sc.collection.objects.link(t); c.materials.append(stoff('schrift',(.01,.01,.012),.5))
    t.rotation_euler=(math.pi/2-neig,0,s*math.pi/2); t.location=(xs+s*(bt/2-math.tan(neig)*bh*.46+.004),0,z0+bh*.47)
# Boden fängt nur den Schatten
bpy.ops.mesh.primitive_plane_add(size=40); b=bpy.context.object; b.is_shadow_catcher=True
# Studio
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; n=w.node_tree.nodes; l=w.node_tree.links
tc,sep,ramp=n.new('ShaderNodeTexCoord'),n.new('ShaderNodeSeparateXYZ'),n.new('ShaderNodeValToRGB'); l.new(tc.outputs['Generated'],sep.inputs[0]); l.new(sep.outputs['Z'],ramp.inputs[0]); l.new(ramp.outputs[0],n['Background'].inputs[0])
e=ramp.color_ramp; e.elements[0].position=.0; e.elements[0].color=(.30,.31,.33,1); e.elements[1].position=1; e.elements[1].color=(.75,.78,.82,1)
for p,c in ((.03,.95),(.10,.42),(.45,.30)): q=e.elements.new(p); q.color=(c,c,c*1.02,1)
n['Background'].inputs[1].default_value=.75
cx=a['L']/2
def flaeche(ort,gr,st,ziel):
    li=bpy.data.lights.new('l','AREA'); li.shape='RECTANGLE'; li.size,li.size_y=gr; li.energy=st; o=bpy.data.objects.new('l',li); sc.collection.objects.link(o); o.location=ort; o.rotation_euler=(Vector(ziel)-Vector(ort)).to_track_quat('-Z','Y').to_euler()
flaeche((cx,-.6,5.5),(6.5,1.6),420,(cx,0,0)); flaeche((cx+1,-7,3.4),(8,1.2),330,(cx,0,.7)); flaeche((cx+7,-1.5,2.6),(3,1.5),160,(cx+1,0,.7))
c=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',c); sc.collection.objects.link(co); sc.camera=co
az,el,ab=math.radians(50),math.radians(11),15; z=(cx-.03,0,.80)
co.location=(z[0]+ab*math.cos(el)*math.cos(az),z[1]-ab*math.cos(el)*math.sin(az),z[2]+ab*math.sin(el)); co.rotation_euler=(Vector(z)-co.location).to_track_quat('-Z','Y').to_euler()
c.type='PERSP'; c.sensor_width=36; c.lens=36*ab/5.6
sc.render.engine='CYCLES'; sc.cycles.samples=proben; sc.cycles.use_denoising=True; sc.render.film_transparent=True; sc.render.resolution_x=breite; sc.render.resolution_y=breite//2; sc.render.image_settings.file_format='OPEN_EXR'; sc.render.image_settings.color_depth='16'; sc.render.image_settings.color_mode='RGBA'
sc.view_settings.view_transform='Standard'; sc.render.threads_mode='AUTO'; sc.cycles.max_bounces=6
sb=sm.node_tree.nodes['Principled BSDF']; aus={}
for va in varianten:
    q=LACK[va[0]]; lackstoff.inputs['Base Color'].default_value=(q,q,q,1); an=va[1]=='a'
    sb.inputs['Base Color'].default_value=(*(gelb if an else (.62,.60,.54)),1); sb.inputs['Emission Strength'].default_value=1.05 if an else 0
    sc.render.filepath=f'{os.getcwd()}/r_{name}_{va}.exr'; bpy.ops.render.render(write_still=True)
    im=bpy.data.images.load(sc.render.filepath); px=np.empty(im.size[0]*im.size[1]*4,np.float32); im.pixels.foreach_get(px); np.save(f'r_{name}_{va}.npy',px.reshape(im.size[1],im.size[0],4)[::-1])
