"""Cut the RGBA patch from the fill window. Alpha = soft mask (1 inside, 1.2 px feather out). Writes ST1-wall.new.png + patch.json"""
import numpy as np, json
from common import *
Fg=np.load('Fg_win.npy'); al=np.load('alpha_win.npy')
ys,xs=np.nonzero(al>0.004)
m=1
x0,x1,y0,y1=xs.min()-m,xs.max()+1+m,ys.min()-m,ys.max()+1+m
rgba=np.zeros((y1-y0,x1-x0,4),np.uint8)
rgba[...,:3]=np.clip(Fg[y0:y1,x0:x1]+0.5,0,255).astype(np.uint8)
rgba[...,3]=np.clip(al[y0:y1,x0:x1]*255+0.5,0,255).astype(np.uint8)
# colour of fully transparent pixels = plate (never leaks black)
t=rgba[...,3]==0; rgba[t,:3]=PLATE[Y0+y0:Y0+y1,X0+x0:X0+x1].astype(np.uint8)[t]
Image.fromarray(rgba,'RGBA').save('ST1-wall.new.png')
json.dump(dict(x=int(X0+x0),y=int(Y0+y0),w=int(x1-x0),h=int(y1-y0)),open('patch.json','w'))
print(json.load(open('patch.json')))
