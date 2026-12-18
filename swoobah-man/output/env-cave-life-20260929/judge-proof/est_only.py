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
