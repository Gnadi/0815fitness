"""Kleine Automodelle für taksi: Umriss von der Seite, Querschnitt und Draufsicht werden zu einem weichen Körper
verschmolzen (Abstandsfeld), dann rendert Blender. Keine Herstellerlogos, nur Proportionen."""
import sys, math, numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter
from scipy.spatial import cKDTree
from scipy.interpolate import PchipInterpolator, splprep, splev
from skimage.measure import marching_cubes
from skimage.draw import polygon as fuelle
from PIL import Image, ImageDraw

# Meter; x = 0 ist das Heck, z = 0 der Boden. unten: Karosserie bis zur Fensterkante, oben: Kabine.
AUTOS = {
 'limousine': dict(L=4.95, W=.94, r=.355, achsen=(1.10, 4.05), H=1.47, kante=(.93,1.00),
   unten=[(.10,.20),(.03,.40),(0,.62),(.02,.84),(.10,1.01),(.40,1.06),(.95,1.05),(2.4,.99),(3.70,.985),(4.30,.90),(4.72,.80),(4.90,.66),(4.95,.50),(4.92,.30),(4.80,.19)],
   oben=[(.55,.95),(.72,1.06),(1.10,1.25),(1.45,1.385),(1.95,1.46),(2.35,1.47),(2.75,1.425),(3.10,1.30),(3.55,1.10),(3.90,.94)],
   dach=(1.42,2.92), saeulen=[(2.33,.05,-.06),(1.42,.03,.30)], tueren=(3.42,2.36,1.45), grill=(.40,.40,.70), licht=(.40,.60,.735), leiste=False, reling=False, plastik=False),
 'kombi': dict(L=4.90, W=.925, r=.345, achsen=(1.08, 3.93), H=1.48, kante=(.95,1.00),
   unten=[(.10,.21),(.03,.40),(0,.62),(.03,.86),(.10,1.02),(.6,1.04),(2.4,1.00),(3.62,.99),(4.22,.91),(4.66,.80),(4.85,.67),(4.90,.52),(4.88,.31),(4.76,.19)],
   oben=[(.08,.92),(.16,1.06),(.36,1.30),(.52,1.41),(.95,1.465),(1.8,1.48),(2.35,1.47),(2.72,1.42),(3.05,1.30),(3.48,1.10),(3.82,.94)],
   dach=(.50,2.88), saeulen=[(2.30,.05,-.05),(1.30,.055,.10)], tueren=(3.36,2.33,1.42), grill=(.42,.52,.70), licht=(.40,.61,.735), leiste=False, reling=True, plastik=False),
 'van': dict(L=4.53, W=.92, r=.335, achsen=(.93, 3.70), H=1.67, kante=(1.00,1.08),
   unten=[(.09,.22),(.02,.42),(0,.66),(.02,.92),(.07,1.10),(.6,1.12),(2.2,1.07),(3.40,1.05),(3.96,.965),(4.33,.84),(4.49,.68),(4.53,.52),(4.51,.32),(4.41,.20)],
   oben=[(.05,.98),(.09,1.15),(.20,1.42),(.32,1.57),(.70,1.64),(1.5,1.67),(2.15,1.655),(2.52,1.59),(2.88,1.44),(3.32,1.21),(3.72,.99)],
   dach=(.28,2.66), saeulen=[(2.12,.05,-.05),(1.12,.06,.03)], tueren=(3.16,2.15,1.16), grill=(.36,.46,.67), licht=(.40,.64,.775), leiste=False, reling=True, plastik=False),
 'suv': dict(L=4.58, W=.925, r=.375, achsen=(.92, 3.69), H=1.64, kante=(1.02,1.10),
   unten=[(.10,.26),(.03,.44),(0,.68),(.02,.92),(.09,1.09),(.6,1.13),(2.2,1.08),(3.42,1.065),(3.98,1.00),(4.38,.89),(4.54,.74),(4.58,.56),(4.56,.36),(4.45,.24)],
   oben=[(.10,1.00),(.17,1.12),(.40,1.36),(.56,1.53),(1.0,1.61),(1.65,1.64),(2.2,1.62),(2.58,1.55),(2.95,1.41),(3.38,1.20),(3.76,1.00)],
   dach=(.52,2.72), saeulen=[(2.18,.05,-.05),(1.12,.05,.16)], tueren=(3.20,2.20,1.24), grill=(.55,.30,.44), licht=(.42,.735,.835), leiste=True, reling=True, plastik=True),
}
T=.004; RAND=.35
def smin(a,b,k): h=np.maximum(k-np.abs(a-b),0)/k; return np.minimum(a,b)-h*h*k/4
def smax(a,b,k): return -smin(-a,-b,k)

def feld2d(punkte, L, H):
    p=np.array(punkte); tck,_=splprep(p.T,s=0,k=3 if len(p)>3 else 1); x,z=splev(np.linspace(0,1,6000),tck)
    nx,nz=int((L+2*RAND)/T),int((H+2*RAND)/T); m=np.zeros((nx,nz),bool)
    r,c=fuelle((np.array(x)+RAND)/T,(np.array(z)+RAND)/T,m.shape); m[r,c]=True
    X,Z=np.meshgrid(np.arange(nx)*T-RAND,np.arange(nz)*T-RAND,indexing='ij')
    d=cKDTree(np.c_[np.r_[x,np.linspace(x[-1],x[0],2000)],np.r_[z,np.linspace(z[-1],z[0],2000)]]).query(np.c_[X.ravel(),Z.ravel()])[0].reshape(nx,nz)
    return gaussian_filter(np.where(m,-d,d),2)
def lies(d,x,z): return map_coordinates(d,[(np.asarray(x)+RAND)/T,(np.asarray(z)+RAND)/T],order=1,mode='nearest')

def baue(name, h=.0075):
    a=AUTOS[name]; L,W,H,r=a['L'],a['W'],a['H'],a['r']
    U,O=feld2d(a['unten'],L,H),feld2d(a['oben'],L,H)
    k0,k1=a['kante']
    ws=PchipInterpolator([0,.20,.30,.42,.62,k0-.13,k0-.02,k1+.06,2.2],[W-.10,W-.055,W-.012,W-.022,W-.024,W,W-.028,W-.10,W-.6])
    wc=lambda z: W-.085-(z-k0)*(.215/(H-k0))
    def warp(x,y):
        q=np.abs(y)/W
        return x+.30*q**3*np.clip((x-L+1.3)/1.3,0,1)**1.5 - .16*q**3*np.clip((1.0-x)/1.0,0,1)**1.5
    warpc=lambda x,y: x+.13*(np.abs(y)/.75)**2*np.clip((x-2.0)/1.0,0,1)-.07*(np.abs(y)/.75)**2*np.clip((1.6-x)/1.0,0,1)
    def bogen(x,z): return np.minimum(*[np.hypot(x-q,z-r) for q in a['achsen']])-(r+.045)
    roof=[lies(O,np.full(400,x),np.linspace(k0,H+.1,400)) for x in np.linspace(0,L,200)]
    dachz=np.array([np.linspace(k0,H+.1,400)[np.where(d<0)[0][-1]] if (d<0).any() else 0 for d in roof])
    spx=a['dach'][1]+.42; mz=k1+.055
    def teile(x,y,z):
        ay=np.abs(y); c=bogen(x,z)
        fl=.014*np.exp(-(np.maximum(c,0)/.075)**2)*(z<k0)
        u=smax(lies(U,warp(x,y),z), ay-ws(np.clip(z,0,2.2))-fl, .085)
        o=smax(lies(O,warpc(x,y),z), ay-wc(z), .11)
        return u,o,c,ay
    def extras(x,ay,z):
        sp=np.sqrt(((x-spx)/.085)**2+((ay-W-.075)/.115)**2+((z-mz-.02)/.075)**2)-1; sp=sp*.075
        fuss=np.maximum(np.maximum(np.abs(x-spx-.01)-.03,np.abs(z-mz+.045)-.018),np.maximum(ay-W-.05,W-.20-ay))
        sp=smin(sp,fuss,.03)
        g=[]
        for t in a['tueren'][1:]:
            xh=t+.13; zh=k0-.075; dx=np.maximum(np.abs(x-xh)-.075,0); g.append(np.sqrt(dx**2+((ay-ws(zh)-.012))**2+(z-zh)**2)-.016)
        gr=np.minimum(*g)
        if a['reling']:
            x0,x1=a['dach'][0]+.18,a['dach'][1]-.25; dz=np.interp(x,np.linspace(0,L,200),dachz)
            f=np.clip(np.minimum(x-x0,x1-x)/.10,0,1); yr=wc(H)-.055
            re=np.maximum(np.hypot(ay-yr,z-(dz-.02+.045*f))-.016, np.maximum(x0-x,x-x1))
        else: re=np.full_like(x,9.)
        return sp,gr,re
    xs=np.arange(-.08,L+.08,h); ys=np.arange(0,W+.26,h); zs=np.arange(.10,H+.10,h)
    X,Z=np.meshgrid(xs,zs,indexing='ij'); V=np.empty((len(xs),len(ys),len(zs)),np.float32)
    for j,y in enumerate(ys):
        Y=np.full_like(X,y); u,o,c,ay=teile(X,Y,Z)
        d=smin(u,o,.03); d=smax(d,-smax(c,(W-.27)-ay,.01),.014)
        for e in extras(X,ay,Z): d=np.minimum(d,e)
        V[:,j]=d
    V=np.concatenate([V[:,:0:-1],V],1); y0=-ys[-1]
    v,f,n,_=marching_cubes(V,0,spacing=(h,h,h)); v+=[xs[0],y0,zs[0]]; x,y,z=v.T
    u,o,c,ay=teile(x,y,z); sp,gr,re=extras(x,ay,z); e=np.minimum(np.minimum(sp,gr),re)
    if n[np.argmax(z)][2]<0: n=-n
    kab=np.clip((u-o)/.02,-1,1)*.02      # > 0: Teil der Kabine
    xc=warpc(x,y); xw=warp(x,y)
    kante=np.interp(x,[0,L],[k1,k0])
    seite=np.abs(n[:,1])-.55
    gs=np.minimum(-lies(O,xc,z)-.062, z-kante-.03)
    dunkelrand=gs+.020
    for (xp,b,nei) in a['saeulen']: gs=np.minimum(gs,np.abs(x-(xp+nei*(z-k0)))-b)
    gs=np.minimum(np.minimum(gs,seite*.1),kab+.01); dunkelrand=np.minimum(np.minimum(dunkelrand,seite*.1),kab+.012)
    vorn=np.minimum(np.minimum(wc(z)-.055-ay,kab-.004),np.minimum((n[:,0]-.18)*.1,xc-a['dach'][1]-.02))
    hint=np.minimum(np.minimum(wc(z)-.09-ay,kab-.004),np.minimum((-n[:,0]-.18)*.1,a['dach'][0]-xc-.02))
    glas=np.maximum(np.maximum(gs,vorn),hint)
    fuge=np.full(len(x),-1.)
    zt=z-kante
    linien=[a['tueren'][0]+.10*np.clip(zt+.35,-1,0)*-1, np.full(len(x),a['tueren'][1])]
    ende=a['tueren'][2]+np.where(z<r+.40,np.sqrt(np.maximum((r+.12)**2-np.minimum(np.maximum(z-r,0),r+.12)**2,0))*0+0,0)
    rad=np.hypot(x-a['achsen'][0],z-r)-(r+.115)
    for l in linien: fuge=np.maximum(fuge,.0065-np.abs(x-l))
    hinten=np.where(x>a['tueren'][2]-.02, -np.abs(rad), -np.abs(x-a['tueren'][2]))+.0065
    hinten=np.where((x>=a['tueren'][2]-.02)&(z>r+.46),-1,hinten); hinten=np.where(x>a['achsen'][0]+r+.2,-1,hinten)
    fuge=np.maximum(fuge,hinten); fuge=np.maximum(fuge,np.where((x<a['tueren'][0])&(x>a['achsen'][0]+r),.0065-np.abs(z-.30),-1))
    fuge=np.where((z>.295)&(z<kante+.02)&(ay>W-.16),fuge,-1)
    haube=np.where((xw>a['oben'][-1][0]-.02)&(kab<0)&(n[:,2]>.35),.005-np.abs(ay-(W-.17)),-1); fuge=np.maximum(fuge,haube)
    y0l,z0,z1=a['licht']; schwung=.035*np.clip((ay-y0l)/.4,0,1)
    licht=np.minimum(np.minimum(z-z0-schwung,z1+schwung-z),np.minimum(ay-y0l,xw-(L-.34)))
    if a['leiste']: licht=np.maximum(licht,np.minimum(.010-np.abs(z-(z0+z1)/2-.005),np.minimum(y0l+.02-ay,xw-(L-.4))))
    led=np.minimum(licht-.008,.014-np.abs(z-(z1+schwung-.028)))
    led=np.maximum(led,np.minimum(licht-.012,.022-np.hypot(ay-(y0l+.13),z-(z0+z1)/2+.012)))
    gb,g0,g1=a['grill']; grill=np.minimum(np.minimum(z-g0,g1-z),np.minimum(gb-ay-.10*np.clip((g1-z)/.3,0,1),xw-(L-.25)))
    chrom=.013-np.abs(grill+.002) if not a['leiste'] else np.full(len(x),-1.)
    chrom=np.where(xw>L-.27,chrom,-1)
    lamelle=np.where((grill>0)&(np.sin(z*2*np.pi/.055)>.55),.01,-.01) if not a['leiste'] else np.full(len(x),-1.)
    ein=np.minimum(np.minimum(z-.235,.345-z),np.minimum(.70-ay,xw-(L-.25)))
    rueck=np.minimum(np.minimum(z-k1+.20,k1-.045-z),np.minimum(ay-.42,.30-xw))
    matt=np.maximum(np.maximum(grill,ein),np.where((c<.004)&(ay<W-.035),.02,-1))
    matt=np.maximum(matt,np.where(z<.215,.02,-1))
    if a['plastik']: matt=np.maximum(matt,np.where(ay>W-.12,np.maximum(.315-z,np.where(z<k0,.040-c,-1)),-1))
    matt=np.maximum(matt,np.where(re<.004,.02,-1)); 
    frei=e<.004
    for q in (glas,dunkelrand,fuge,licht,led): q[frei]=-.05
    np.savez_compressed(f'{name}.npz',v=v,f=f,n=n,glas=glas,rand=dunkelrand,fuge=fuge,licht=licht,led=led,chrom=np.maximum(chrom,lamelle),matt=matt,rueck=rueck,
      spitze=max(v[(np.abs(y)<.05)&(np.abs(z-.42)<.02),0]),dach=v[(np.abs(y)<.05),2].max())
    print(name,len(v),len(f))
if __name__=='__main__':
    for n in sys.argv[1:]: baue(n)
