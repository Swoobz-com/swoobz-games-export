"""ST2 wall patch rebuild (inpaintotty). Class (c): the veil is translucent, the wall is under it -> UNMIX first;
structure fill (anisotropic harmonic along ridge direction) only for streaks + mushroom bodies. No blur across seam,
no clone, no generation. Writes only to this folder (+ final clean/ST2-wall.png via --ship)."""
import numpy as np, cv2, sys, json
from PIL import Image, ImageDraw
from scipy import ndimage as ndi, sparse
from scipy.sparse.linalg import spsolve
P='C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/'
HERE='C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/zone1/'
M=np.load(HERE+'plates/_wall_masks.npz')
pl=np.asarray(Image.open(P+'characterpacman/board-plate-XL.png').convert('RGB')).astype(np.float64)
X0,Y0,X1,Y1=2230,40,2470,300
sub=pl[Y0:Y1,X0:X1].copy(); H,W=sub.shape[:2]
orange=M['orange'][Y0:Y1,X0:X1]
def disk(r):
    y,x=np.mgrid[-r:r+1,-r:r+1]; return x*x+y*y<=r*r+0.5
# ---- veil domain (hand polygon, plate px) ----
poly3=[(395,170),(455,185),(500,215),(528,260),(525,330),(505,400),(480,455),(445,525),(400,565),(300,575),(228,545),(195,470),(225,435),(295,335),(355,235)]
im=Image.new('L',(W,H),0); ImageDraw.Draw(im).polygon([(x/3,y/3) for x,y in poly3],fill=255)
pm=ndi.binary_dilation(np.asarray(im)>0,iterations=3)
# ---- veil alpha: min of G-excess and G/R-chroma estimator (orange glow has G/R~0.3 -> k-estimator zero) ----
V=np.array([245,150,110.]); k=0.30
Gs=ndi.gaussian_filter(sub[...,1],0.8); Rs=ndi.gaussian_filter(sub[...,0],0.8)
aG=(Gs-24)/(V[1]-24); aK=(Gs-k*Rs)/(V[1]-k*V[0])
# G-excess alone is right in the open veil (puff has high R, aK under-reads it); near the mushrooms the orange glow
# also lifts G, so there the chroma estimator aK (zero for glow, G/R~0.3) takes over: blend by distance to the F-B footprint.
def _fbfull():
    out=np.zeros((H,W),bool)
    for Lr in json.load(open(P+'assets/env-world/zone1/manifest.json'))['layers']:
        if not Lr['id'].startswith('FB-'): continue
        al=np.asarray(Image.open(P+'assets/env-world/zone1/'+Lr['file']))[...,3]
        x,y=Lr['x']-X0,Lr['y']-Y0; h,w=al.shape
        y0=max(y,0);x0=max(x,0);y1=min(y+h,H);x1=min(x+w,W)
        out[y0:y1,x0:x1]|=al[y0-y:y1-y,x0-x:x1-x]==255
    return out
_FULL=_fbfull()
_dfb=ndi.distance_transform_edt(~_FULL)
_wn=np.clip((18-_dfb)/8.0,0,1)          # 1 within 10 px of a body, 0 beyond 18 px
araw=_wn*np.minimum(aG,aK)+(1-_wn)*aG
a=np.clip(araw,0,0.85)*pm
a=ndi.gaussian_filter(a,1.0)
base=np.clip((sub-a[...,None]*V)/(1-a[...,None]),0,255)
# ---- artefacts: whitish streaks (G/R ~ 0.9 -> a saturates) and unmix residue ----
streak=pm&((araw>0.8)|((base[...,2]>base[...,0]+2)&(araw>0.10))|(base[...,1]>base[...,0]*0.75))
streak=ndi.binary_dilation(streak,iterations=3)&pm
body=ndi.binary_fill_holes(ndi.binary_dilation(orange,structure=disk(3)))
np.savez('work_masks.npz',pm=pm,streak=streak,body=body,a=a,araw=araw)
# ---- anisotropic harmonic fill along the ridge direction ----
def aniso_fill(img,unk,d=(0.45,-0.89),along=1.0,across=0.12):
    n=H*W; idx=-np.ones((H,W),int); ys,xs=np.nonzero(unk); idx[ys,xs]=np.arange(len(ys))
    rows=[];cols=[];vals=[]; rhs=np.zeros((len(ys),3)); diag=np.zeros(len(ys))
    for dy in (-1,0,1):
        for dx in (-1,0,1):
            if dx==0 and dy==0: continue
            l=np.hypot(dx,dy); cs=abs((dx*d[0]+dy*d[1])/l)
            w=across+(along-across)*cs**4
            ny=ys+dy; nx=xs+dx
            ok=(ny>=0)&(ny<H)&(nx>=0)&(nx<W)
            nid=np.where(ok,idx[np.clip(ny,0,H-1),np.clip(nx,0,W-1)],-1)
            diag+=w*ok
            unk_n=ok&(nid>=0)
            rows.append(np.arange(len(ys))[unk_n]); cols.append(nid[unk_n]); vals.append(-w*np.ones(unk_n.sum()))
            kn=ok&(nid<0)
            rhs[kn]+=w*img[np.clip(ny,0,H-1),np.clip(nx,0,W-1)][kn]
    A=sparse.coo_matrix((np.concatenate(vals),(np.concatenate(rows),np.concatenate(cols))),shape=(len(ys),len(ys)))+sparse.diags(diag)
    A=A.tocsr(); out=img.copy()
    for c in range(3): out[ys,xs,c]=spsolve(A,rhs[:,c])
    return out
if __name__=='__main__':
    work=base.copy()
    unk=streak|body
    # known pixels for the fill = unmixed base inside pm, plate elsewhere
    filled=aniso_fill(work,unk)
    np.save('stage1.npy',filled)
    vis=np.concatenate([sub,filled],1).astype(np.uint8)
    Image.fromarray(vis).resize((vis.shape[1]*3,vis.shape[0]*3),Image.BICUBIC).save('stage1.png')

# ======================= v2 pipeline (functions) =======================
def streak_mask():
    mx=sub.max(-1); mn=sub.min(-1); sat=(mx-mn)/np.maximum(mx,1)
    white=pm&(sat<0.40)&(mx>105); blue=pm&(base[...,2]>base[...,0]-4)&(a>0.08)
    seeds=white|blue
    cand=pm&(((sat<0.5)&(mx>90))|((base[...,2]>base[...,0]-8)&(a>0.05)))
    grow=ndi.binary_propagation(seeds,mask=cand)
    L=17; d=np.array([0.45,-0.89]); se=np.zeros((L,L),bool)
    for t in np.linspace(-(L//2),L//2,60): se[int(round(L//2+t*d[1])),int(round(L//2+t*d[0]))]=True
    cl=ndi.binary_closing(np.pad(grow,10),structure=se)[10:-10,10:-10]
    return ndi.binary_dilation(cl|grow,iterations=2)&pm
def build(body_r=3,glow_r=12,tau=3.0,grain=True,seed=7):
    st=streak_mask()
    img=aniso_fill(base,st,d=(0.45,-0.89),along=1.0,across=0.6)           # thin streaks: near-isotropic
    body=ndi.binary_fill_holes(ndi.binary_dilation(orange,structure=disk(body_r)))
    glowz=ndi.binary_dilation(orange,structure=disk(glow_r))
    # dark wall reference under the mushrooms: harmonic from pixels outside the glow zone, ridge-aligned
    wk=(~glowz).astype(float)
    ref=ndi.gaussian_filter(img*wk[...,None],(10,10,0))/(ndi.gaussian_filter(wk,10)[...,None]+1e-6)
    lit=aniso_fill(img,body,d=(0.45,-0.89),along=1.0,across=0.25)
    din=ndi.distance_transform_edt(body)
    s=np.exp(-np.maximum(din-0.5,0)/tau)[...,None]
    out=img.copy(); out[body]=(s*lit+(1-s)*ref)[body]
    fillmask=st|body
    if grain:
        rng=np.random.default_rng(seed)
        ring=pm&~fillmask&(a<0.05)&~ndi.binary_dilation(orange,structure=disk(14))
        hp=sub-ndi.gaussian_filter(sub,(1.5,1.5,0))
        sd=hp[ring].std(0)
        n=ndi.gaussian_filter(rng.normal(size=(H,W,3)),(0.7,0.7,0))
        n=n/n.std((0,1))*sd
        gm=ndi.gaussian_filter(fillmask.astype(float),1.0)[...,None]
        out=out+n*gm
    return np.clip(out,0,255),st,body,fillmask

def build3(glow_r=11,across=0.25,gdir=(0.45,-0.89)):
    st=streak_mask()
    img=aniso_fill(base,st,d=gdir,along=1.0,across=0.6)
    gz=ndi.binary_closing(ndi.binary_dilation(orange,structure=disk(glow_r)),structure=disk(4))
    gz=ndi.binary_fill_holes(gz)
    out=aniso_fill(img,gz,d=gdir,along=1.0,across=across)
    return out,st,gz

def deglow(img,O=np.array([255,110,25.]),zone_r=16,body_r=2,bmax=0.85,sig=12):
    zone=ndi.binary_dilation(orange,structure=disk(zone_r))
    wk=(~zone).astype(float)
    Wref=ndi.gaussian_filter(img*wk[...,None],(sig,sig,0))/(ndi.gaussian_filter(wk,sig)[...,None]+1e-6)
    dv=O[None,None,:]-Wref
    b=((img-Wref)*dv).sum(-1)/(dv*dv).sum(-1)
    b=np.clip(b,0,bmax)*zone
    b=ndi.gaussian_filter(b,0.8)
    out=np.clip((img-b[...,None]*O)/(1-b[...,None]),0,255)
    return out,b,Wref,zone

def deglow2(img,O=np.array([255,110,25.]),r_full=14,r_end=24,bmax=0.85,sig=12):
    dist=ndi.distance_transform_edt(~orange)
    wz=np.clip((r_end-dist)/(r_end-r_full),0,1)
    far=(dist>r_end).astype(float)
    Wref=ndi.gaussian_filter(img*far[...,None],(sig,sig,0))/(ndi.gaussian_filter(far,sig)[...,None]+1e-6)
    dv=O[None,None,:]-Wref
    b=((img-Wref)*dv).sum(-1)/(dv*dv).sum(-1)
    b=np.clip(b,0,bmax)*wz
    b=ndi.gaussian_filter(b,0.8)
    out=np.clip((img-b[...,None]*O)/(1-b[...,None]),0,255)
    return out,b,Wref
def build4(body_r=3,across=0.15,grain_k=1.0,seed=11):
    st=streak_mask()
    img=aniso_fill(base,st,d=(0.45,-0.89),along=1.0,across=0.6)
    dg,b,Wref=deglow2(img)
    body=ndi.binary_fill_holes(ndi.binary_dilation(orange,structure=disk(body_r)))
    out=aniso_fill(dg,body,d=(0.45,-0.89),along=1.0,across=across)
    fm=st|body
    if grain_k>0:
        hp=out-ndi.gaussian_filter(out,(1.2,1.2,0))
        ring=pm&~fm&(a<0.05)&~ndi.binary_dilation(orange,structure=disk(16))
        mad=np.median(np.abs(hp[ring]-np.median(hp[ring],0)),0)*1.4826
        rng=np.random.default_rng(seed)
        n=ndi.gaussian_filter(rng.normal(size=(H,W,3)),(0.6,0.6,0)); n=n/n.std((0,1))*mad*grain_k
        gm=ndi.gaussian_filter(fm.astype(float),1.0)[...,None]
        out=out+n*gm
    return np.clip(out,0,255),dict(st=st,body=body,b=b,Wref=Wref,dg=dg,img=img)

# ===================== v5: F-B body footprint from the shipped layers =====================
import json
MAN=json.load(open(P+'assets/env-world/zone1/manifest.json'))
def fb_footprint(full_only=True):
    full=np.zeros((H,W),bool); anyα=np.zeros((H,W),float)
    for L in MAN['layers']:
        if not L['id'].startswith('FB-'): continue
        im=np.asarray(Image.open(P+'assets/env-world/zone1/'+L['file']))
        x,y=L['x']-X0,L['y']-Y0; h,w=im.shape[:2]
        al=im[...,3]
        y0=max(y,0);x0=max(x,0);y1=min(y+h,H);x1=min(x+w,W)
        al=al[y0-y:y1-y,x0-x:x1-x]
        full[y0:y1,x0:x1]|=al==255
        anyα[y0:y1,x0:x1]=np.maximum(anyα[y0:y1,x0:x1],al/255.)
    return full,anyα
def build5(body_r=3,across=0.15):
    st=streak_mask()
    img=aniso_fill(base,st,d=(0.45,-0.89),along=1.0,across=0.6)
    full,anyα=fb_footprint()
    body=ndi.binary_fill_holes(ndi.binary_dilation(full,structure=disk(body_r)))
    out=aniso_fill(img,body,d=(0.45,-0.89),along=1.0,across=across)
    return out,dict(st=st,body=body,full=full,anyα=anyα,img=img)

# ===================== v6: two-source unmix (peach veil V + orange glow O) =====================
VV=np.array([245,165,122.]); OO=np.array([255,76,28.])
def unmix2(img,zone,sig=9,amax=0.9,smooth=1.0,bw=None):
    far=(~ndi.binary_dilation(zone,iterations=3)).astype(float)
    num=ndi.gaussian_filter(img*far[...,None],(sig,sig,0)); den=ndi.gaussian_filter(far,sig)[...,None]
    num2=ndi.gaussian_filter(img*far[...,None],(3*sig,3*sig,0)); den2=ndi.gaussian_filter(far,3*sig)[...,None]
    W0=np.where(den>0.05,num/np.maximum(den,1e-6),num2/np.maximum(den2,1e-6))
    D=img-W0; e1=VV[None,None,:]-W0; e2=OO[None,None,:]-W0
    A11=(e1*e1).sum(-1);A22=(e2*e2).sum(-1);A12=(e1*e2).sum(-1);b1=(D*e1).sum(-1);b2=(D*e2).sum(-1)
    det=A11*A22-A12*A12
    a_=(b1*A22-b2*A12)/det; b_=(A11*b2-A12*b1)/det
    # non-negativity
    neg_a=a_<0; a_=np.where(neg_a,0,a_); b_=np.where(neg_a,np.maximum(b2/A22,0),b_)
    neg_b=b_<0; b_=np.where(neg_b,0,b_); a_=np.where(neg_b,np.maximum(b1/A11,0),a_)
    tot=a_+b_; sc=np.where(tot>amax,amax/np.maximum(tot,1e-6),1.0); a_*=sc; b_*=sc
    if bw is not None: b_=b_*bw
    a_=ndi.gaussian_filter(a_*zone,smooth); b_=ndi.gaussian_filter(b_*zone,smooth)
    a_[a_<0.015]=0; b_[b_<0.015]=0
    out=np.clip((img-a_[...,None]*VV-b_[...,None]*OO)/(1-a_-b_)[...,None],0,255)
    return out,a_,b_,W0

# ===================== v7: soft-capped (attenuated) unmix =====================
def unmix3(img,zone,sig=9,smax=0.9,smooth=1.0,gmax=2.0,bw=None):
    o,a_,b_,W0=unmix2(img,zone,sig=sig,amax=smax,smooth=smooth,bw=bw)
    s=a_+b_
    comp=img-a_[...,None]*VV-b_[...,None]*OO               # = (1-s)*wall
    den=np.maximum(1-s,1.0/gmax)[...,None]
    out=W0+(comp-(1-s)[...,None]*W0)/den                   # wall deviation from the smooth ref, gain capped at gmax
    return np.clip(out,0,255),a_,b_,W0
