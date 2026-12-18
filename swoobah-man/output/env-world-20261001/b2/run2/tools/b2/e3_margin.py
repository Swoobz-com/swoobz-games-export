"""B2 E3 margin search (plan 2.1 / 2.5 item 8; inventory row E2: walk >= 3, actors >= 6 desktop px = 6.18 / 12.35 plate px at x0.4857).
Footprint = the engine's event geometry in plate px (envworld.js drawE1Back / drawSparks consts): dome rx 1.2R ry 1.02R (R 17), burst ripple r 31 + 2.4/2,
settle ripple r 44 + 1.2/2 (ry x0.82), crater 11 x 9.6 + 3.2/2, +1 AA; sparks: visible sprite radius 0.625 x 5.6 x 1.2 x 3.75 = 15.75 swept over
dx in [dxMin-1.4, dxMax+1.4] and y in [domeTop - riseMax, domeTop], domeTop = y - 11.9.
Rules: dome + ripples + crater inside the P05 membership (alpha >= 128, the lava); every footprint px >= WALK from lane cells and >= ACT from the actor
union (lane cells grown by the measured actor reach). Output e3-margin.json."""
import json, numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt as edt
W='C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/'
geo=json.load(open('geo.json'))['desktop']; X0,Y0,X1,Y1=1450,150,1850,450; w,h=X1-X0,Y1-Y0
m=np.array(Image.open(W+'assets/env-world/zone2/masks/P05.png').convert('L')); MX,MY=1512,239
pool=np.zeros((h,w),bool); pool[MY-Y0:MY-Y0+m.shape[0],MX-X0:MX-X0+m.shape[1]]=m>=128
lane=Image.new('L',(w,h),0); d=ImageDraw.Draw(lane)
cells=[c for c in geo['cells'] if c['lane']]
# exact quads are needed: rebuild from bb is approximate, so use the bbox (conservative: a cell quad lies inside its bbox)
for c in cells:
    b=c['bb']; d.rectangle([b[0]-X0,b[1]-Y0,b[2]-X0,b[3]-Y0],fill=255)
lane=np.array(lane)>0
dl=edt(~lane)                       # distance to the nearest lane px
S=0.4856770833333333; WALK=3/S; ACT=6/S
def run(REACH):
    act=dl<=REACH                    # actor union: lane cells grown by the actor reach
    da=edt(~act)
    yy,xx=np.mgrid[0:h,0:w]
    res=[]
    for y in range(244,358,2):
        for x in range(1517,1789,2):
            if not pool[y-Y0,x-X0]: continue
            def ell(cx,cy,rx,ry): return ((xx-(cx-X0))/rx)**2+((yy-(cy-Y0))/ry)**2<=1
            body=ell(x,y+1.02,20.4+1,17.34+1)|ell(x,y,44.6+1,36.6+1)|ell(x,y,12.6+1,11.2+1)
            if (body&~pool).any(): continue
            bw=np.min(dl[body]); ba=np.min(da[body])
            if bw<WALK or ba<ACT: continue
            top=y-11.9
            # largest riseMax that keeps the sweep clear, for a dx band of the chosen width
            for band in ((-20,14),(-12,8),(-6,6)):
                best=None
                for rise in range(4,94):
                    sx=(xx>=x+band[0]-1.4-15.75-X0)&(xx<=x+band[1]+1.4+15.75-X0)&(yy>=top-rise-15.75-Y0)&(yy<=top+15.75-Y0)
                    if (sx&~pool).any() and False: pass
                    if np.min(dl[sx])<WALK or np.min(da[sx])<ACT: break
                    best=rise
                if best: res.append({'x':x,'y':y,'band':band,'riseMax':best,'bodyWalk':round(float(bw),1),'bodyAct':round(float(ba),1)}); 
    return res
out={'units':'plate px; WALK %.2f ACT %.2f (3 / 6 desktop px at x%.4f)'%(WALK,ACT,S),'laneCells':len(cells)}
for REACH in (27,40):
    r=run(REACH); r.sort(key=lambda o:-o['riseMax'])
    out['reach%d'%REACH]={'sitesBodyOK':len(set((o['x'],o['y']) for o in r)),'best':r[:12]}
    print('REACH',REACH,'sites with body OK',len(set((o['x'],o['y']) for o in r)),'best',r[:6])
json.dump(out,open('e3-margin.json','w'),indent=1)
