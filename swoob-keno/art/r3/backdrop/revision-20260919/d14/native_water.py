"""Native raft removal, no resampling or generative calls. Outputs only under d14.
Local existing-water exemplars + normalized local colour field + Poisson gradient matching.
"""
from pathlib import Path
import json, hashlib
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

D=Path(__file__).resolve().parent
R=D.parents[2]
a=np.array(Image.open(D/'desktop-proof-native.png').convert('RGB'))
H,W=a.shape[:2]
assert (W,H)==(2752,1536)
assert (D/'desktop-proof-native.png').read_bytes()[:8]==b'\x89PNG\r\n\x1a\n'
f=a.astype(np.float32)
r,g,b=f.transpose(2,0,1)
roi=np.zeros((H,W),bool); roi[580:1280,600:2150]=True
warm=(r>1.055*g)&(g>1.12*b)
seg=cv2.morphologyEx((warm&roi).astype(np.uint8)*255,cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(5,5)))
n,labs,stats,centroids=cv2.connectedComponentsWithStats(seg)
ids=[i for i in range(1,n) if stats[i,4]>6000]
assert len(ids)==48, len(ids)
ids.sort(key=lambda i:(int(centroids[i,1]//50),centroids[i,0]))
mask=np.zeros((H,W),np.uint8); labels=np.zeros((H,W),np.uint16)
rafts=[]
for k,i in enumerate(ids,1):
    ys,xs=np.where(labs==i)
    hull=cv2.convexHull(np.stack([xs,ys],axis=1).astype(np.int32))
    core=np.zeros_like(mask);cv2.fillConvexPoly(core,hull,255)
    # Wood hull plus native 12 px margin; another 18 px on water below for contact shadow.
    expanded=cv2.dilate(core,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(25,25)))
    shadow=np.zeros_like(expanded);shadow[18:]=expanded[:-18]
    expanded=np.maximum(expanded,shadow)
    mask=np.maximum(mask,expanded);labels[expanded>0]=k
    ys,xs=np.where(expanded>0); x0,x1=xs.min(),xs.max()+1;y0,y1=ys.min(),ys.max()+1
    rafts.append({'id':k,'bbox':[int(x0),int(y0),int(x1),int(y1)],'area':int(np.count_nonzero(expanded)), 'hull':hull[:,0,:].tolist()})
Image.fromarray(mask).save(D/'desktop-proof-native-water-mask.png')
Image.fromarray(labels).save(D/'desktop-proof-native-water-labels.png')
over=a.copy(); m=mask>0;over[m]=np.rint(.55*a[m]+.45*np.array([255,20,110])).astype(np.uint8)
im=Image.fromarray(over);draw=ImageDraw.Draw(im)
for q in rafts:
    x0,y0,x1,y1=q['bbox'];draw.text(((x0+x1)//2,(y0+y1)//2),str(q['id']),fill='white',stroke_width=1,stroke_fill='black')
im.resize((1376,768),Image.Resampling.LANCZOS).save(D/'desktop-proof-native-water-mask-overlay.png')
# Guide field: available lagoon only. Exclude all warm objects and their edges from donors.
hsv=cv2.cvtColor(a,cv2.COLOR_RGB2HSV)
water=(hsv[:,:,0]>78)&(hsv[:,:,0]<111)&(hsv[:,:,1]>65)&(hsv[:,:,2]>110)
valid=(~m)&water
weight=cv2.GaussianBlur(valid.astype(np.float32),(0,0),48)
num=cv2.GaussianBlur(f*valid[:,:,None],(0,0),48)
guide=num/np.maximum(weight[:,:,None],1e-6)
# Exemplar texture: copy a native lagoon strip, reflect (never scale) its y coordinate.
# Every donor is already turquoise water, below the last raft. Smooth low-frequency
# colour differences by solving Poisson only within the mask; preserve original boundary.
import os,tempfile
os.environ.setdefault("NUMBA_CACHE_DIR",str(Path(tempfile.gettempdir())/"swoob-keno-native-water-numba"))
from numba import njit
# Quilted native donor patches: randomized translation/reflection and 64 px
# weighted overlaps break the repeated-strip pattern. No geometric resizing.
rng=np.random.default_rng(20260920)
texture=np.zeros_like(f);tw=np.zeros((H,W),np.float32)
ph,pw=208,256;overlap=64
wy=np.minimum(np.arange(ph)+1,np.arange(ph,0,-1));wy=np.minimum(wy/overlap,1)
wx=np.minimum(np.arange(pw)+1,np.arange(pw,0,-1));wx=np.minimum(wx/overlap,1)
win=(wy[:,None]*wx[None,:]).astype(np.float32)
donors=[]
for ty in range(480,1450,ph-overlap):
    for tx in range(520,2230,pw-overlap):
        sx=int(rng.integers(670,2030-pw));sy=int(rng.integers(1290,1310))
        patch=a[sy:sy+ph,sx:sx+pw].astype(np.float32)
        assert water[sy:sy+ph,sx:sx+pw].mean()>.98
        flipx=bool(rng.integers(0,2));flipy=bool(rng.integers(0,2))
        if flipx:patch=patch[:,::-1]
        if flipy:patch=patch[::-1]
        # Subtract only the patch's mean; local shading is reconstructed by boundary solve.
        patch=(patch-patch.mean(axis=(0,1)))*1.3+np.array([70.,192.,208.])
        hh=min(ph,H-ty);ww=min(pw,W-tx)
        texture[ty:ty+hh,tx:tx+ww]+=patch[:hh,:ww]*win[:hh,:ww,None]
        tw[ty:ty+hh,tx:tx+ww]+=win[:hh,:ww]
        donors.append({'source_xywh':[sx,sy,pw,ph],'destination_xy':[tx,ty],'flip_x':flipx,'flip_y':flipy})
texture/=np.maximum(tw[:,:,None],1e-8)
texture[tw==0]=f[tw==0]
(D/'water-donor-patches.json').write_text(json.dumps(donors,indent=2))
# Poisson solve correction = original - donor on Dirichlet outside boundary.
# Initial guess is the measured water field, solely to accelerate convergence.
correction=f-texture
correction[m]=guide[m]-texture[m]
ys,xs=np.where(m)
y0,y1=int(ys.min()-1),int(ys.max()+2);x0,x1=int(xs.min()-1),int(xs.max()+2)
z=correction[y0:y1,x0:x1].copy(); mm=m[y0:y1,x0:x1].copy()
@njit(cache=True)
def solve(z,mm):
    hh,ww=mm.shape
    last=0.
    for it in range(2200):
        delta=0.
        for parity in range(2):
            for y in range(1,hh-1):
                for x in range(1+((y+parity)%2),ww-1,2):
                    if mm[y,x]:
                        for c in range(3):
                            d=.25*(z[y-1,x,c]+z[y+1,x,c]+z[y,x-1,c]+z[y,x+1,c])-z[y,x,c]
                            z[y,x,c]+=1.91*d
                            if abs(d)>delta:delta=abs(d)
        last=delta
        if delta<.002: return z,it+1,last
    return z,2200,last
z,iterations,residual=solve(z,mm)
correction[y0:y1,x0:x1]=z
output=a.copy();output[m]=np.clip(np.rint(texture[m]+correction[m]),0,255).astype(np.uint8)
print('Poisson iterations/residual',iterations,residual)
Image.fromarray(output).save(D/'desktop-proof-native-water.png')
Image.fromarray(a[550:1300,600:2150]).save(D/'desktop-proof-native-water-before.png')
Image.fromarray(output[550:1300,600:2150]).save(D/'desktop-proof-native-water-board-crop.png')
(D/'water-mask-regions.json').write_text(json.dumps({'native':[W,H], 'dilation_px':12,'shadow_extension_y_px':18,'segmented_rafts':rafts},indent=2))
print('SAVED',len(rafts),'raft masks;',m.sum(),'masked pixels')
print('outside diff',np.count_nonzero(np.any(a[~m]!=output[~m],axis=1)))
print('oldraft wood before/after',int((warm&roi).sum()),int(((output[:,:,0].astype(float)>1.055*output[:,:,1])&(output[:,:,1].astype(float)>1.12*output[:,:,2])&roi).sum()))
