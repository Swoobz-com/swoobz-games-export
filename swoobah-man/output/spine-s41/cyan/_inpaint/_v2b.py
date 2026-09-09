import numpy as np, sys
from PIL import Image, ImageFilter
from scipy import ndimage
from skimage.color import rgb2lab, lab2rgb
from skimage.restoration import inpaint_biharmonic
SG = float(sys.argv[1]) if len(sys.argv)>1 else 35.0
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
Image.fromarray((mask*255).astype(np.uint8)).save('_inpaint/mask-v2.png')

w=(clean&~mask).astype(float); den=ndimage.gaussian_filter(w,SG)
out_lab=lab.copy()
for k,ch in enumerate((L,A,B)):
    field=ndimage.gaussian_filter(ch*w,SG)/np.maximum(den,1e-9)
    r=ch-field
    ys,xs=np.where(mask); y0,y1=ys.min()-30,ys.max()+31; x0,x1=xs.min()-30,xs.max()+31
    sub=r[y0:y1,x0:x1].copy(); sm=mask[y0:y1,x0:x1]
    sub[sm]=0.0
    filled=inpaint_biharmonic(sub, sm)            # C1 across the boundary -> no lens edge
    r2=r.copy(); r2[y0:y1,x0:x1]=filled
    out_lab[...,k]=np.where(mask, field+r2, ch)
fill=np.clip(lab2rgb(out_lab),0,1)*255.
soft=np.asarray(Image.fromarray((mask*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2.0))).astype(float)/255.
soft*=mask
out=ba.astype(float).copy()
for k in range(3): out[...,k]=ba[...,k]*(1-soft)+fill[...,k]*soft
out[...,3]=ba[...,3]
Image.fromarray(np.clip(out,0,255).astype(np.uint8),'RGBA').save('parts/body-inpaint.png')
im=Image.open('parts/body-inpaint.png').convert('RGBA')
bg=Image.new('RGBA',im.size,(128,128,128,255)); bg.alpha_composite(im)
bg.convert('RGB').crop((100,20,780,520)).save('_inpaint/_view-v2b.png')
print('v2b sigma',SG,'done')
