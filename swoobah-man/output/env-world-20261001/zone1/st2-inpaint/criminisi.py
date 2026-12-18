import numpy as np, cv2
from scipy import ndimage as ndi
def criminisi(img,unk,src_ok,r=4,seed=0,max_iter=5000,lam_dir=1.0,verbose=False):
    """Exemplar inpainting (Criminisi 2004). img HxWx3 float; unk bool mask to fill; src_ok bool: pixels allowed as source."""
    H,W=unk.shape; img=img.astype(np.float32).copy(); unk=unk.copy(); C=(~unk).astype(np.float32)
    k=2*r+1
    # valid source patch centres: whole patch inside src_ok
    sv=ndi.minimum_filter(src_ok.astype(np.uint8),size=k,mode='constant',cval=0).astype(bool)
    valid=np.zeros((H-k+1,W-k+1),bool); valid=sv[r:H-r,r:W-r]
    it=0
    while unk.any() and it<max_iter:
        it+=1
        known=~unk
        er=ndi.binary_erosion(known,iterations=1)
        front=known&~er & ndi.binary_dilation(unk,iterations=1)
        front=ndi.binary_dilation(unk,iterations=1)&known
        # unknown-boundary: unknown pixels adjacent to known
        bnd=unk&ndi.binary_dilation(known,iterations=1)
        ys,xs=np.nonzero(bnd)
        if len(ys)==0: break
        gray=img.mean(-1); 
        gy,gx=np.gradient(np.where(known,gray,0)); 
        m=known.astype(np.float32); my,mx=np.gradient(ndi.gaussian_filter(m,1.0))
        # confidence
        Cs=ndi.uniform_filter(C,size=k,mode='constant')
        best=-1;bp=None
        # normal n ~ -(grad of known mask), isophote ~ perpendicular to image gradient (valid only where known)
        nl=np.hypot(mx,my)+1e-6; nx=-mx/nl; ny=-my/nl
        gmag=np.hypot(gx,gy)
        # isophote at boundary: take max gradient in patch
        gx_s=ndi.gaussian_filter(gx,1.0); gy_s=ndi.gaussian_filter(gy,1.0)
        iso_x=-gy_s; iso_y=gx_s
        D=np.abs(iso_x*nx+iso_y*ny)/255.0+0.001
        Pm=Cs[ys,xs]*(1+lam_dir*D[ys,xs]*10)
        j=int(np.argmax(Pm)); py,px=ys[j],xs[j]
        y0=max(py-r,0);y1=min(py+r+1,H);x0=max(px-r,0);x1=min(px+r+1,W)
        # shift so patch full size (clamp)
        if y1-y0<k: 
            if y0==0: y1=k
            else: y0=H-k; y1=H
        if x1-x0<k:
            if x0==0: x1=k
            else: x0=W-k; x1=W
        tp=img[y0:y1,x0:x1]; tk=known[y0:y1,x0:x1]
        mask=np.repeat(tk[...,None].astype(np.float32),3,2)
        res=cv2.matchTemplate(img,tp,cv2.TM_SQDIFF,mask=mask)   # shape (H-k+1,W-k+1), top-left positions
        res=np.where(valid,res,np.inf)
        # forbid identical patch location
        by,bx=np.unravel_index(np.argmin(res),res.shape)
        sp=img[by:by+k,bx:bx+k]
        u=unk[y0:y1,x0:x1]
        tp[u]=sp[u]
        img[y0:y1,x0:x1]=tp
        c_new=Cs[py,px]
        Cc=C[y0:y1,x0:x1]; Cc[u]=c_new
        unk[y0:y1,x0:x1]=False
        if verbose and it%50==0: print(it,unk.sum())
    return img
