import os; os.environ['PYTHONDONTWRITEBYTECODE']='1'
import numpy as np
from scipy.ndimage import shift as sh
d=np.load('frames/desktop-5s.npy',mmap_mode='r')
G={'fA':((405,48,468,90),150,80),'fB':((1290,100,1348,148),250,1),'fE':((30,535,145,668),197,99)}
for k,((x0,y0,x1,y1),a,b) in G.items():
    A=np.asarray(d[a,y0:y1,x0:x1]).astype(float).mean(-1); B=np.asarray(d[b,y0:y1,x0:x1]).astype(float).mean(-1)
    out=[]
    for yy in range(0,y1-y0-6,6):
        ra=A[yy:yy+6]; rb=B[yy:yy+6]
        if ra.std()<6: continue
        best=min(((np.abs(sh(ra,(0,dx),order=1,mode='nearest')-rb)[:,5:-5].mean(),dx) for dx in np.arange(-5,5.01,0.25)))
        out.append(f'y{y0+yy}:{best[1]:+.2f}')
    print(k,' '.join(out))
# time series of cap-row shift for fE top orb row vs frame0, and fA big cap row
def series(x0,y0,x1,y1):
    A=np.asarray(d[0,y0:y1,x0:x1]).astype(float).mean(-1); r=[]
    for f in range(0,300,15):
        B=np.asarray(d[f,y0:y1,x0:x1]).astype(float).mean(-1)
        r.append(min(((np.abs(sh(A,(0,dx),order=1,mode='nearest')-B)[:,5:-5].mean(),dx) for dx in np.arange(-5,5.01,0.25)))[1])
    return r
print('fA cap row 52-60',series(405,52,468,60))
print('fA base 80-88',series(405,80,468,88))
print('fE top orbs 545-575',series(30,545,145,575))
print('fE base 640-665',series(30,640,145,665))
print('fB caps 110-125',series(1290,110,1348,125))
