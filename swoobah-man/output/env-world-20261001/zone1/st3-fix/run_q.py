import sys,time
from st3_lib import *
B=int(sys.argv[1]); seed=int(sys.argv[2]); topk=int(sys.argv[3]); tag=sys.argv[4]
v=veil_mask()
hole=ndi.binary_dilation(v,structure=disk(4))
mutable=ndi.binary_dilation(hole,structure=disk(6))
print('hole px',hole.sum(),'bbox',np.nonzero(hole.any(0))[0][[0,-1]],np.nonzero(hole.any(1))[0][[0,-1]])
t=time.time()
c=quilt(hole,mutable,(1930,400,2330,720),B=B,topk=topk,seed=seed,log=False)
print('t',time.time()-t)
out=np.clip(c,0,255).astype(np.uint8)
Image.fromarray(out).save(f'q_{tag}.png')
x0,y0,x1,y1=2000,450,2230,670
Image.fromarray(out[y0:y1,x0:x1]).resize(((x1-x0)*4,(y1-y0)*4),Image.LANCZOS).save(f'q_{tag}_x4.png')
np.savez('hole.npz',hole=hole,mutable=mutable,veil=v)
