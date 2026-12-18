from common import *
w=PLATE[Y0:Y1,X0:X1]; L=lab(w); Lc,A,B=L[...,0],L[...,1],L[...,2]
H,W=Lc.shape
yy,xx=np.mgrid[Y0:Y1,X0:X1]
sm=lambda x:ndi.gaussian_filter(x,0.8)
Ls,Bs=sm(Lc),sm(B)
vein=(A>38)&(B>25)
core=np.load('mask_core.npy')                     # seeds (strict plume body, b*>11)
excl=((xx>958)&(yy<112))|(xx<915)
upper=yy<198
lo_up=upper&(Bs>5.5)&(Ls>19)&~vein&~excl
lo_dn=(~upper)&((Ls>34)|((Bs>11)&(Ls>26)))&~vein&~excl&(xx>=935)&(xx<=1005)&(yy<=252)
lo=lo_up|lo_dn
# hysteresis: connected to seeds, but no further than 9 px from the seeds
grow=ndi.binary_propagation(core,mask=lo|core)
grow&=ndi.binary_dilation(core,structure=disk(9))
grow=ndi.binary_closing(grow,structure=disk(4))
grow=ndi.binary_fill_holes(grow)
grow=ndi.binary_opening(grow,structure=disk(2))
mask=ndi.binary_dilation(grow,structure=disk(3))&~excl
np.save('mask_core3.npy',grow); np.save('mask_full3.npy',mask)
k=3
big=np.asarray(Image.fromarray(w.astype(np.uint8)).resize((W*k,H*k),Image.LANCZOS)).copy()
spark=np.load('spark.npy')
for mm,col in ((grow,(0,255,0)),(mask,(255,255,0)),(spark,(0,200,255))):
    up_=np.kron(mm,np.ones((k,k),bool)); rim=up_&~ndi.binary_erosion(up_); big[rim]=col
Image.fromarray(big).save('mask3_dbg_x3.png'); print(grow.sum(),mask.sum())
