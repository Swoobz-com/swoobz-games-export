import sys, numpy as np, importlib.util
from PIL import Image
from scipy import ndimage
from skimage import color as skcolor
spec=importlib.util.spec_from_file_location('probe','output/s35/probe.py'); pr=importlib.util.module_from_spec(spec); spec.loader.exec_module(pr)
tag,bbox,box,out = sys.argv[1], tuple(int(v) for v in sys.argv[2].split(',')), int(sys.argv[3]), sys.argv[4]
im = pr.tile('output/fal/%s/f000-k.png'%tag,bbox,box)
rgb=im[...,:3].astype(np.float32)/255; m=im[...,3]>200
H,S,L=pr.AQ.hsl(rgb)
labf=skcolor.rgb2lab(rgb)
def near(h,t):
    ref=skcolor.rgb2lab(np.array(pr.AQ.hexrgb01(h)).reshape(1,1,3))
    return skcolor.deltaE_ciede2000(labf,np.broadcast_to(ref,labf.shape))<t
body=m & ~near('#f0ece0',16) & ~near('#202020',16)
hib=(L>0.85)&body
lb,nb=ndimage.label(hib); sizes=np.bincount(lb.ravel())[1:] if nb else np.array([])
print('body px',body.sum(),'hi px',hib.sum(),'blobs',nb,'top',sorted(sizes.tolist())[-6:])
for i,s_ in enumerate(sizes):
    if s_>=20:
        ys,xs=np.where(lb==i+1); print('   blob %4d px  y%3d x%3d'%(s_,ys.mean(),xs.mean()))
print('body L pct',[round(float(np.percentile(L[body],q)),3) for q in (50,80,90,95,99,100)])
v=(rgb*255).astype(np.uint8).copy(); v[hib]=[255,0,255]
Image.fromarray(np.dstack([v,(m*255).astype(np.uint8)]),'RGBA').resize((512,512),Image.NEAREST).save(out)
