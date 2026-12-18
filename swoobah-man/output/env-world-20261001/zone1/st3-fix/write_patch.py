import json
from st3_lib import *
o=np.load('qg_d4.npz')['out']; om=np.load('qg_d4.npz')['om']
ys,xs=np.nonzero(om); pad=2
x0,x1,y0,y1=xs.min()-pad,xs.max()+pad+1,ys.min()-pad,ys.max()+pad+1
din=ndi.distance_transform_edt(om)
alpha=np.clip(din/2.0,0,1)   # inward feather, 1 px outer ring = 0.5
rgb=np.where(om[...,None],o,PLATE)   # outside the footprint the RGB equals the plate (no dark fringe when resampled)
rgba=np.dstack([rgb,(alpha*255+0.5).astype(np.uint8)])[y0:y1,x0:x1]
Image.fromarray(rgba,'RGBA').save(W+'clean/ST3-repair.png')
Image.fromarray(rgba,'RGBA').save('ST3-repair.new.png')
print('patch',x0,y0,x1-x0,y1-y0)
json.dump({'x':int(x0),'y':int(y0),'w':int(x1-x0),'h':int(y1-y0)},open('patch_bbox.json','w'))
