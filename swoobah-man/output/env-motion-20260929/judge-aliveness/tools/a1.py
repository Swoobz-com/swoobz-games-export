import sys,os,numpy as np
sys.path.insert(0,os.path.dirname(__file__))
from lab import *
T=os.environ['TEMP']+'/judge-alive-0929'
SRC=r"C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-motion-20260929/frames/desktop-full"
red=load(T+'/desktop-reduced/f0001.png')
R,Gc,B=red[...,0]*255,red[...,1]*255,red[...,2]*255
pool=(R>150)&(R-B>100)&(Gc<200)
Lred=Lstar(red)
print('pool px',pool.sum(),'share %.1f%%'%(100*pool.mean()))
# load subset
idx=list(range(0,720,5))
mp=np.stack([Lstar(load(T+'/desktop-full/f%04d.png'%(i+1))) for i in idx])
png=np.stack([Lstar(load(SRC+'/f%04d.png'%i)) for i in idx])
np.save(T+'/an/mp.npy',mp); np.save(T+'/an/png.npy',png); np.save(T+'/an/pool.npy',pool)
for name,A in (('png',png),('mp4',mp)):
    rng=A.max(0)-A.min(0); std=A.std(0)
    pr=rng[pool]
    print(name,'pool temporal range L* p50 %.2f p90 %.2f p99 %.2f ; std p50 %.2f p90 %.2f'%(np.percentile(pr,50),np.percentile(pr,90),np.percentile(pr,99),np.percentile(std[pool],50),np.percentile(std[pool],90)))
    for lagf,lab in ((3,'250ms'),(12,'1s'),(36,'3s')):
        d=np.abs(A[lagf:]-A[:-lagf])[:,pool]
        print('  lag',lab,'mean|dL| %.2f p95 %.2f  share>2 %.1f%% >3 %.1f%% >5 %.1f%%'%(d.mean(),np.percentile(d,95),100*(d>2).mean(),100*(d>3).mean(),100*(d>5).mean()))
# encode fidelity: 1s diff field correlation
dp=(png[12:]-png[:-12])[:,pool].ravel(); dm=(mp[12:]-mp[:-12])[:,pool].ravel()
print('1s diff corr png vs mp4 %.3f ; ratio of std %.3f'%(np.corrcoef(dp,dm)[0,1],dm.std()/dp.std()))
# static encode error
e=np.abs(png[0]-mp[0])[pool]; print('frame0 abs err in pools mean %.2f p95 %.2f'%(e.mean(),np.percentile(e,95)))
# reduced mp4 vs itself across time (encoder noise floor)
r1=Lstar(load(T+'/desktop-reduced/f0001.png')); r2=Lstar(load(T+'/desktop-reduced/f0361.png'))
d=np.abs(r1-r2)[pool]; print('reduced mp4 noise floor 6s apart: mean %.2f p95 %.2f share>2 %.1f%%'%(d.mean(),np.percentile(d,95),100*(d>2).mean()))
print('pool L* still p10 %.1f p50 %.1f p90 %.1f'%tuple(np.percentile(Lred[pool],[10,50,90])))
