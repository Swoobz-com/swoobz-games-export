"""Diagnostic: fill variants over the S01 fill mask, compared by mean L of the fill vs mean L of the boundary band d 5.5..8, and the vertical/horizontal profile through the centre."""
import numpy as np, sys, os
H=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,os.path.normpath(H+'/../../zone1/plates'))
from cut_zone1_lib import load_plate
from scipy import ndimage as ndi
from skimage.restoration import inpaint_biharmonic
from skimage.color import rgb2lab
rgb=load_plate(); npz=np.load(H+'/../plates/_s01_masks.npz'); body=npz['body']; d=ndi.distance_transform_edt(~body)
y0,y1,x0,x1=270,336,1680,1756; sub=rgb[y0:y1,x0:x1].copy(); dd=d[y0:y1,x0:x1]; m=dd<=5.5
L=lambda x: rgb2lab(np.clip(x,0,1))[...,0]
bi=inpaint_biharmonic(sub,m,channel_axis=-1)
out=sub.copy(); out[m]=sub[~m & (dd<9)].mean(0)
for _ in range(6000):
    n=0.25*(np.roll(out,1,0)+np.roll(out,-1,0)+np.roll(out,1,1)+np.roll(out,-1,1)); out[m]=n[m]
ha=out
band=(dd>5.5)&(dd<=8)
print('boundary band d5.5-8 meanL',L(sub)[band].mean().round(2))
for nm,f in (('biharmonic',bi),('harmonic',ha),('mix50',0.5*bi+0.5*ha)):
    l=L(f); print(nm,'fill meanL',l[m].mean().round(2),'min/max',l[m].min().round(1),l[m].max().round(1))
cy=int(round(302.3))-y0; cx=int(round(1717.2))-x0
for nm,f in (('plate',sub),('bi',bi),('ha',ha)):
    l=L(f); print(nm,'vertical x=1717 y 286..320 step4',[round(float(l[yy,cx]),1) for yy in range(286-y0,321-y0,4)])
    print(nm,'horiz y=302 x 1696..1740 step4',[round(float(l[cy,xx]),1) for xx in range(1696-x0,1741-x0,4)])
