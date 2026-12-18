import numpy as np, json
from PIL import Image
from scipy import ndimage as ndi
from skimage import color
import compose as C
import build_st2 as B
HERE='C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/zone1/'
M=np.load(HERE+'plates/_wall_masks.npz')
def lab(rgb): return color.rgb2lab(np.clip(rgb,0,255)/255.0)
def hue(rgb):
    h=color.rgb2hsv(np.clip(rgb,0,255)/255.0); return h[...,0]*360.0,h[...,1],h[...,2]
def hdist(a,b): d=np.abs(a-b)%360; return np.minimum(d,360-d)
def full_alpha(rgba):
    A=np.zeros(C.PLATE.shape[:2]); A[C.PY:C.PY+C.PH,C.PX:C.PX+C.PW]=rgba[...,3]/255.0; return A
def pair_stats(img,A_band,B_band,minsat=0.12):
    """pair every pixel of band A with its nearest pixel in band B; mean |dHue| (deg, pairs with S>minsat both) and |dL*|"""
    d,idx=ndi.distance_transform_edt(~B_band,return_indices=True)
    ys,xs=np.nonzero(A_band); qy=idx[0][ys,xs]; qx=idx[1][ys,xs]
    L=lab(img)[...,0]; h,s,v=hue(img)
    dL=np.abs(L[ys,xs]-L[qy,qx]); ok=(s[ys,xs]>minsat)&(s[qy,qx]>minsat)
    dH=hdist(h[ys,xs],h[qy,qx])[ok]
    return dict(n=int(len(ys)),dL=float(dL.mean()),dH=float(dH.mean()),dL_med=float(np.median(dL)),dH_med=float(np.median(dH)),sep=float(d[ys,xs].mean()))
def seam_table(plate,rgba,name):
    A=full_alpha(rgba)
    comp=C.apply_patch(plate,rgba)
    S=A>0.004; K=A>=0.999
    out={}
    # (i) patch-alpha border: inside band (core, 1..4 px in) vs plate ring just outside the feather (1..4 px out), baseline ring(1..4) vs ring(9..12)
    din=ndi.distance_transform_edt(K); dout=ndi.distance_transform_edt(~S)
    Aband=K&(din<=4)
    Bband=(~S)&(dout<=4)&(dout>=1)
    Cband=(~S)&(dout>=9)&(dout<=12)
    out['alpha_border']=pair_stats(comp,Aband,Bband)
    out['ring_baseline']=pair_stats(plate,Bband,Cband)
    # (ii) strict: boundary of the substantially modified region (|dRGB|>12)
    mod=np.abs(comp-plate).max(-1)>12
    mod=ndi.binary_closing(mod,structure=B.disk(2)); mod=ndi.binary_fill_holes(mod)
    din2=ndi.distance_transform_edt(mod); dout2=ndi.distance_transform_edt(~mod)
    A2=mod&(din2<=4); B2=(~mod)&(dout2>=1)&(dout2<=4)&~(ndi.binary_dilation(mod,iterations=1)&False); C2=(~mod)&(dout2>=9)&(dout2<=12)
    out['strict_border']=pair_stats(comp,A2,B2)
    out['strict_ring_baseline']=pair_stats(plate,B2,C2)
    out['modified_px']=int(mod.sum())
    return out,comp
def plume_cluster_test(plate,comp,rgba):
    """clusters brighter than the neighbour wall's L* p95 inside the plume region (old plume mask U veil zone), connected comps size>=4"""
    lab_c=lab(comp)[...,0]; lab_p=lab(plate)[...,0]
    plume=M['plume']|(np.pad(np.zeros((1,1),bool),0) if False else False)
    sup=full_alpha(rgba)>0.004
    ring=ndi.binary_dilation(M['wall_hole'],iterations=22)&~ndi.binary_dilation(M['wall_hole'],iterations=6)
    R=plate[...,0];G=plate[...,1]
    ring&=(R<150)&(G<0.45*R)&(R>40)          # unlit wall only (no lava cracks / glow)
    p95=np.percentile(lab_p[ring],95)
    res={'ring_n':int(ring.sum()),'wall_L_p95':float(p95),'wall_L_p50':float(np.percentile(lab_p[ring],50))}
    for nm,L in (('plate_before',lab_p),('after',lab_c)):
        m=plume&(L>p95)
        lab_,n=ndi.label(m); sizes=ndi.sum(m,lab_,range(1,n+1)) if n else np.array([])
        res[nm]=dict(px=int(m.sum()),clusters_ge4=int((sizes>=4).sum()),largest=int(sizes.max()) if n else 0,plume_px=int(plume.sum()),maxL=float(L[plume].max()),meanL=float(L[plume].mean()))
    return res
