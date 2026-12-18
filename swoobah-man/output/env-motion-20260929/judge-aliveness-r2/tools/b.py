import os,numpy as np
from PIL import Image
from scipy import ndimage as ndi
T=os.environ['TEMP']+'/judge-alive-r2'
G=r"C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-motion-20260929"
A=np.load(T+'/an/A.npy'); hot=np.load(G+'/build-r2/hot-desktop.npy')
rng=A.max(0)-A.min(0)
dist=ndi.distance_transform_edt(~hot)
red=np.asarray(Image.open(T+'/desktop-reduced/f0001.png').convert('RGB')).astype(int)
pool=(red[...,0]>150)&(red[...,0]-red[...,2]>100)&(red[...,1]<200)
for a,b in ((0,0.5),(0.5,2),(2,3),(3,4),(4,6),(6,9),(9,14),(14,25)):
    m=pool&(dist>a)&(dist<=b) if a>0 else hot
    print('dist %s-%s px: n %d range p50 %.2f p90 %.2f'%(a,b,m.sum(),np.percentile(rng[m],50),np.percentile(rng[m],90)))
lab,n=ndi.label(hot); sizes=ndi.sum(hot,lab,range(1,n+1)); print('hot islands',n,'size px p50 %.0f p90 %.0f max %.0f'%(np.percentile(sizes,50),np.percentile(sizes,90),sizes.max()))
# biggest island location
k=np.argmax(sizes)+1; ys,xs=np.where(lab==k); print('biggest at',xs.mean(),ys.mean())
