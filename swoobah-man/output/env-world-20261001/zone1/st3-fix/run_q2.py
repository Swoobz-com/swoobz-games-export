import sys,time
from st3_lib import *
B=int(sys.argv[1]); seed=int(sys.argv[2]); topk=int(sys.argv[3]); tag=sys.argv[4]
d=np.load('hole.npz'); hole=d['hole']; mutable=d['mutable']
t=time.time()
c,label,srcmap=quilt(hole,mutable,(1700,300,2700,900),B=B,topk=topk,seed=seed,log=False,allow_lava_below=int(sys.argv[5]),weights=(1,float(sys.argv[6])))
print('quilt t',time.time()-t, srcmap)
out,om=poisson_stitch(c,label,srcmap)
print('poisson t',time.time()-t)
out=np.clip(out,0,255).astype(np.uint8)
np.savez(f'q_{tag}.npz',out=out,om=om,label=label)
x0,y0,x1,y1=2000,450,2230,670
Image.fromarray(np.clip(c,0,255).astype(np.uint8)[y0:y1,x0:x1]).resize(((x1-x0)*3,(y1-y0)*3),Image.LANCZOS).save(f'q_{tag}_raw_x3.png')
Image.fromarray(out[y0:y1,x0:x1]).resize(((x1-x0)*4,(y1-y0)*4),Image.LANCZOS).save(f'q_{tag}_x4.png')
