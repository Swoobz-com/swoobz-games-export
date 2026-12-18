import os; os.environ['PYTHONDONTWRITEBYTECODE']='1'
import numpy as np
from scipy.ndimage import map_coordinates
d=np.load('frames/desktop-5s.npy',mmap_mode='r')
R={'fA':(396,44,474,90),'fB':(1286,78,1352,150),'fE':(26,530,148,672)}
def est(A,B,m):
    ys,xs=np.nonzero(m); best=(1e9,0,0)
    for dx in np.arange(-4,4.01,0.25):
      for dy in (-0.5,0,0.5):
        v=map_coordinates(B,[ys+dy,xs+dx],order=1,mode='nearest')
        e=np.abs(v-A[ys,xs]).mean()
        if e<best[0]: best=(e,dx,dy)
    return best[1]
for k,(x0,y0,x1,y1) in R.items():
    z=np.load(f'../masks/{k}.npz'); a=z['a']>0.5; s=z['s']
    A0=np.asarray(d[0,y0:y1,x0:x1]).astype(float).mean(-1)
    H=y1-y0; bands=[(i,min(i+10,H)) for i in range(0,H,10)]
    print(k,'s-range',float(s[a].min()),float(s[a].max()))
    for (b0,b1) in bands:
        m=np.zeros_like(a); m[b0:b1]=a[b0:b1]
        if m.sum()<15: continue
        ser=[]
        for f in range(0,300,20):
            B=np.asarray(d[f,y0:y1,x0:x1]).astype(float).mean(-1); ser.append(est(A0,B,m))
        print(f'  y{y0+b0}-{y0+b1} n{m.sum():4d} meanS {s[m].mean():.2f} dx(t,every 333ms):',' '.join(f'{v:+.2f}' for v in ser))
