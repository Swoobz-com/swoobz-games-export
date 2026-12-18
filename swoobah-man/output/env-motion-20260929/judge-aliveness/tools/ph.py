import os,sys,numpy as np
sys.path.insert(0,os.path.dirname(__file__))
from lab import *
from PIL import Image
T=os.environ['TEMP']+'/judge-alive-0929'
im=Image.open(T+'/phone-full/f0001.png'); im.resize((390,844),Image.LANCZOS).save(T+'/an/phone_css.png')
# motion stats on phone: pool mask from reduced, frames every 5
red=load(T+'/phone-reduced/f0001.png'); R,Gc,B=red[...,0]*255,red[...,1]*255,red[...,2]*255
pool=(R>150)&(R-B>100)&(Gc<200)
print('phone pool share %.1f%%'%(100*pool.mean()))
idx=list(range(0,720,6))
A=np.stack([Lstar(load(T+f'/phone-full/f{i+1:04d}.png'))[pool] for i in idx])
for lagf,lab in ((10,'1s'),(30,'3s')):
    d=np.abs(A[lagf:]-A[:-lagf]); print('phone lag',lab,'mean %.2f p95 %.2f >2 %.1f%% >3 %.1f%%'%(d.mean(),np.percentile(d,95),100*(d>2).mean(),100*(d>3).mean()))
# does follow-cam move? compare reduced frames far apart outside pools
r2=Lstar(load(T+'/phone-reduced/f0361.png')); r1=Lstar(red)
print('phone reduced f1 vs f361 mean|dL| whole frame %.2f'%np.abs(r1-r2).mean())
