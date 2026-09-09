"""plain Lab harmonic on the TIGHT per-defect mask (boundary is all genuine cyan body)."""
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage
from skimage.color import rgb2lab, lab2rgb
ba=np.asarray(Image.open('parts/body.png').convert('RGBA')); H,W=ba.shape[:2]
lab=rgb2lab(ba[...,:3].astype(np.float64)/255.)
op=ba[...,3]>250; ed=ndimage.distance_transform_edt(op); interior=op&(ed>30)
yy,xx=np.mgrid[0:H,0:W].astype(float)
COMP=[('eye-L',302.5,204.,126.,124.),('eye-R',565.,204.,118.,124.),('mouth',436.5,377.,62.,66.)]
mask=np.zeros((H,W),bool)
for n,cx,cy,rx,ry in COMP: mask|=((((xx-cx)/rx)**2+((yy-cy)/ry)**2)<=1.)&interior
Image.fromarray((mask*255).astype(np.uint8)).save('_inpaint/mask-v2.png')
ys,xs=np.where(mask); y0,y1,x0,x1=ys.min()-30,ys.max()+31,xs.min()-30,xs.max()+31
mm=mask[y0:y1,x0:x1]
out=lab.copy()
for k in range(3):
    u=lab[y0:y1,x0:x1,k].copy(); u[mm]=np.mean(u[~mm])
    for it in (16,8,4,2,1):
        for _ in range(600):
            s=np.zeros_like(u); s[1:-1,1:-1]=(u[:-2,1:-1]+u[2:,1:-1]+u[1:-1,:-2]+u[1:-1,2:])/4.
            u=np.where(mm,s,u)
    sub=out[y0:y1,x0:x1,k]; out[y0:y1,x0:x1,k]=np.where(mm,u,sub)
fill=np.clip(lab2rgb(out),0,1)*255.
soft=np.asarray(Image.fromarray((mask*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2.0))).astype(float)/255.*mask
o=ba.astype(float).copy()
for k in range(3): o[...,k]=ba[...,k]*(1-soft)+fill[...,k]*soft
o[...,3]=ba[...,3]
img=Image.fromarray(np.clip(o,0,255).astype(np.uint8),'RGBA'); img.save('_inpaint/cand-tightharm.png')
bg=Image.new('RGBA',img.size,(128,128,128,255)); bg.alpha_composite(img)
bg.convert('RGB').crop((100,20,780,520)).save('_inpaint/_view-tightharm.png')
print('done')
