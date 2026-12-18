import os; os.environ['PYTHONDONTWRITEBYTECODE']='1'
import numpy as np
from scipy.ndimage import map_coordinates
exec(open('est_only.py').read())
R={'fA':(396,44,474,90),'fB':(1286,78,1352,150)}
for k,(x0,y0,x1,y1) in R.items():
    z=np.load(f'../masks/{k}.npz'); a=z['a']>0.5; s=z['s']
    A0=np.asarray(d[0,y0:y1,x0:x1]).astype(float).mean(-1)
    top=a&(s>0.6); W=x1-x0
    for (c0,c1) in [(0,W//3),(W//3,2*W//3),(2*W//3,W)]:
        m=np.zeros_like(a); m[:,c0:c1]=top[:,c0:c1]
        if m.sum()<12: continue
        ser=[est(A0,np.asarray(d[f,y0:y1,x0:x1]).astype(float).mean(-1),m) for f in range(0,300,20)]
        print(k,f'x{x0+c0}-{x0+c1} n{m.sum()}',' '.join(f'{v:+.2f}' for v in ser))
