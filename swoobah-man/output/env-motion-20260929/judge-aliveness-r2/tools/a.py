import os,sys,numpy as np
sys.path.insert(0,os.path.dirname(__file__))
from lab import *
from PIL import Image
T=os.environ['TEMP']+'/judge-alive-r2'
G=r"C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-motion-20260929"
red=load(T+'/desktop-reduced/f0001.png'); R,Gc,B=red[...,0]*255,red[...,1]*255,red[...,2]*255
pool=(R>150)&(R-B>100)&(Gc<200); Ls=Lstar(red)
hot=np.load(G+'/build-r2/hot-desktop.npy'); print('hot npy',hot.shape,hot.dtype,hot.sum())
idx=list(range(0,720,5))
A=np.stack([Lstar(load(T+f'/desktop-full/f{i+1:04d}.png')) for i in idx])
np.save(T+'/an/A.npy',A)
for lagf,lab in ((3,'250ms'),(12,'1s'),(36,'3s')):
    d=np.abs(A[lagf:]-A[:-lagf])[:,pool]
    print('desk lag',lab,'mean %.2f p95 %.2f >2 %.1f%% >3 %.1f%% >5 %.1f%%'%(d.mean(),np.percentile(d,95),100*(d>2).mean(),100*(d>3).mean(),100*(d>5).mean()))
h=hot.astype(bool) if hot.shape==pool.shape else None
if h is not None:
    still_pool=pool&~h
    rng=(A.max(0)-A.min(0))
    print('frozen share of pool px %.1f%%'%(100*(h&pool).sum()/pool.sum()))
    print('range hot p50 %.2f p95 %.2f | flowing pool p50 %.2f p95 %.2f'%(np.percentile(rng[h],50),np.percentile(rng[h],95),np.percentile(rng[still_pool],50),np.percentile(rng[still_pool],95)))
    # visual: std map
    s=A.std(0); Image.fromarray(np.clip(s*25,0,255).astype(np.uint8)).save(T+'/an/std.png')
d=A[36+36]-A[36]; Image.fromarray(np.clip(128+d*8,0,255).astype(np.uint8)).save(T+'/an/diff3s.png')
