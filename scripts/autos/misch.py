"""Mischt aus schwarz und hell gerendertem Lack jede Farbe: Licht addiert sich, also genügt eine Gerade je Bildpunkt."""
import sys, numpy as np
from PIL import Image
def lin(h): c=np.array([int(h[i:i+2],16) for i in (1,3,5)])/255; return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def bild(name,farbe,schild,e=.78):
    a,b=(np.load(f'r_{name}_{q}{schild}.npy').astype(np.float64) for q in '01')
    t=(lin(farbe)-.02)/.78; al=a[...,3:4]; x=np.maximum(a[...,:3]+(b[...,:3]-a[...,:3])*t,0)
    x=x/np.maximum(al,1e-4)*e; x=np.where(x>.6,.6+.4*(1-np.exp(-(x-.6)/.4)),x)
    s=np.where(x<=.0031308,12.92*x,1.055*np.maximum(x,1e-9)**(1/2.4)-.055)
    s=s.clip(0,1); s=s+.4*(s*s*(3-2*s)-s)
    h,w=al.shape[:2]; X,Y=np.meshgrid(np.linspace(0,1,w),np.linspace(0,1,h)); r=np.minimum(np.minimum(X,1-X)/.07,np.minimum(Y,1-Y)/.08).clip(0,1); r=r*r*(3-2*r)
    al=((al-.07)/.93).clip(0,1)  # Den kaum sichtbaren Rest des Schattens weglassen, sonst sieht man seinen Rand.
    return Image.fromarray((np.dstack([s,al*r[...,None]]).clip(0,1)*255+.5).astype(np.uint8),'RGBA')

# Dieselben Namen wie in src/shared/auto.ts. Weiß und Silber sind hier dunkler, das Studiolicht hellt sie auf.
FARBEN={'weiss':'#dcdddb','silber':'#9ba1a7','grau':'#5b6167','schwarz':'#0c0d0f','beige':'#dccfa6','blau':'#1d4e8f','rot':'#a3161c','gruen':'#1f5a41'}
if __name__=='__main__':
    ziel=sys.argv[1]
    for form in ('limousine','kombi','van','suv'):
        for name,hexfarbe in FARBEN.items():
            for schild,licht in (('a','an'),('n','aus')): bild(form,hexfarbe,schild).save(f'{ziel}/{form}-{name}-{licht}.webp',quality=80,alpha_quality=80,method=6)
