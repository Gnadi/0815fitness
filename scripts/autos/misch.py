"""Mischt aus den Renderings jede Farbe und jeden Lichtzustand. Licht addiert sich, also genügt je Licht ein Bild."""
import json, sys, numpy as np
from PIL import Image
from scipy.ndimage import binary_closing, binary_erosion, gaussian_filter as gf
METALL={'silber':(.60,.62,.64),'grau':(.115,.122,.130),'blau':(.012,.070,.27),'rot':(.36,.008,.012),'gruen':(.014,.10,.05)}
UNI={'schwarz':(.006,.006,.0065),'weiss':(.84,.84,.82),'beige':(.80,.61,.37)}
def lade(t,f,l,k): return np.load(f'{t}/{f}_{l}_{k}.npy').astype(np.float32)
def paar(t,f,l,farbe):
    m=farbe in METALL; a,b=(lade(t,f,l,('m' if m else '')+q) for q in '01'); u,o=(.02,.62) if m else (.006,.80)
    z=((np.array((METALL if m else UNI)[farbe])-u)/(o-u)).astype(np.float32); x=a.copy(); x[...,:3]=np.maximum(a[...,:3]+(b[...,:3]-a[...,:3])*z,0); return x
def ton(x,k=.62):  # weiche Schulter, damit Lichter nicht ausreißen
    x=np.where(x>k,k+(1-k)*(1-np.exp(-(x-k)/(1-k)*.8)),x); return np.where(x<=.0031308,12.92*x,1.055*np.maximum(x,1e-9)**(1/2.4)-.055).clip(0,1)
def schein(x,w):  # Überstrahlung nur aus dem wirklich Hellen
    h=np.maximum(x-.85,0).clip(0,6); s=w/1320; return sum(gf(h,(r*s,r*s,0))*g for r,g in ((4,.12),(18,.16),(75,.34)))
def maske(x):  # Dunkle Schrift am Schild bleibt dunkel: Was ganz von Hellem umgeben ist, bekommt keinen Schein
    l=x.max(-1); r=max(2,round(7*x.shape[1]/1120)); y,z=np.ogrid[-r:r+1,-r:r+1]; q=np.pad(l>.9,r+2); voll=binary_erosion(binary_closing(q,y*y+z*z<=r*r))[r+2:-r-2,r+2:-r-2]
    return gf((voll*(1-l.clip(0,.25)*4)).clip(0,1).astype(np.float32),.6)[...,None]
def bild(t,f,farbe,art,bel=1.0):
    if art=='gelb': x=paar(t,f,'gelb',farbe)
    else:
        x=paar(t,f,'abend',farbe)
        if art in('front','an'): x[...,:3]+=paar(t,f,'front',farbe)[...,:3]
        if art=='an': x[...,:3]=x[...,:3]*.82+paar(t,f,'schild',farbe)[...,:3]
    if art=='gelb':  # Auf Gelb trägt nur Helligkeit: Das Schild bekommt die Farbe der brennenden Lampe und einen hellen Hof
        sch=paar(t,f,'schild',farbe)[...,:3]; hh,ww=sch.shape[:2]; cx,cy=json.load(open(f'{t}/{f}.json'))['schild']; yy,xx=np.ogrid[:hh,:ww]; nur=(abs(xx/ww-cx)<.056)&(abs(yy/hh-cy)<.036); an=((sch.max(-1)>.9)&nur).astype(np.float32)[...,None]; x[...,:3]=x[...,:3]*(1-an*.75)+sch*an*.9+sch*(1-an)*.35
        s_=x.shape[1]/1320; hof=sum(gf(an,(r_*s_,r_*s_,0))*g_ for r_,g_ in ((12,.55),(40,.75),(95,.9))).clip(0,1)*.8
    else: hof=None
    al=x[...,3:4].clip(0,1); rgb=x[...,:3]*bel; w=al.shape[1]
    if art in('front','an'):
        g=schein(rgb,w)*(1-.8*maske(rgb)); rgb=rgb+g; al=np.maximum(al,1-(1-al)*(1-ton(g).max(-1,keepdims=True)))
    s=ton(rgb/np.maximum(al,1e-3)); h=al.shape[0]
    if hof is not None: a2=1-(1-al)*(1-hof); s=(s*al+np.array((1,.985,.86),np.float32)*hof*(1-al))/np.maximum(a2,1e-3); al=a2
    X,Y=np.meshgrid(np.linspace(0,1,w),np.linspace(0,1,h)); g=lambda q:(q.clip(0,1)**2*(3-2*q.clip(0,1))); r=np.maximum((g(np.minimum(X,1-X)/.13)*g((1-Y)/.22)*g(Y/.05))[...,None],lade(t,f,'maske','0')[...,3:4].clip(0,1))  # die Straße läuft aus, das Auto bleibt
    return Image.fromarray((np.dstack([s,al*r]).clip(0,1)*255+.5).astype(np.uint8),'RGBA')

if __name__=='__main__':  # python misch.py <Renderings> <Ziel> [Modell …]
    import os
    from concurrent.futures import ProcessPoolExecutor
    t,ziel=sys.argv[1:3]; hier=os.path.dirname(os.path.abspath(__file__)); alle=list(json.load(open(f'{hier}/modelle.json')))
    LICHT={'aus':'abend','front':'front','an':'an','tag':'gelb'}
    def eins(a):
        f,farbe,l=a; bild(t,f,farbe,LICHT[l]).save(f'{ziel}/{f}-{farbe}-{l}.avif',quality=52,speed=3)
    with ProcessPoolExecutor(3) as p: list(p.map(eins,[(f,c,l) for f in sys.argv[3:] or alle for c in (*UNI,*METALL) for l in LICHT]))
    # Lage von Kennzeichen und Dachschild: Wer nur einzelne Modelle neu baut, behält die übrigen Werte.
    p=f'{ziel}/lage.json'; lage=json.load(open(p)) if os.path.exists(p) else {}; lage.update({f:json.load(open(f'{t}/{f}.json')) for f in sys.argv[3:] or alle}); json.dump({f:lage[f] for f in alle if f in lage},open(p,'w'),indent=2)
