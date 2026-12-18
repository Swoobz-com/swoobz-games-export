import os,sys,numpy as np
sys.path.insert(0,os.path.dirname(__file__))
from lab import *
T=os.environ['TEMP']+'/judge-alive-0929'
mp=np.load(T+'/an/mp.npy'); pool=np.load(T+'/an/pool.npy')
still=Lstar(load(T+'/desktop-reduced/f0001.png'))
hot=pool&(still>65)
print('hot px',hot.sum())
A=mp[:,hot]
print('mp4 hotspot peak over still: p99 %.2f max %.2f ; per-px range p50 %.2f p95 %.2f'%(np.percentile(A.max(0)-still[hot],99),(A.max(0)-still[hot]).max(),np.percentile(A.max(0)-A.min(0),50),np.percentile(A.max(0)-A.min(0),95)))
# reduced pools: temporal std over sampled frames
R=np.stack([Lstar(load(T+f'/desktop-reduced/f{i+1:04d}.png'))[pool] for i in range(0,720,60)])
print('reduced pool per-px range p50 %.2f p95 %.2f (encoder noise)'%tuple(np.percentile(R.max(0)-R.min(0),[50,95])))
