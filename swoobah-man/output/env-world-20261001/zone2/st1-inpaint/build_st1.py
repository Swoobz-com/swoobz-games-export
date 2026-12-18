"""ST1 baked-plume removal (inpaintotty, deterministic numpy, $0). Window = plate[Y0:Y1, X0:X1]."""
import numpy as np, json
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
from scipy import sparse
from scipy.sparse.linalg import spsolve
from common import *
import cv2, os
GRAIN_K=float(os.environ.get('GRAIN_K','1.0')); GRAIN_CORR=float(os.environ.get('GRAIN_CORR','0.0')); CHROMA_W=float(os.environ.get('CHROMA_W','0.8'))
w=PLATE[Y0:Y1,X0:X1].copy(); H,W=w.shape[:2]
yy,xx=np.mgrid[Y0:Y1,X0:X1]
def poly(pts):
    im=Image.new('L',(W,H),0); ImageDraw.Draw(im).polygon([(x-X0,y-Y0) for x,y in pts],fill=1); return np.asarray(im).astype(bool)
def line(pts,width=1.0):
    im=Image.new('L',(W,H),0); ImageDraw.Draw(im).line([(x-X0,y-Y0) for x,y in pts],fill=1,width=int(width)); return np.asarray(im).astype(bool)

# ---------------- 1. mask ----------------
core3=np.load('mask_core3.npy')
_L=lab(w); spark=(_L[...,1]>40)&(_L[...,2]>22)&(yy>=205)&(xx>=940)&(xx<=1000)
spark=ndi.binary_fill_holes(ndi.binary_closing(spark,structure=disk(2)))
spark=ndi.binary_dilation(spark,structure=disk(2))
add=poly([(944,105),(963,105),(966,119),(948,119)])|poly([(955,82),(963,82),(963,106),(955,106)]) \
   |poly([(927,158),(952,158),(953,200),(930,198),(926,182)])
add|=poly([(916,106),(938,106),(940,140),(916,140)])
mask_core=ndi.binary_fill_holes(ndi.binary_closing(core3|add,structure=disk(3)))
mask=ndi.binary_dilation(mask_core,structure=disk(4))
# vent-disc halo (orange tint around the pale disc): extra 4 px below y 196
mask|=ndi.binary_dilation(mask_core&(yy>=196),structure=disk(7))
mask&=~((xx<912)|(xx>1008)|(yy<76))
mask|=ndi.binary_dilation(spark,structure=disk(2))&(ndi.binary_dilation(mask,structure=disk(6)))   # sparks: their glow halo goes, cores come back later
Lw_=_L[...,0]; Lloc=ndi.gaussian_filter(Lw_,4)
joint=(Lw_<Lloc-5)&(Lw_<19)&(yy>=190)
joint=ndi.binary_dilation(joint,structure=disk(1))
protect=joint&mask&~ndi.binary_dilation(mask_core,structure=disk(2))&~spark
mask&=~protect
np.save('protect.npy',protect)
mask_unknown=mask.copy()
np.save('mask_final.npy',mask); np.save('mask_core_final.npy',mask_core)

# ---------------- 2. structure-guided harmonic fill ----------------
# barriers: the ledge underside / lane top edge (y~187.5) so dark ledge shadow and lit lane stone do not bleed into each other
bar=line([(918,187.5),(1000,191)],width=2)
bar|=line([(905,137),(1010,134)],width=2)         # wall/ledge top edge
bar=ndi.binary_dilation(bar,structure=disk(1))
eps=0.03
idx=-np.ones((H,W),int); ys,xs=np.nonzero(mask); idx[ys,xs]=np.arange(len(ys))
n=len(ys)
rows=[];cols=[];vals=[]; rhs=np.zeros((n,3)); diag=np.zeros(n)
for dy,dx in ((0,1),(0,-1),(1,0),(-1,0)):
    y2=ys+dy; x2=xs+dx; ok=(y2>=0)&(y2<H)&(x2>=0)&(x2<W)
    y2c=np.clip(y2,0,H-1); x2c=np.clip(x2,0,W-1)
    wgt=np.where(bar[ys,xs]|bar[y2c,x2c],eps,1.0)*ok
    unk=mask[y2c,x2c]&ok
    diag+=wgt
    sel=unk; rows+=list(np.arange(n)[sel]); cols+=list(idx[y2c,x2c][sel]); vals+=list(-wgt[sel])
    kn=ok&~unk
    rhs[kn]+=wgt[kn,None]*w[y2c[kn],x2c[kn]]
LAM=float(os.environ.get('LAM','0.006'))
_ringp=ndi.binary_dilation(mask,structure=disk(20))&~ndi.binary_dilation(mask,structure=disk(5))
_L=lab(w); _ringp&=~((_L[...,1]>38)&(_L[...,2]>25))
prior=np.zeros((n,3)); 
for _nm,_bm in {'wall':(yy<137),'ledge':(yy>=137)&(yy<188),'lane':(yy>=188)}.items():
    pc=np.median(w[_ringp&_bm],0); sel=_bm[ys,xs]; prior[sel]=pc
diag+=LAM; rhs+=LAM*prior
A=sparse.csr_matrix((vals+list(diag),(rows+list(range(n)),cols+list(range(n)))),shape=(n,n))
base=w.copy()
for c in range(3): base[ys,xs,c]=spsolve(A.tocsc(),rhs[:,c])
np.save('base_fill.npy',base)

# ---------------- 3. structure drawn on top ----------------
F=base.copy()
# ---------------- 3b. chroma regularisation to the band's own ring ratios ----------------
Fc=F.copy()
ring0=ndi.binary_dilation(mask,structure=disk(16))&~ndi.binary_dilation(mask,structure=disk(5))
lab0=lab(w); ring0&=~ndi.binary_dilation((lab0[...,1]>38)&(lab0[...,2]>25),structure=disk(3))
R0=np.maximum(w[...,0],20); G0=w[...,1]/R0; B0=w[...,2]/R0
Rf=np.maximum(F[...,0],20)
chroma={}
for nm,bm in {'wall':(yy<137),'ledge':(yy>=137)&(yy<188),'lane':(yy>=188)}.items():
    rm=ring0&bm&(w[...,0]>40)&(w[...,0]<150)
    gm,bmed=np.median(G0[rm]),np.median(B0[rm]); chroma[nm]=(float(gm),float(bmed))
    wt=CHROMA_W*ndi.gaussian_filter((mask&bm).astype(float),1.5)
    Fc[...,1]=np.where(bm,Rf*((1-wt)*(F[...,1]/Rf)+wt*gm),Fc[...,1])
    Fc[...,2]=np.where(bm,Rf*((1-wt)*(F[...,2]/Rf)+wt*bmed),Fc[...,2])
F=Fc
# 3a vein continuation: dim red line (measured: left end x~928 R~100,G~28,B~42 / right end x~980 R~82,G~21,B~38)
vp=[(917,161.2),(925,162.6),(931,164.6),(937,166.3),(946,166.7),(955,167.1),(964,167.7),(972,167.5),(981,169.0)]
S=8; big=np.zeros((H*S,W*S),np.uint8)
pts=np.array([[(x-X0)*S,(y-Y0)*S] for x,y in vp],np.int32)
cv2.polylines(big,[pts],False,255,thickness=int(1.5*S),lineType=cv2.LINE_8)
vm=cv2.resize(big,(W,H),interpolation=cv2.INTER_AREA)/255.0
core_=ndi.gaussian_filter(vm,0.45); halo_=ndi.gaussian_filter(vm,1.5)
rr=np.random.default_rng(5); mod=ndi.gaussian_filter(rr.normal(size=W),3); mod=mod/mod.std()
tt=np.clip(1-np.abs(xx[0]-(927+979)/2)/(26.0),0,1)                  # brighter toward the middle? no: keep flat, only +-
bright=np.interp(xx[0],[917,935,955,980],[110,110,122,132])+9*mod
vcol=np.stack([np.repeat(bright[None,:],H,0),np.full((H,W),38.0),np.full((H,W),42.0)],-1)
# dim halo (measured: red-brown rim ~ R 85, G 25, B 38 next to the real vein)
hcol=np.array([88.0,26.0,38.0])
ah=(np.clip(halo_*1.1,0,0.35)*mask)[...,None]; F=F*(1-ah)+hcol*ah
a=(np.clip(core_*1.15,0,1)*mask)[...,None]
F=F*(1-a)+vcol*a
np.save('F_pre_grain.npy',F)



# 3c lane-top rim (light grey streak y~185-192 left of the plume ends in the mask): clone its own columns 906..921 forward, fading out
yrow=np.arange(Y0,Y1)[:,None]
band=np.clip(1-np.abs(yrow-188.5)/5.5,0,1)**0.7
fade_x=np.clip(1-(xx[0]-921)/30.0,0,1)
rim_a=np.zeros((H,W)); rim_src=F.copy()
for x in range(922,955):
    xs_=921-((x-922)%14)
    rim_src[:,x-X0]=w[:,xs_-X0]
    rim_a[:,x-X0]=band[:,0]*fade_x[x-X0]
rim_a=ndi.gaussian_filter(rim_a,0.8)*mask
F=F*(1-rim_a[...,None])+rim_src*rim_a[...,None]

# 3d lane joint continuation: left stone-outline curve ends at the mask (x~940,y~213); the right joint (992..1001,206..222) starts at its top end (992,206.5).
# Colour/width measured on the right joint (RGB 40,19,38, ~2 px); darkness ramps from the left end (L~16) to the right end (L~9).
jp=[(936,214.0),(941,212.8),(949,212.0),(957,210.6),(966,208.2),(976,206.2),(985,205.8),(992,207.0)]
S=8; big=np.zeros((H*S,W*S),np.uint8)
pts=np.array([[(x-X0)*S,(y-Y0)*S] for x,y in jp],np.int32)
cv2.polylines(big,[pts],False,255,thickness=int(2.1*S),lineType=cv2.LINE_8)
jm=ndi.gaussian_filter(cv2.resize(big,(W,H),interpolation=cv2.INTER_AREA)/255.0,0.45)
ja=np.interp(xx[0],[936,960,992],[0.75,1.0,1.0])[None,:]*np.clip(jm*1.15,0,1)*mask*(yy>196)
F=F*(1-ja[...,None])+np.array([32.0,15.0,32.0])*ja[...,None]

_Lw=lab(w); vein_o=(_Lw[...,1]>38)&(_Lw[...,2]>25)
feat=spark|ndi.binary_dilation(vein_o,structure=disk(2))|ndi.binary_dilation(vm>0.02,structure=disk(2))|ndi.binary_dilation(jm>0.02,structure=disk(1))|(rim_a>0.05)
np.save('features_win.npy',feat); np.save('vein_line_win.npy',vm>0.02); np.save('joint_line_win.npy',jm>0.02); np.save('spark_win.npy',spark)
# ---------------- 4. grain matched per band (measured on untouched ring) ----------------
def hp(x,s=1.2): return x-ndi.gaussian_filter(x,(s,s,0))
HP=hp(w)
ringmask=ndi.binary_dilation(mask,structure=disk(22))&~ndi.binary_dilation(mask,structure=disk(5))
ringmask&=~ndi.binary_dilation((lab(w)[...,1]>38)&(lab(w)[...,2]>25),structure=disk(3))   # no lava veins
# also exclude hard joint lines: keep pixels whose |hp| small-ish -> use robust MAD
rng=np.random.default_rng(21)
Fg=F.copy(); stats={}
bands={'wall':(yy<137),'ledge':(yy>=137)&(yy<188),'lane':(yy>=188)}
for nm,bm in bands.items():
    rm=ringmask&bm
    mad=np.median(np.abs(HP[rm]-np.median(HP[rm],0)),0)*1.4826
    nz=ndi.gaussian_filter(rng.normal(size=(H,W,3)),(0.6,0.6,0)); nz=nz/nz.std((0,1))
    nz=nz*(1-GRAIN_CORR)+nz[...,:1]*GRAIN_CORR; nz=nz/nz.std((0,1))*mad*GRAIN_K
    gm=ndi.gaussian_filter((mask&bm).astype(float),1.0)[...,None]
    Fg=Fg+nz*gm; stats[nm]=dict(n=int(rm.sum()),mad=mad.round(2).tolist())
# ---------------- 5. sparks back (authored vent embers, not plume) ----------------
sa=ndi.gaussian_filter(spark.astype(float),0.6)[...,None]
Fg=Fg*(1-sa)+w*sa
Fg=np.clip(Fg,0,255)
# outside the mask the window is the original, byte for byte
out=w.copy()
supp=ndi.binary_dilation(mask|protect,structure=disk(3))      # patch support = modified area + joints kept as-is + 3 px of untouched plate margin
soft=ndi.gaussian_filter(supp.astype(float),1.2); soft=np.where(supp,1.0,soft)[...,None]
mixw=np.where(mask,1.0,0.0)[...,None]
out=w*(1-soft)+Fg*soft   # Fg == w outside mask, so margin pixels are byte-identical to the plate
np.save('F_final.npy',out); np.save('Fg_win.npy',Fg); np.save('alpha_win.npy',soft[...,0]); json.dump(stats,open('grain_stats.json','w'))
if __name__=='__main__':
    cat=np.concatenate([w,out],1)
    Image.fromarray(np.clip(cat,0,255).astype(np.uint8)).resize((cat.shape[1]*3,cat.shape[0]*3),Image.LANCZOS).save('fill3_dbg_x3.png')
