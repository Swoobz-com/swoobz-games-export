import numpy as np
from PIL import Image
from scipy import ndimage
from skimage.color import rgb2lab, deltaE_ciede2000
ba=np.asarray(Image.open('parts/body.png').convert('RGBA')); H,W=ba.shape[:2]
lab=rgb2lab(ba[...,:3].astype(np.float64)/255.); L,A,B=lab[...,0],lab[...,1],lab[...,2]
Cc=np.hypot(A,B); op=ba[...,3]>250
ed=ndimage.distance_transform_edt(op); interior=op&(ed>30); spec=L>80
b0=interior&~spec; med=np.median(Cc[b0]); mad=np.median(np.abs(Cc[b0]-med))
clean=b0&(np.abs(Cc-med)<3.5*max(mad,1e-6))
yy,xx=np.mgrid[0:H,0:W].astype(float)
COMP=[('eye-L',302.5,204.,126.,124.),('eye-R',565.,204.,118.,124.),('mouth',436.5,377.,62.,66.)]
comps={n:((((xx-cx)/rx)**2+((yy-cy)/ry)**2)<=1.)&interior for n,cx,cy,rx,ry in COMP}
mask=np.zeros((H,W),bool)
for m in comps.values(): mask|=m
w=(clean&~mask).astype(float)
for sg in (35,55,80,110,150):
    den=ndimage.gaussian_filter(w,sg)
    fl=np.stack([ndimage.gaussian_filter(ch*w,sg)/np.maximum(den,1e-9) for ch in (L,A,B)],-1)
    out=[]
    for n in comps:
        ring=ndimage.binary_dilation(comps[n],iterations=26)&~comps[n]&clean&~mask
        d=deltaE_ciede2000(lab[ring],fl[ring]); out.append(f'{n} {d.mean():5.2f}/{np.percentile(d,95):5.2f}')
    print(f'normconv sigma {sg:4d} ring dE00 mean/p95: '+' | '.join(out))
