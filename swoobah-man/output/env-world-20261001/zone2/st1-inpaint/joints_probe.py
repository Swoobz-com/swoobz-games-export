from common import *
P=PLATE; m=np.zeros(P.shape[:2],bool); m[Y0:Y1,X0:X1]=np.load('mask_final.npy')
pj=json.load(open('patch.json')) if False else None
L=lab(P)[...,0]; Lloc=ndi.gaussian_filter(L,4)
joint=(L<Lloc-5)&(L<19)
yy,xx=np.mgrid[:P.shape[0],:P.shape[1]]
zone=(yy>=190)&(yy<=262)&(xx>=900)&(xx<=1020)
j=joint&zone
lab_,n=ndi.label(j,structure=np.ones((3,3)))
near=ndi.binary_dilation(m,structure=disk(3))
for i in range(1,n+1):
    c=lab_==i
    if c.sum()<8: continue
    ys,xs=np.nonzero(c)
    print(i,c.sum(),(xs.min(),ys.min(),xs.max(),ys.max()),'touches_mask3',bool((c&near).any()),'inside_mask',int((c&m).sum()))
