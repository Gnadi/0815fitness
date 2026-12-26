"""Rendert ein Automodell in der Dämmerung oder im gelben Studio. python studio.py <form> <breite> <proben> <ziel> <bild …>
bild = <licht>:<lack>, licht = abend | front | schild | gelb, lack = 0 | 1 (Uni schwarz/weiß) | m0 | m1 (Metallic).
maske:0 ist das Auto ohne Straße. Daran erkennt misch.py, was beim Ausblenden der Straße voll sichtbar bleibt."""
import bpy, sys, os, json, math, numpy as np, mathutils as mu
hier=os.path.dirname(os.path.abspath(__file__)); ordner=os.environ.get('MODELLE','.'); form,breite,proben,ziel,bilder=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4],sys.argv[5:]
A=json.load(open(f'{hier}/modelle.json'))[form]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f"{ordner}/{A['quelle']['uid']}.glb"); sc=bpy.context.scene
V=mu.Vector
def loese(o):  # Lage fest einrechnen
    M=o.matrix_world.copy(); o.parent=None; o.matrix_world=M
for o in list(sc.objects):
    if o.type=='MESH': loese(o)
for o in list(sc.objects):
    if o.type!='MESH' or not len(o.data.polygons) or any(w in o.name for w in A.get('weg',[])): bpy.data.objects.remove(o,do_unlink=True)
if A.get('raum'):
    ax,ra,rb=A['raum']; bpy.context.view_layer.update()
    for o in list(sc.objects):
        if not ra<=sum((o.matrix_world@V(q))[ax] for q in o.bound_box)/8<=rb: bpy.data.objects.remove(o,do_unlink=True)
if A.get('matweg'):
    import bmesh
    for o in list(sc.objects):
        q={i for i,x in enumerate(o.data.materials) if x and x.name in A['matweg']}
        if not q: continue
        if len(q)==len(o.data.materials): bpy.data.objects.remove(o,do_unlink=True); continue
        bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.material_index in q],context='FACES'); bm.to_mesh(o.data); bm.free()
ob=list(sc.objects)
# Nach vorn = +X, Länge in Metern, Räder auf 0
D=mu.Matrix.Rotation(math.radians(A['dreh']),4,'Z')
for o in ob: o.matrix_world=D@o.matrix_world
bpy.context.view_layer.update()
def rahmen(os_):
    P=np.array([o.matrix_world@v.co for o in os_ for v in o.data.vertices]); return P.min(0),P.max(0),P
lo,hi,_=rahmen(ob); s=A['laenge']/(hi[0]-lo[0]); M=mu.Matrix.Scale(s,4)@mu.Matrix.Translation(-V(((lo[0]+hi[0])/2,(lo[1]+hi[1])/2,lo[2])))
for o in ob: o.matrix_world=M@o.matrix_world
bpy.context.view_layer.update(); lo,hi,P=rahmen(ob); B,H=hi[1]-lo[1],hi[2]; print('MASSE',A['laenge'],round(B,3),round(H,3))
# Materialien
def neu(nm,farbe=(.5,)*3,rauh=.5,metall=0,klar=0,leucht=None,**e):
    m=bpy.data.materials.new(nm); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; I=b.inputs
    I['Base Color'].default_value=(*farbe,1); I['Roughness'].default_value=rauh; I['Metallic'].default_value=metall; I['Coat Weight'].default_value=klar; I['Coat Roughness'].default_value=.025
    if leucht: I['Emission Color'].default_value=(*leucht,1); I['Emission Strength'].default_value=0
    for k,v in e.items(): I[k.replace('_',' ')].default_value=v
    return m,b
def glas(nm,ton,dicht):
    m=bpy.data.materials.new(nm); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); N=nt.nodes.new; t=N('ShaderNodeBsdfTransparent'); t.inputs[0].default_value=(*[c*(1-dicht) for c in ton],1); g=N('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value=.01
    f=N('ShaderNodeFresnel'); f.inputs[0].default_value=1.52; mx=N('ShaderNodeMixShader'); o=N('ShaderNodeOutputMaterial'); nt.links.new(f.outputs[0],mx.inputs[0]); nt.links.new(t.outputs[0],mx.inputs[1]); nt.links.new(g.outputs[0],mx.inputs[2]); nt.links.new(mx.outputs[0],o.inputs[0]); return m
lack,LB=neu('lack',klar=1)
ST={'lack':lack,'glas':glas('glas',(.86,.95,.93),.30),'dunkelglas':glas('dunkelglas',(.7,.8,.85),.72),'linse':glas('linse',(1,1,1),.04),
    'gummi':neu('gummi',(.013,)*3,.72)[0],'kunst':neu('kunst',(.012,.0125,.013),.5)[0],'schwarz':neu('schwarz',(.006,)*3,.18,0,.6)[0],'chrom':neu('chrom',(.72,.73,.75),.12,1)[0],
    'felge':neu('felge',[A.get('felgenton',1)*q for q in (.50,.51,.53)],.27 if A.get('felgenton',1)==1 else .2,A.get('felge',1),.5 if A.get('felgenton',1)==1 else 1)[0],'bremse':neu('bremse',(.30,.30,.31),.35,1)[0],'innen':neu('innen',(.028,.027,.026),.75)[0],'innenhell':neu('innenhell',(.16,.145,.125),.8)[0],
    'rueck':neu('rueck',(.33,.008,.008),.15,0,1)[0],'orange':neu('orange',(.6,.18,.01),.2,0,1)[0],'reflektor':neu('reflektor',(.85,.86,.88),.16,1)[0]}
ST['schwarzglas']=neu('schwarzglas',(.008,.010,.012),.03,0,1)[0]
if A.get('textur'):  # Lack und Anbauteile stecken in einer Textur: Was die Lackfarbe hat, wird Lack
    n0=[n for n in bpy.data.materials[A['textur']].node_tree.nodes if n.type=='BSDF_PRINCIPLED'][0]; bild_=n0.inputs['Base Color'].links[0].from_node.image
    bm_=lack.copy(); bm_.name='bemalt'; ST['bemalt']=bm_; nt=bm_.node_tree; LB2=nt.nodes['Principled BSDF']; t=nt.nodes.new('ShaderNodeTexImage'); t.image=bild_; q=nt.nodes.new('ShaderNodeBsdfPrincipled'); q.inputs['Roughness'].default_value=.22; q.inputs['Coat Weight'].default_value=1; q.inputs['Coat Roughness'].default_value=.03; nt.links.new(t.outputs[0],q.inputs['Base Color'])
    sp=nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(t.outputs[0],sp.inputs[0]); su=nt.nodes.new('ShaderNodeMath'); su.operation='SUBTRACT'; nt.links.new(sp.outputs[2],su.inputs[0]); nt.links.new(sp.outputs[0],su.inputs[1]); mr=nt.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value=.004; mr.inputs[2].default_value=.010; nt.links.new(su.outputs[0],mr.inputs[0]); mx=nt.nodes.new('ShaderNodeMixShader'); nt.links.new(mr.outputs[0],mx.inputs[0]); nt.links.new(q.outputs[0],mx.inputs[1]); nt.links.new(LB2.outputs[0],mx.inputs[2]); nt.links.new(mx.outputs[0],nt.nodes['Material Output'].inputs[0])
ST['steg']=neu('steg',(.05,.052,.055),.22,.6,.6)[0]
led,LEDB=neu('led',(.03,.035,.04),.06,0,1,leucht=(.86,.93,1)); ST['led']=led
def rolle(o,m,c):  # erste passende Regel gewinnt: [material, rolle, {x,y,z,o,r}]
    for r in A['rollen']:
        if r[0]!=m and r[0]!='*': continue
        g=r[2] if len(r)>2 else {}
        if 'o' in g and g['o'] not in o.name: continue
        if 'r' in g and math.hypot(c[0]-g['r'][0],c[2]-g['r'][1])>g['r'][2]: continue  # Kreis um die Radmitte
        if all(g[a][0]<=(abs(c[i]) if a=='y' else c[i])<=g[a][1] for i,a in enumerate('xyz') if a in g): return r[1]
    return 'kunst'
def nach_farbe(me):  # Modell mit einem einzigen Material: Die Eckenfarbe sagt, was es ist
    a=me.color_attributes[0]; c=np.empty(len(a.data)*4,np.float32); a.data.foreach_get('color',c); s=np.empty(len(me.polygons),int); me.polygons.foreach_get('loop_start',s); c=c.reshape(-1,4)[s,:3]
    return np.abs(c[:,None]-np.array([q[1] for q in A['farben']])[None]).sum(-1).argmin(1)
anzahl={}
for o in ob:
    me=o.data; alt=[(m.name if m else '-') for m in me.materials] or ['-']; W=o.matrix_world; idx=np.empty(len(me.polygons),int); me.polygons.foreach_get('material_index',idx); alt,idx=([q[0] for q in A['farben']],nach_farbe(me)) if A.get('farben') else (alt,idx); namen=[]; neu_i=np.zeros(len(idx),np.int32)
    fest={}  # Regeln ohne Ort gelten für alle Flächen auf einmal
    for k,p in enumerate(me.polygons):
        a=alt[min(idx[k],len(alt)-1)]
        ro=rolle(o,a,W@p.center)
        if ro not in namen: namen.append(ro)
        neu_i[k]=namen.index(ro); anzahl[(a,ro)]=anzahl.get((a,ro),0)+1
    me.materials.clear(); [me.materials.append(ST[r]) for r in namen if r!='weg'] if 'weg' not in namen else [me.materials.append(ST.get(r,ST['kunst'])) for r in namen]
    me.polygons.foreach_set('material_index',neu_i)
    if 'weg' in namen:
        import bmesh; q=namen.index('weg'); bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.material_index==q],context='FACES'); bm.to_mesh(me); bm.free()
    if A.get('fase'):
        b=o.modifiers.new('fase','BEVEL'); b.width=A['fase']/max(abs(W.to_scale().x),1e-6); b.segments=2; b.limit_method='ANGLE'; b.angle_limit=math.radians(40); b.harden_normals=True
print('ROLLEN',anzahl)
# Neutraler Grill statt des Markengrills: dunkle Lamellen auf der gewölbten Fläche
if A.get('grill'):
    G=A['grill']; za,zb=G['z']; ha,hb=G['halb']; X=lambda y,z:G['x'][0]+G['x'][1]*(z-za)+G['x'][2]*y*y; hw=lambda z:ha+(hb-ha)*(z-za)/(zb-za); ys=np.linspace(-1,1,25)
    def band(nm,z0_,z1_,vor,tief,mat):
        v=[];f=[]
        for u in ys:
            for z,t in ((z0_,-tief),(z0_,vor),(z1_,vor),(z1_,-tief)): v.append((X(u*hw(z),z)+t,u*hw(z),z))
        for i in range(24):
            for j in range(4): a,b_=i*4+j,i*4+(j+1)%4; f.append((a,b_,b_+4,a+4))
        me=bpy.data.meshes.new(nm); me.from_pydata(v,[],f); me.update(); o=bpy.data.objects.new(nm,me); sc.collection.objects.link(o); me.materials.append(mat); bv=o.modifiers.new('b','BEVEL'); bv.width=.002; bv.segments=2; return o
    band('gitter',za-.06,zb+.01,-.045,.02,ST['kunst']); n=G['stege']; d=(zb-za)/n
    for i in range(n): band('steg',za+(i+.22)*d,za+(i+.70)*d,-.004,.03,ST['steg'])
# Neutrale Blenden an Stellen, an denen die Form selbst ein Markenzeichen wäre: [x, breite, z unten, z oben, rolle]
for x,b_,zu,zo,ro in A.get('kappe',[]):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x-.02,0,(zu+zo)/2)); k_=bpy.context.object; k_.scale=(.04,b_,zo-zu); bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); k_.data.materials.append(ST[ro]); q=k_.modifiers.new('b','BEVEL'); q.width=min(.006,(zo-zu)/3); q.segments=3
# Wo ein Markenzeichen war, bleibt eine Mulde. Die Haube wird dort nach der Fläche rundherum geglättet.
if A.get('deckel'):
    dx,dr=A['deckel']; dg=bpy.context.evaluated_depsgraph_get(); Q=[]
    for r_ in (1.7,2.1,2.5):
        for k in range(24):
            t=sc.ray_cast(dg,V((dx+r_*dr*math.cos(k*math.pi/12),r_*dr*math.sin(k*math.pi/12),H+1)),V((0,0,-1)))
            if t[0]: Q.append(t[1])
    Q=np.array(Q); F=lambda x,y:np.stack([np.ones_like(x),x,y,x*x,x*y,y*y],-1); q0=Q[:,2]; gut=np.ones(len(Q),bool)
    for _ in range(4): kf=np.linalg.lstsq(F(Q[gut,0]-dx,Q[gut,1]),q0[gut],rcond=None)[0]; gut=np.abs(F(Q[:,0]-dx,Q[:,1])@kf-q0)<.006
    for o in ob:
        me=o.data; W=o.matrix_world; Wi=W.inverted(); nah=set()
        for v in me.vertices:
            p=W@v.co; e=math.hypot(p.x-dx,p.y)/dr
            if e<1.7:
                z=float(F(np.array(p.x-dx),np.array(p.y))@kf)
                if abs(p.z-z)<.05: p.z+=(z-p.z)*min(1,max(0,(1.7-e)/.3)); v.co=Wi@p; nah.add(v.index)
        if nah:
            n=[V((0,0,0)) if me.loops[k].vertex_index in nah else c.vector.copy() for k,c in enumerate(me.corner_normals)]; me.normals_split_custom_set(n); me.update(); print('GEGLAETTET',o.name,len(nah))
    # Darunter kann ein Loch sein: eine Scheibe auf derselben Fläche schließt es bündig
    v=[(dx,0,float(kf[0])+.0004)]; f=[]
    for i in range(1,9):
        for k in range(48): x_,y_=1.35*dr*i/8*math.cos(k*math.pi/24),1.35*dr*i/8*math.sin(k*math.pi/24); v.append((dx+x_,y_,float(F(np.array(x_),np.array(y_))@kf)+.0004*(1-i/8)))
    for k in range(48): f.append((0,1+k,1+(k+1)%48)); f+=[(1+48*i+k,49+48*i+k,49+48*i+(k+1)%48,1+48*i+(k+1)%48) for i in range(7)]
    me=bpy.data.meshes.new('scheibe'); me.from_pydata(v,[],f); me.materials.append(lack); [setattr(q,'use_smooth',True) for q in me.polygons]; sc.collection.objects.link(bpy.data.objects.new('scheibe',me))
# Dachschild: durchscheinende Haube, innen eine Lampe. 60 cm breit, damit die Schrift klein noch lesbar ist.
def dachhoehe(x,y=0):
    dg=bpy.context.evaluated_depsgraph_get(); t=sc.ray_cast(dg,V((x,y,H+1)),V((0,0,-1))); return t[1].z
S=A['schild']; sx=S['x']; bw,bh,bt=S.get('b',.62),S.get('h',.185),S.get('t',.20); z0=dachhoehe(sx)+.022
def huelle(nm,bw,bh,bt,z,fase,mat):
    v=[]
    for q,b,t in ((0,1,1),(1,.90,.50)):
        for a,c in ((-1,-1),(1,-1),(1,1),(-1,1)): v.append((a*bt/2*t,c*bw/2*b,q*bh))
    m=bpy.data.meshes.new(nm); m.from_pydata(v,[],[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]); o=bpy.data.objects.new(nm,m); sc.collection.objects.link(o); o.location=(sx,0,z); b=o.modifiers.new('b','BEVEL'); b.width=fase; b.segments=6; o.data.materials.append(mat)
    for p in m.polygons: p.use_smooth=True
    n=o.modifiers.new('n','WEIGHTED_NORMAL'); return o
haube,HB=neu('haube',(.80,.72,.46),.30,0,.7); nt=haube.node_tree
# Leuchten: heißer Kern in der Mitte, satter am Rand
tc=nt.nodes.new('ShaderNodeTexCoord'); ma=nt.nodes.new('ShaderNodeMapping'); gr=nt.nodes.new('ShaderNodeVectorMath'); gr.operation='LENGTH'; ra=nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(tc.outputs['Object'],ma.inputs[0]); ma.inputs['Location'].default_value=(0,0,-bh*.50*3.6); ma.inputs['Scale'].default_value=(0,1/(bw*.62),3.6); nt.links.new(ma.outputs[0],gr.inputs[0]); nt.links.new(gr.outputs['Value'],ra.inputs[0])
e=ra.color_ramp; e.interpolation='EASE'; e.elements[0].position=.0; e.elements[0].color=(1,.80,.34,1); e.elements[1].position=1; e.elements[1].color=(.86,.38,.004,1); q=e.elements.new(.5); q.color=(1,.60,.03,1); nt.links.new(ra.outputs[0],HB.inputs['Emission Color']); HB.inputs['Emission Strength'].default_value=0
SCH=huelle('schild',bw,bh,bt,z0,.030,haube); fu=huelle('fuss',bw*.80,.035,bt*.80,z0-.028,.008,ST['kunst'])
fo=bpy.data.fonts.load(f'{ordner}/archivo.ttf'); neig=math.atan(bt*.25/bh)
for r in (1,-1):
    c=bpy.data.curves.new('t','FONT'); c.body='taksi'; c.font=fo; c.size=bh*1.12; c.align_x='CENTER'; c.align_y='CENTER'; c.extrude=.0012; c.space_character=.97; t=bpy.data.objects.new('t',c); sc.collection.objects.link(t); c.materials.append(neu('schrift',(.008,.008,.009),.45)[0])
    t.rotation_euler=(math.pi/2-neig,0,r*math.pi/2); t.location=(sx+r*(bt/2-math.tan(neig)*bh*.46+.0025),0,z0+bh*.465)
# Kennzeichentafel vorn: weiß, die Schrift legt die App darüber
K=A['tafel']; km=neu('tafel',(.78,.78,.76),.4)[0]; bpy.ops.mesh.primitive_cube_add(size=1,location=(K['x'],0,K['z']),rotation=(0,math.radians(K.get('neig',0)),0)); kz=bpy.context.object; kz.scale=(.012,.52,.12); kz.data.materials.append(km); b=kz.modifiers.new('b','BEVEL'); b.width=.004; b.segments=3
bpy.context.view_layer.update()
if os.environ.get('FORM'):  # Nur die fertige Form mit ihren Stoffen, für die 3D-Fahrt (scripts/fahrt/autos.py)
    dg=bpy.context.evaluated_depsgraph_get(); Pk,Nk,Rk,Sk,Ck=[],[],[],[],[]
    for o in sc.objects:
        if o.type not in ('MESH','FONT'): continue
        e=o.evaluated_get(dg); me=e.to_mesh(); me.calc_loop_triangles(); M=np.array(o.matrix_world); p=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',p); p=p.reshape(-1,3)@M[:3,:3].T+M[:3,3]
        i=np.empty(len(me.loop_triangles)*3,int); me.loop_triangles.foreach_get('vertices',i); m=np.empty(len(me.loop_triangles),int); me.loop_triangles.foreach_get('material_index',m); n=np.empty(len(i)*3); me.loop_triangles.foreach_get('split_normals',n)
        namen=[q.name.split('.')[0] if q else 'kunst' for q in me.materials] or ['kunst']; Pk.append(p[i].reshape(-1,3,3)); Nk.append((n.reshape(-1,3)@np.linalg.inv(M[:3,:3])).reshape(-1,3,3)); Rk+=[namen[min(q,len(namen)-1)] for q in m]; Sk+=[o.name.split('.')[0] in ('schild','fuss','t')]*len(m)
        c=np.full((len(m),3),-1.)  # Modelle mit Textur: Farbe in der Mitte jedes Dreiecks, linear
        if A.get('textur') and me.uv_layers and 'bemalt' in namen:
            u=np.empty(len(me.loops)*2); me.uv_layers.active.data.foreach_get('uv',u); l=np.empty(len(me.loop_triangles)*3,int); me.loop_triangles.foreach_get('loops',l); u=u.reshape(-1,2)[l].reshape(-1,3,2).mean(1)%1
            px=np.empty(bild_.size[0]*bild_.size[1]*4,np.float32); bild_.pixels.foreach_get(px); px=px.reshape(bild_.size[1],bild_.size[0],4)[...,:3]; f=px[(u[:,1]*bild_.size[1]).astype(int).clip(0,bild_.size[1]-1),(u[:,0]*bild_.size[0]).astype(int).clip(0,bild_.size[0]-1)]; c=np.where((np.array([namen[min(q,len(namen)-1)] for q in m])=='bemalt')[:,None],np.where(f<=.04045,f/12.92,((f+.055)/1.055)**2.4),c)
        Ck.append(c)
    np.savez(os.environ['FORM'],p=np.concatenate(Pk),n=np.concatenate(Nk),rolle=np.array(Rk),schild=np.array(Sk),farbe=np.concatenate(Ck)); print('FORM',len(Rk),sorted(set(Rk))); sys.exit()
# Kamera auf Augenhöhe
az,el,ab=math.radians(A.get('az',42)),math.radians(5.2),14.; zp=V((A.get('mitte',.05),0,A.get('hoch',.80))); c=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',c); sc.collection.objects.link(co); sc.camera=co
co.location=zp+V((math.cos(el)*math.cos(az),-math.cos(el)*math.sin(az),math.sin(el)))*ab; co.rotation_euler=(zp-co.location).to_track_quat('-Z','Y').to_euler(); c.sensor_width=36; c.lens=36*ab/A.get('breit',5.55)
if os.environ.get('NAH'):
    n=[float(q) for q in os.environ['NAH'].split(',')]; ra=co.matrix_world.to_quaternion()if 0 else co.rotation_euler.to_quaternion(); co.location+=V(n[:3])-zp; c.lens=36*ab/n[3]
R=sc.render; R.resolution_x=breite; R.resolution_y=int(breite*.56); c.shift_y=.02
if os.environ.get('WO'):
    bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get(); fr=[co.matrix_world@q for q in c.view_frame(scene=sc)]  # ro, ru, lu, lo
    for q in os.environ['WO'].split(';'):
        px,py=[float(z) for z in q.split(',')]; px/=breite; py/=int(breite*.56); ziel_=fr[3].lerp(fr[0],px).lerp(fr[2].lerp(fr[1],px),py); a=co.matrix_world.translation.copy(); d=(ziel_-a).normalized()
        for k in range(6):
            t=sc.ray_cast(dg,a,d)
            if not t[0]: break
            print('WO',q,k,[round(z,3) for z in t[1]],t[4].name[:30],t[4].data.materials[t[4].data.polygons[t[3]].material_index].name if t[3]<len(t[4].data.polygons) else '?'); a=t[1]+d*.002
    sys.exit()
# Straße: nasser Asphalt, läuft nach außen durchsichtig aus
bpy.ops.mesh.primitive_plane_add(size=60); boden=bpy.context.object; st=bpy.data.materials.new('strasse'); st.use_nodes=True; nt=st.node_tree; pb=nt.nodes['Principled BSDF']; N=nt.nodes.new; Lk=nt.links.new
geo=N('ShaderNodeNewGeometry'); n1=N('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value=.55; n1.inputs['Detail'].default_value=5; r1=N('ShaderNodeMapRange'); r1.inputs[1].default_value=.40; r1.inputs[2].default_value=.62; r1.inputs[3].default_value=.10; r1.inputs[4].default_value=.42; Lk(geo.outputs['Position'],n1.inputs['Vector']); Lk(n1.outputs[0],r1.inputs[0]); Lk(r1.outputs[0],pb.inputs['Roughness'])
n2=N('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value=42; n2.inputs['Detail'].default_value=3; bu=N('ShaderNodeBump'); bu.inputs['Strength'].default_value=.10; bu.inputs['Distance'].default_value=.006; Lk(geo.outputs['Position'],n2.inputs['Vector']); Lk(n2.outputs[0],bu.inputs['Height']); Lk(bu.outputs[0],pb.inputs['Normal']); pb.inputs['Base Color'].default_value=(.018,.019,.021,1); pb.inputs['Specular IOR Level'].default_value=.55
mp=N('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1/5.2,1/5.2,0); ln=N('ShaderNodeVectorMath'); ln.operation='LENGTH'; Lk(geo.outputs['Position'],mp.inputs[0]); Lk(mp.outputs[0],ln.inputs[0]); aus=N('ShaderNodeMapRange'); aus.interpolation_type='SMOOTHERSTEP'; aus.inputs[1].default_value=.30; aus.inputs[2].default_value=1.0; Lk(ln.outputs['Value'],aus.inputs[0]); tr=N('ShaderNodeBsdfTransparent'); mx=N('ShaderNodeMixShader'); Lk(aus.outputs[0],mx.inputs[0]); Lk(pb.outputs[0],mx.inputs[1]); Lk(tr.outputs[0],mx.inputs[2]); Lk(mx.outputs[0],nt.nodes['Material Output'].inputs[0]); boden.data.materials.append(st)
# Himmel
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; nt=w.node_tree; N=nt.nodes.new; Lk=nt.links.new; bg=nt.nodes['Background']; tc=N('ShaderNodeTexCoord'); mp=N('ShaderNodeMapping'); mp.inputs['Rotation'].default_value[2]=math.radians(A.get('himmel',0)); env=N('ShaderNodeTexEnvironment'); env.image=bpy.data.images.load(f'{ordner}/himmel.hdr'); Lk(tc.outputs['Generated'],mp.inputs[0]); Lk(mp.outputs[0],env.inputs[0])
hell=N('ShaderNodeVectorMath'); hell.operation='MINIMUM'; hell.inputs[1].default_value=(5,4.6,4); Lk(env.outputs[0],hell.inputs[0]); blass=N('ShaderNodeHueSaturation'); blass.inputs['Saturation'].default_value=.15; Lk(hell.outputs[0],blass.inputs['Color'])  # Straßenlampen dürfen in der Scheibe nicht gelb leuchten
sep=N('ShaderNodeSeparateXYZ'); Lk(tc.outputs['Generated'],sep.inputs[0]); gelb=N('ShaderNodeValToRGB'); Lk(sep.outputs['Z'],gelb.inputs[0]); e=gelb.color_ramp; e.elements[0].position=0; e.elements[0].color=(.60,.44,.20,1); e.elements[1].position=1; e.elements[1].color=(1,.97,.92,1); q=e.elements.new(.10); q.color=(1,.70,.22,1); q=e.elements.new(.34); q.color=(1,.88,.68,1)
def flaeche(nm,ort,gr,ziel_,farbe=(1,1,1)):
    l=bpy.data.lights.new(nm,'AREA'); l.shape='RECTANGLE'; l.size,l.size_y=gr; l.color=farbe; o=bpy.data.objects.new(nm,l); sc.collection.objects.link(o); o.location=ort; o.rotation_euler=(V(ziel_)-V(ort)).to_track_quat('-Z','Y').to_euler(); return l
L={'oben':flaeche('oben',(.2,-.5,4.6),(6.4,1.3),(.2,0,0),(.78,.87,1)),'seite':flaeche('seite',(.4,-6.5,2.3),(8,.35),(.2,0,.75),(.80,.88,1)),'heck':flaeche('heck',(-6.5,2.6,2.2),(1.2,2.4),(-.5,0,.9),(1,.70,.42)),'bug':flaeche('bug',(7.5,-1.0,2.0),(2.6,.5),(1.5,0,.7),(.82,.9,1))}
for x,y,z,r in A['led']:
    for v in (-1,1):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=r,segments=32,ring_count=16,location=(x,v*y,z)); o=bpy.context.object; o.scale=(.35,1,1); o.data.materials.append(led); bpy.ops.object.shade_smooth()
# Scheinwerfer als Lichtkegel auf die Straße
kegel=[]
for y in (-1,1):
    l=bpy.data.lights.new('sw','SPOT'); l.spot_size=math.radians(52); l.spot_blend=.75; l.shadow_soft_size=.05; l.color=(.93,.96,1); o=bpy.data.objects.new('sw',l); sc.collection.objects.link(o); o.location=(A['lampe'][0],y*A['lampe'][1],A['lampe'][2]); o.rotation_euler=(V((A['lampe'][0]+3.6,y*A['lampe'][1]*1.05,0))-o.location).to_track_quat('-Z','Y').to_euler(); kegel.append(l)
warm=[]
for ort,ziel_,gr,en in (((sx+.20,0,z0+bh+.02),(sx+2.2,0,.6),(.5,.12),5),((sx-.20,0,z0+bh+.02),(sx-2.2,0,.9),(.5,.12),4),((sx,-1.5,2.7),(sx+.2,-2.0,0),(1.2,.5),16),((sx+2.6,-.6,2.5),(sx+3,-.9,0),(1,.5),9)):
    l=flaeche('warm',ort,gr,ziel_,(1,.58,.07)); l.use_shadow=True; warm.append((l,en))
for o in sc.objects:
    if o.name.startswith('warm'): o.visible_camera=False; o.visible_glossy=False
def licht(art):
    for l,en in warm: l.energy=en if art=='schild' else 0
    n=art=='abend'; g=art in('gelb','maske')
    for l in list(nt.links):
        if l.to_node==bg and l.to_socket.name=='Color': nt.links.remove(l)
    Lk((gelb.outputs[0] if g else blass.outputs[0]),bg.inputs[0]); bg.inputs[1].default_value=.42 if g else (.30 if n else 0)
    for k,v in {'oben':70,'seite':85,'heck':70,'bug':26}.items(): L[k].energy=v*(1 if n else 4.2 if g else 0); 
    L['heck'].color=(1,.70,.42) if n else (1,.85,.5)
    for l in kegel: l.energy=520 if art=='front' else 0
    LEDB.inputs['Emission Strength'].default_value=55 if art=='front' else 0
    HB.inputs['Emission Strength'].default_value=3.4 if art=='schild' else (1.25 if g else 0)
    boden.is_shadow_catcher=g; boden.hide_render=art=='maske'
    boden.scale=(1,1,1)
sc.render.engine='CYCLES'; C=sc.cycles; C.samples=proben; C.use_denoising=True; C.max_bounces=10; C.transparent_max_bounces=24; C.sample_clamp_indirect=6; C.caustics_reflective=False; C.caustics_refractive=False
R.film_transparent=True; R.image_settings.file_format='OPEN_EXR'; R.image_settings.color_depth='16'; R.image_settings.color_mode='RGBA'; R.threads_mode='FIXED'; R.threads=int(os.environ.get('KERNE','4')); sc.view_settings.view_transform='Standard'
# Ecken von Kennzeichen und Schild im Bild, für die App
from bpy_extras.object_utils import world_to_camera_view as wk
kn=kz.matrix_world; ecken=[wk(sc,co,kn@V((.5,y,z))) for y,z in ((.5,.5),(-.5,.5),(-.5,-.5),(.5,-.5))]; mi=wk(sc,co,V((sx,0,z0+bh/2)))
json.dump({'tafel':[[round(p.x,5),round(1-p.y,5)] for p in ecken],'schild':[round(mi.x,5),round(1-mi.y,5)]},open(f'{ziel}/{form}.json','w'))
for b in bilder:
    art,la=b.split(':'); licht(art); C.samples=8 if art=='maske' else proben; me=la[0]=='m'; h=la[-1]=='1'; v=(.80 if h else .006) if not me else (.62 if h else .02)
    for I in [LB.inputs]+([LB2.inputs] if A.get('textur') else []): I['Base Color'].default_value=(v,v,v,1); I['Metallic'].default_value=.88 if me else 0; I['Roughness'].default_value=.33 if me else .5; I['Specular IOR Level'].default_value=.5 if me else .12
    R.filepath=f'{ziel}/{form}_{art}_{la}.exr'; import time; t=time.time(); bpy.ops.render.render(write_still=True); print('FERTIG',b,round(time.time()-t,1),flush=True)
    im=bpy.data.images.load(R.filepath); px=np.empty(im.size[0]*im.size[1]*4,np.float32); im.pixels.foreach_get(px); np.save(R.filepath[:-4]+'.npy',px.reshape(im.size[1],im.size[0],4)[::-1].astype(np.float16)); bpy.data.images.remove(im)
