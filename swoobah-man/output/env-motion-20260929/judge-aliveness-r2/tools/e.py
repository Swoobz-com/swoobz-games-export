import os,sys,json,numpy as np
sys.path.insert(0,os.path.dirname(__file__))
from lab import *
from PIL import Image
T=os.environ['TEMP']+'/judge-alive-r2'
G=r"C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-motion-20260929"
s=json.load(open(G+'/build-r2/setup.json'))
ev=s['spark_events']; sites=s['spark_sites']
print(str(ev[0])[:200], str(sites[0])[:100])
frames=[6,107,204,305,374,457,572,655]
tiles=[]
for e,f in zip(ev,frames):
    si=e['site'] if isinstance(e,dict) else e[1]
    x,y=(sites[si][:2] if isinstance(sites[si],list) else (sites[si]['x'],sites[si]['y']))
    for ff in (max(f-12,0)+ (40 if f<12 else 0),f):
        im=Image.open(T+f'/desktop-full/f{ff+1:04d}.png').crop((int(x)-40,int(y)-25,int(x)+40,int(y)+25))
        tiles.append(im)
o=Image.new('RGB',(4*(160+4)*2//2*1,1))
W,H=80,50; o=Image.new('RGB',((W*2+6)*4*2//2, (H*2+4)*4))
o=Image.new('RGB',(4*(2*W+2)*2//2+20,4*(H+2)*2))
o=Image.new('RGB',((W+2)*4, (H+2)*4))
for k,im in enumerate(tiles): o.paste(im,((k%4)*(W+2),(k//4)*(H+2)))
o.resize((o.size[0]*2,o.size[1]*2),Image.NEAREST).save(T+'/an/sparks1x_nearest2.png')
# phone stats
red=load(T+'/phone-reduced/f0001.png'); R,Gc,B=red[...,0]*255,red[...,1]*255,red[...,2]*255
pool=(R>150)&(R-B>100)&(Gc<200)
A=np.stack([Lstar(load(T+f'/phone-full/s{i:04d}.png'))[pool] for i in range(1,121)])
for lagf,lab in ((10,'1s'),(30,'3s')):
    d=np.abs(A[lagf:]-A[:-lagf]); print('phone lag',lab,'mean %.2f p95 %.2f >3 %.1f%% >5 %.1f%%'%(d.mean(),np.percentile(d,95),100*(d>3).mean(),100*(d>5).mean()))
