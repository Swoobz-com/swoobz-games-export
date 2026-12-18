import os; os.environ['PYTHONDONTWRITEBYTECODE']='1'
import numpy as np
from scipy.ndimage import map_coordinates, binary_dilation
def est(A,B,ys,xs):
    best=(1e9,0,0)
    for dx in np.arange(-5,5.01,0.25):
        for dy in np.arange(-1.5,1.51,0.5):
            e=np.abs(map_coordinates(B,[ys+dy,xs+dx],order=1,mode='nearest')-A[ys,xs]).mean()
            if e<best[0]: best=(e,dx,dy)
    return best
OFF={'fA':(0,4),'fB':(2,44),'fE':(2,2)}; KEY={'fA':'fA','fB':'fBP1','fE':'fE'}
T=list(range(0,300,10))
for k in ['fA','fB','fE']:
    z=np.load(f'../../isolated-r3/masks/{k}.npz'); a=z['a']>0.5; s=z['s']; sid=z['stem_id']
    ox,oy=OFF[k]; V=np.load(f'roi-{KEY[k]}-full.npy').astype(float).mean(-1)[:,oy:oy+a.shape[0],ox:ox+a.shape[1]]
    A0=V[0]
    for st in [i for i in np.unique(sid[a]) if i>=0]:
        out=[]
        for lo,hi,nm in ((0.6,1.01,'top'),(0.25,0.6,'mid'),(-1,0.05,'root')):
            m=a&(sid==st)&(s>=lo)&(s<hi); ys,xs=np.nonzero(m)
            if len(ys)<8: continue
            ser=[est(A0,V[f],ys,xs)[1] for f in T]
            ser=np.array(ser); pk=T[int(np.argmax(np.abs(ser)))]
            out.append(f'{nm}(n{len(ys)}) range {ser.min():+.2f}..{ser.max():+.2f} peak@{round(pk*1000/60)}ms')
        if out: print(k,'stem',st,' | '.join(out))
    if k=='fE':
        P=z['pieces']
        for i in range(P.shape[0]):
            ys,xs=np.nonzero(P[i]&a)
            if len(ys)<20: continue
            res=[est(A0,V[f],ys,xs) for f in T]
            e=[r[0] for r in res]; dxs=[r[1] for r in res]
            print(f'fE piece{i} n{len(ys)} dx {min(dxs):+.2f}..{max(dxs):+.2f}  best-shift residual mean|d| {np.mean(e):.2f} max {np.max(e):.2f}')
