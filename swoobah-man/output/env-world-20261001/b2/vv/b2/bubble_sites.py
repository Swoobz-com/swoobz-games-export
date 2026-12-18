"""B2 bubble-site search for P04 and P05: footprint = dome rx 1.2R (+1 AA) and pop ripple 1.9R + 1.3 (ry x0.82), widened by the hash jitter +-8 x / +-6 y
(envworld.js drawBubbles); inside the pool (alpha >= 128) and >= WALK (3 desktop px) from lane cells and >= ACT (6 desktop px) from the actor union (lane cells grown 27 px).
Largest R that fits per site; output bubble-sites.json."""
import json, numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt as edt
W='C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/'
geo=json.load(open('geo.json'))['desktop']; S=0.4856770833333333; WALK=3/S; ACT=6/S
X0,Y0,X1,Y1=950,150,1850,450; w,h=X1-X0,Y1-Y0
lane=Image.new('L',(w,h),0); d=ImageDraw.Draw(lane)
for c in geo['cells']:
    if c['lane']: b=c['bb']; d.rectangle([b[0]-X0,b[1]-Y0,b[2]-X0,b[3]-Y0],fill=255)
lane=np.array(lane)>0; dl=edt(~lane); da=edt(~(dl<=27))
yy,xx=np.mgrid[0:h,0:w]; out={}
for pid,(MX,MY) in {'P04':(989,241),'P05':(1512,239)}.items():
    m=np.array(Image.open(W+'assets/env-world/zone2/masks/%s.png'%pid).convert('L')); pool=np.zeros((h,w),bool); pool[MY-Y0:MY-Y0+m.shape[0],MX-X0:MX-X0+m.shape[1]]=m>=128
    best=[]
    ys,xs=np.nonzero(pool)
    for y in range(ys.min()+Y0,ys.max()+Y0,3):
        for x in range(xs.min()+X0,xs.max()+X0,3):
            if not pool[y-Y0,x-X0]: continue
            for R in (9,8,7,6,5):
                rx=1.9*R+1.3+8; ry=0.82*1.9*R+1.3+6
                f=((xx-(x-X0))/rx)**2+((yy-(y-Y0))/ry)**2<=1
                if (f&~pool).any() or np.min(dl[f])<WALK or np.min(da[f])<ACT: continue
                best.append({'x':x,'y':y,'R':R,'walk':round(float(np.min(dl[f])),1),'act':round(float(np.min(da[f])),1)}); break
    best.sort(key=lambda o:(-o['R'],-o['act']))
    out[pid]={'sites':len(best),'best':best[:10]}; print(pid,len(best),best[:4])
json.dump(out,open('bubble-sites.json','w'),indent=1)
