"""B2 E3 diagnosis: which rule kills every P05 site (pool containment of the ripple, walk margin, actor margin), and the largest settle-ripple radius that would fit."""
import json, numpy as np
exec(open('e3_margin.py').read().split("out={'units'")[0])
yy,xx=np.mgrid[0:h,0:w]
def ell(cx,cy,rx,ry): return ((xx-(cx-X0))/rx)**2+((yy-(cy-Y0))/ry)**2<=1
da27=edt(~(dl<=27))
cnt={'inPool_r44':0,'inPool_r31':0,'inPool_dome':0,'walk_r44':0,'act27_r44':0,'act27_dome':0,'all_dome_only':0}
bestR=[]
for y in range(244,358,2):
    for x in range(1517,1789,2):
        if not pool[y-Y0,x-X0]: continue
        dome=ell(x,y+1.02,21.4,18.34)
        r44=ell(x,y,45.6,37.6); r31=ell(x,y,33.2,27.2)
        if not (r44&~pool).any(): cnt['inPool_r44']+=1
        if not (r31&~pool).any(): cnt['inPool_r31']+=1
        if not (dome&~pool).any(): cnt['inPool_dome']+=1
        if np.min(dl[r44])>=WALK: cnt['walk_r44']+=1
        if np.min(da27[r44])>=ACT: cnt['act27_r44']+=1
        if np.min(da27[dome])>=ACT: cnt['act27_dome']+=1
        if not (dome&~pool).any() and np.min(da27[dome])>=ACT:
            cnt['all_dome_only']+=1
            for R in range(44,10,-1):
                rr=ell(x,y,R+1.6,R*0.82+1.6)
                if not (rr&~pool).any() and np.min(da27[rr])>=ACT: bestR.append((R,x,y)); break
bestR.sort(reverse=True)
print(cnt); print('largest ripple radius that fits with the dome (pool + actors27):', bestR[:8])
json.dump({'counts':cnt,'largestRipple':bestR[:20]},open('e3-diag.json','w'),indent=1)
