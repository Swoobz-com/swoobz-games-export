"""B2: S01 upward travel of every body px (alpha > 60) under the engine's stonePose (envworld.js): dy = amp x 1.6 x (sin th + 0.18 sin(2 th + 1)), rot = tilt x sin(thT),
th = TAU t / per + ph, thT = TAU (t - 220) / (per x 1.31) + 0.7 ph, rotation about the pivot (canvas rotate: y' = x sin r + y cos r). ph from hashId('S01') like the engine."""
import numpy as np, json, math
from PIL import Image
W='C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/'
S=np.array(Image.open(W+'assets/env-world/zone2/layers/S01.png')); ys,xs=np.nonzero(S[...,3]>60)
SX,SY,PX,PY=1701,290,1717.2,302.3; px=xs+0.5+SX-PX; py=ys+0.5+SY-PY
def hashId(s):
    h=2166136261
    for ch in s: h^=ord(ch); h=(h*16777619)&0xffffffff
    return h  # >>> semantics: engine does h|0 then >>> later; same bits
h=hashId('S01'); ph=((h>>9)%1000)/1000*2*math.pi
t=np.arange(0,400000,5.0)
out={}
for amp,tilt in ((1.5,6),(1.5,3),(1.15,3)):
    per=9000.0; th=2*math.pi*t/per+ph; thT=2*math.pi*(t-220)/(per*1.31)+ph*0.7
    dy=amp*1.6*(np.sin(th)+0.18*np.sin(2*th+1)); rot=math.radians(tilt)*np.sin(thT)
    # worst upward travel over body px: min over px of (y' - y) + dy, y' = x sin r + y cos r
    up=np.zeros_like(t)
    sr,cr=np.sin(rot),np.cos(rot)
    for xx,yy in zip(px,py):       # every body px (alpha > 60), not the bbox corners
        up=np.minimum(up,(xx*sr+yy*cr-yy)+dy)
    out['amp%.1f_tilt%d'%(amp,tilt)]={'maxUp_px':round(float(-up.min()),3),'dyMin':round(float(dy.min()),3),'dyMax':round(float(dy.max()),3)}
print(json.dumps(out)); json.dump(out,open('s01-travel.json','w'),indent=1)
