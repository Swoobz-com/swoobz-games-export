"""Metrics, same instrument as zone-1 t7 (metrics_st2.py): pair_stats on the alpha border vs the plate ring. Every number is computed from the PNG on disk."""
import numpy as np, json, sys
from common import *
PNG=sys.argv[1] if len(sys.argv)>1 else 'ST1-wall.new.png'
pj=json.load(open('patch.json')); PX,PY,PW,PH=pj['x'],pj['y'],pj['w'],pj['h']
patch=np.asarray(Image.open(PNG)).astype(np.float64)
assert patch.shape==(PH,PW,4)
def apply_patch(plate,p,x=PX,y=PY):
    out=plate.copy(); a=p[...,3:4]/255.0
    out[y:y+p.shape[0],x:x+p.shape[1]]=p[...,:3]*a+out[y:y+p.shape[0],x:x+p.shape[1]]*(1-a); return out
COMP=apply_patch(PLATE,patch)
A=np.zeros(PLATE.shape[:2]); A[PY:PY+PH,PX:PX+PW]=patch[...,3]/255.0
def pair_stats(img,Aband,Bband,minsat=0.12):
    d,idx=ndi.distance_transform_edt(~Bband,return_indices=True)
    ys,xs=np.nonzero(Aband); qy=idx[0][ys,xs]; qx=idx[1][ys,xs]
    L=lab(img)[...,0]; h,s,v=hue(img)
    dL=np.abs(L[ys,xs]-L[qy,qx]); ok=(s[ys,xs]>minsat)&(s[qy,qx]>minsat)
    dH=hdist(h[ys,xs],h[qy,qx])[ok]
    return dict(n=int(len(ys)),dL=float(dL.mean()),dH=float(dH.mean()),dL_med=float(np.median(dL)),dH_med=float(np.median(dH)),sep=float(d[ys,xs].mean()))
def seam_table(plate,comp):
    S=A>0.004; K=A>=0.999; out={}
    din=ndi.distance_transform_edt(K); dout=ndi.distance_transform_edt(~S)
    Aband=K&(din<=4); Bband=(~S)&(dout<=4)&(dout>=1); Cband=(~S)&(dout>=9)&(dout<=12)
    out['alpha_border']=pair_stats(comp,Aband,Bband); out['ring_baseline']=pair_stats(plate,Bband,Cband)
    mod=np.abs(comp-plate).max(-1)>12
    mod=ndi.binary_closing(mod,structure=disk(2)); mod=ndi.binary_fill_holes(mod)
    din2=ndi.distance_transform_edt(mod); dout2=ndi.distance_transform_edt(~mod)
    A2=mod&(din2<=4); B2=(~mod)&(dout2>=1)&(dout2<=4); C2=(~mod)&(dout2>=9)&(dout2<=12)
    out['strict_border']=pair_stats(comp,A2,B2); out['strict_ring_baseline']=pair_stats(plate,B2,C2)
    out['modified_px']=int(mod.sum()); return out
res={'png':PNG,'patch':pj,'alpha_gt0':int((patch[...,3]>0).sum()),'alpha_full':int((patch[...,3]>=254).sum())}
res['seam']=seam_table(PLATE,COMP)
# ---- (a) plume residue: same style as zone-1 plume_cluster_test, plus a beige-signature test
mfull=np.zeros(PLATE.shape[:2],bool); mfull[Y0:Y1,X0:X1]=np.load('mask_final.npy')
core=np.zeros(PLATE.shape[:2],bool); core[Y0:Y1,X0:X1]=np.load('mask_core_final.npy')
spark=np.zeros(PLATE.shape[:2],bool); spark[Y0:Y1,X0:X1]=np.load('mask_final.npy')&False
Lp=lab(PLATE); Lc=lab(COMP)
yy,xx=np.mgrid[:PLATE.shape[0],:PLATE.shape[1]]
bands={'wall':(yy<137),'ledge':(yy>=137)&(yy<188),'lane':(yy>=188)}
ringm=ndi.binary_dilation(mfull,structure=disk(16))&~ndi.binary_dilation(mfull,structure=disk(5))
ringm&=~ndi.binary_dilation((Lp[...,1]>38)&(Lp[...,2]>25),structure=disk(3))
ringm&=(yy>=Y0)&(yy<Y1)&(xx>=X0)&(xx<X1)
reg=ndi.binary_dilation(mfull,structure=disk(2))                 # region under test = whole patch footprint (+2 px)
satur=(Lp[...,1]>40)&(Lp[...,2]>22)                              # lava / embers / vein: not plume
FEAT=np.zeros(PLATE.shape[:2],bool); FEAT[Y0:Y1,X0:X1]=np.load('features_win.npy')   # intentional authored features: embers kept, vein/joint continuation, lit rim
def resid(Lab_,img,excl=None):
    out={}
    tot=np.zeros(PLATE.shape[:2],bool)
    R=np.maximum(img[...,0],20); gr=img[...,1]/R
    for nm,bm in bands.items():
        rm=ringm&bm
        p95L=np.percentile(Lp[...,0][rm],95); p95b=np.percentile(Lp[...,2][rm],95); p95g=np.percentile(gr[rm] if False else (PLATE[...,1]/np.maximum(PLATE[...,0],20))[rm],95)
        m=reg&bm&~satur&(~excl if excl is not None else True)&((Lab_[...,0]>p95L+3)|(Lab_[...,2]>p95b+3)|((gr>p95g+0.05)&(img[...,0]>100)))
        tot|=m
        l_,n=ndi.label(m); sz=ndi.sum(m,l_,range(1,n+1)) if n else np.array([])
        out[nm]=dict(px=int(m.sum()),clusters_ge4=int((sz>=4).sum()),largest=int(sz.max()) if n else 0,p95L=float(p95L),p95b=float(p95b),p95_GR=float(p95g),ring_n=int(rm.sum()))
    l_,n=ndi.label(tot); sz=ndi.sum(tot,l_,range(1,n+1)) if n else np.array([])
    out['all']=dict(px=int(tot.sum()),clusters_ge4=int((sz>=4).sum()),largest=int(sz.max()) if n else 0)
    return out
res['residue']={'before':resid(Lp,PLATE),'after_all':resid(Lc,COMP),'after_excl_authored_features':resid(Lc,COMP,FEAT),'before_excl_authored_features':resid(Lp,PLATE,FEAT)}
# beige-plume signature: strict seed region (b*>11 & L>24) pixel count in window
def sig(Lab_): 
    m=reg&~satur&(Lab_[...,2]>11)&(Lab_[...,0]>24); return int(m.sum())
res['beige_sig_px']={'before':sig(Lp),'after':sig(Lc),'after_excl_features':int((reg&~satur&~FEAT&(Lc[...,2]>11)&(Lc[...,0]>24)).sum())}
fm=mfull&~FEAT
res['brightest_channel_in_fill_excl_features']=dict(max=float(COMP[fm].max(-1).max()),p99=float(np.percentile(COMP[fm].max(-1),99)),mean=float(COMP[fm].max(-1).mean()),n=int(fm.sum()))
# outside-footprint identity: composite == plate where alpha==0
res['changed_px_where_alpha0']=int((np.abs(COMP-PLATE).max(-1)[A==0]>0).sum())
res['changed_px_total_gt1']=int((np.abs(COMP-PLATE).max(-1)>1).sum())
json.dump(res,open('numbers.json','w'),indent=1)
print(json.dumps({k:res[k] for k in ('seam','residue','beige_sig_px','brightest_channel_in_fill_excl_features','changed_px_where_alpha0')},indent=1))
np.save('COMP.npy',COMP)
