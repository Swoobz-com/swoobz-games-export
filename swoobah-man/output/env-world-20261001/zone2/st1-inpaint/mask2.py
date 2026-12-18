from common import *
w=PLATE[Y0:Y1,X0:X1]; L=lab(w); Lc,A,B=L[...,0],L[...,1],L[...,2]
H,W=Lc.shape
yy,xx=np.mgrid[Y0:Y1,X0:X1]
m=np.load('m_raw.npy')
m&=~((xx>958)&(yy<112))            # light column face at top right is wall
m&=~((xx<918))
core=ndi.binary_closing(m,structure=disk(5))
core=ndi.binary_opening(core,structure=disk(2))
lab_,n=ndi.label(core); sz=ndi.sum(core,lab_,range(1,n+1)); keep=np.isin(lab_,[i+1 for i,s in enumerate(sz) if s>=60])
core=ndi.binary_fill_holes(keep)
mask=ndi.binary_dilation(core,structure=disk(4))
# sparks: keep (saturated orange cores) - not part of mask
spark=(A>40)&(B>22)&(yy>=205)&(xx>=940)&(xx<=1000)
spark=ndi.binary_dilation(spark,structure=disk(1))
np.save('mask_core.npy',core); np.save('mask_full.npy',mask); np.save('spark.npy',spark)
def contour(m): return m&~ndi.binary_erosion(m)
k=3
big=np.asarray(Image.fromarray(w.astype(np.uint8)).resize((W*k,H*k),Image.LANCZOS)).copy()
for mm,col in ((core,(0,255,0)),(mask,(255,255,0)),(spark,(0,200,255))):
    c=contour(mm); cb=np.kron(c,np.ones((k,k),bool)); cb&=~ndi.binary_erosion(np.kron(mm,np.ones((k,k),bool)),iterations=0) if False else cb
    # draw outline only on outer rim of upscaled mask
    up_=np.kron(mm,np.ones((k,k),bool)); rim=up_&~ndi.binary_erosion(up_)
    big[rim]=col
Image.fromarray(big).save('mask2_dbg_x3.png'); print(core.sum(),mask.sum(),spark.sum())
