import os,numpy as np
from PIL import Image
T=os.environ['TEMP']+'/judge-alive-0929'
def crop(v,i,box): return Image.open(T+f'/{v}/f{i+1:04d}.png').convert('RGB').crop(box)
box=(220,520,700,710)  # bottom-left pools
ts=[0,90,180,270,360]
W=box[2]-box[0];H=box[3]-box[1]
out=Image.new('RGB',(W,H*len(ts)+4*len(ts)))
for k,t in enumerate(ts): out.paste(crop('desktop-full',t,box),(0,k*(H+4)))
out.save(T+'/an/strip_pool_1x.png')
# 3x inspect-pool: frames every 1s
ts=[0,60,120,180]
ims=[Image.open(T+f'/inspect-pool-3x/f{t+1:04d}.png') for t in ts]
w,h=ims[0].size
out=Image.new('RGB',(w*2+4,h*2+4))
for k,im in enumerate(ims): out.paste(im,((k%2)*(w+4),(k//2)*(h+4)))
out.save(T+'/an/inspect_pool_grid.png')
