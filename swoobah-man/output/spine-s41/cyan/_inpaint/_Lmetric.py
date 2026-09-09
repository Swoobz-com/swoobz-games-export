import numpy as np, sys
from PIL import Image
from scipy import ndimage
from skimage.color import rgb2lab
ba=np.asarray(Image.open('parts/body.png').convert('RGBA')); H,W=ba.shape[:2]
lab=rgb2lab(ba[...,:3].astype(np.float64)/255.); L=lab[...,0]
op=ba[...,3]>250; ed=ndimage.distance_transform_edt(op); interior=op&(ed>30); spec=L>80
Cc=np.hypot(lab[...,1],lab[...,2]); b0=interior&~spec
med=np.median(Cc[b0]); mad=np.median(np.abs(Cc[b0]-med)); clean=b0&(np.abs(Cc-med)<3.5*max(mad,1e-6))
yy,xx=np.mgrid[0:H,0:W].astype(float)
COMP=[('eye-L',302.5,204.,126.,124.),('eye-R',565.,204.,118.,124.),('mouth',436.5,377.,62.,66.)]
comps={n:((((xx-cx)/rx)**2+((yy-cy)/ry)**2)<=1.)&interior for n,cx,cy,rx,ry in COMP}
mask=np.zeros((H,W),bool)
for m in comps.values(): mask|=m
def disc(cx,cy,rx,ry,dy):
    return ((((xx-cx)/rx)**2+((yy-(cy+dy))/ry)**2)<=1.)&clean&~mask
REF={}
for n,cx,cy,rx,ry in COMP:
    up=disc(cx,cy,rx,ry,-(ry+40)); dn=disc(cx,cy,rx,ry,+(ry+40))
    REF[n]=dict(above=(float(L[up].mean()),int(up.sum()),cy-(ry+40)),
                below=(float(L[dn].mean()),int(dn.sum()),cy+(ry+40)))
    print(f'{n}: ABOVE disc L* {REF[n]["above"][0]:.2f} (n={REF[n]["above"][1]}, cy {REF[n]["above"][2]:.0f})   '
          f'BELOW disc L* {REF[n]["below"][0]:.2f} (n={REF[n]["below"][1]}, cy {REF[n]["below"][2]:.0f})')
print()
for tag,p in [('original','parts/body.png'),('v2','_inpaint/body-inpaint-v2.png'),
              ('v3 field-only','_inpaint/cand-v3.png'),('v3b col-interp','_inpaint/cand-v3b.png')]:
    Ln=rgb2lab(np.asarray(Image.open(p).convert('RGBA'))[...,:3].astype(np.float64)/255.)[...,0]
    row=[]
    for n,cx,cy,rx,ry in COMP:
        v=float(Ln[comps[n]].mean()); a,b=REF[n]['above'][0],REF[n]['below'][0]
        near=min(abs(v-a),abs(v-b))
        row.append(f'{n} L*{v:6.2f} dA{v-a:+6.2f} dB{v-b:+6.2f} near {near:5.2f}')
    print(f'{tag:15s} | '+' | '.join(row))
