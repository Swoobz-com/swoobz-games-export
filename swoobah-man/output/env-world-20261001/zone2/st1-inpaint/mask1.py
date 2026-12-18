from common import *
w=PLATE[Y0:Y1,X0:X1]; L=lab(w); Lc,A,B=L[...,0],L[...,1],L[...,2]
H,W=Lc.shape
yy,xx=np.mgrid[Y0:Y1,X0:X1]
sm=lambda x:ndi.gaussian_filter(x,1.0)
Ls,Bs=sm(Lc),sm(B)
# upper plume + body: b* high or L high vs wall; restrict to plume bbox
box=(xx>=912)&(xx<=1000)&(yy>=72)&(yy<=215)
m_up=box&(((Bs>11.0)&(Ls>24))|(Ls>34))
# vent disc and glow: bbox below
box2=(xx>=935)&(xx<=1005)&(yy>=196)&(yy<=252)
m_dn=box2&((Ls>38)|((Bs>13)&(Ls>30)))
m=m_up|m_dn
# exclude lava vein pixels (saturated orange: a*>40)
vein=(A>38)&(B>25)
m&=~vein
np.save('m_raw.npy',m)
ov=w.copy(); ov[m]=ov[m]*0.4+np.array([0,255,0])*0.6
Image.fromarray(np.concatenate([w,ov],1).astype(np.uint8)).resize((W*2*2,H*2)).save('mask1_dbg.png')
print(m.sum())
