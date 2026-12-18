"""ST2 final pipeline (inpaintotty). Importable: run() -> dict. All numpy, $0, no generation."""
import numpy as np, json
from PIL import Image
from scipy import ndimage as ndi
import build_st2 as B
from build_st2 import pm,sub,H,W,X0,Y0,orange,disk,aniso_fill,unmix2

GD=(0.45,-0.89)
S_GATE=0.5
STRIA=0.30
FRAME=(2273,72,2436,272)
B_FAR=14.0
def streaks(out,a_):
    mx=sub.max(-1); mn=sub.min(-1); sat=(mx-mn)/np.maximum(mx,1)
    wh=pm&(sat<0.40)&(mx>105)
    bl=pm&(a_>0.05)&((out[...,2]>out[...,0]-4)|(out[...,1]>out[...,0]*0.55))
    seeds=wh|bl
    cand=pm&(((sat<0.5)&(mx>90))|((a_>0.04)&((out[...,2]>out[...,0]-8)|(out[...,1]>out[...,0]*0.45))))
    grow=ndi.binary_propagation(seeds,mask=cand)
    L=17; d=np.array(GD); se=np.zeros((L,L),bool)
    for t in np.linspace(-(L//2),L//2,60): se[int(round(L//2+t*d[1])),int(round(L//2+t*d[0]))]=True
    cl=ndi.binary_closing(np.pad(grow,10),structure=se)[10:-10,10:-10]
    return ndi.binary_dilation(cl|grow,iterations=2)&pm
GR_LIM=(0.235,0.36); BR_LIM=(0.43,0.74)
def chroma_clamp(o,s):
    """wall hue regulariser: inside the unmixed zone keep G/R and B/R inside the ring wall's own p10-p90 band (measured on untouched wall).
    R (structure carrier) untouched; weight ramps in with the veil/glow fraction so the zone border is unchanged."""
    R=np.maximum(o[...,0],20.0)
    w=np.clip((s-0.03)/0.12,0,1)*np.clip((165-o[...,0])/40.0,0,1)   # lit orange (R>~165) is not wall hue: leave it
    g=np.clip(o[...,1],GR_LIM[0]*R,GR_LIM[1]*R); b=np.clip(o[...,2],BR_LIM[0]*R,BR_LIM[1]*R)
    out=o.copy(); out[...,1]=o[...,1]*(1-w)+g*w; out[...,2]=o[...,2]*(1-w)+b*w
    return out
def run(body_r=2,across=0.15,grain_k=0.8,seed=11,verbose=False):
    zone=pm|(B._dfb<=18)
    bw=np.maximum(np.clip((B_FAR-B._dfb)/6.0,0,1),ndi.gaussian_filter(pm.astype(float),2.0))
    um,a_,b_,W0=B.unmix3(sub,zone,bw=bw)
    um=chroma_clamp(um,a_+b_)
    wsm=np.clip((a_+b_-0.25)/0.3,0,0.85)[...,None]
    um=um*(1-wsm)+ndi.gaussian_filter(um,(1.0,1.0,0))*wsm
    st=streaks(um,a_)
    img=aniso_fill(um,st,d=GD,along=1.0,across=0.6)
    full=B._FULL
    body=ndi.binary_fill_holes(ndi.binary_dilation(full,structure=disk(body_r)))
    # unknown = footprint of the F-B layers (+2 px) and any surviving hot core; the glow ring is now recovered wall (attenuated unmix)
    hot=(um.max(-1)>135)&(B._dfb<=6)
    sgate=(a_+b_>S_GATE)
    sgate=ndi.binary_opening(sgate,structure=disk(1))
    unrel=ndi.binary_dilation(body|hot|sgate,structure=disk(1))
    out=aniso_fill(img,unrel,d=GD,along=1.0,across=across)
    body=unrel
    # chroma + structure for the unknown interior: harmonic fill carries luminance; hue comes from the far-field wall colour W0;
    # oriented striation (basalt grain along the ridge direction) is added at the amplitude measured on untouched wall.
    Lw=lambda x:(0.3*x[...,0]+0.59*x[...,1]+0.11*x[...,2])
    din=ndi.distance_transform_edt(unrel)
    wch=np.clip((din-1.0)/4.0,0,1)[...,None]
    Lf=Lw(out); Lr=np.maximum(Lw(W0),1.0)
    hued=W0*np.clip(Lf/Lr,0.6,1.5)[...,None]
    out=out*(1-wch)+hued*wch
    if STRIA>0:
        ang=np.arctan2(GD[0],-GD[1])           # angle of ridge direction from vertical
        def okernel(sa,sc,n=41):
            yy,xx=np.mgrid[-(n//2):n//2+1,-(n//2):n//2+1].astype(np.float32)
            u=xx*GD[0]+yy*GD[1]; v=-xx*GD[1]+yy*GD[0]
            kk=np.exp(-0.5*((u/sa)**2+(v/sc)**2)); return kk/kk.sum()
        import cv2
        rng2=np.random.default_rng(seed+1)
        nz=rng2.normal(size=(H,W)).astype(np.float32)
        bp=cv2.filter2D(nz,-1,okernel(14,1.8))-cv2.filter2D(nz,-1,okernel(14,6.0))
        bpw=lambda x:(cv2.filter2D(x.astype(np.float32),-1,okernel(14,1.8))-cv2.filter2D(x.astype(np.float32),-1,okernel(14,6.0)))
        ringw=pm&~unrel&(a_<0.03)&(b_<0.03)&(B._dfb>18)
        ref=bpw(Lw(sub))
        amp=ref[ringw].std()
        bp=bp/bp.std()*amp*STRIA
        gate=ndi.gaussian_filter(unrel.astype(float),1.5)
        out=out+(bp*gate)[...,None]*(W0/Lr[...,None])
    fm=st|body
    if grain_k>0:
        hp=out-ndi.gaussian_filter(out,(1.2,1.2,0))
        ring=pm&~fm&(a_<0.05)&(b_<0.05)&(B._dfb>16)
        mad=np.median(np.abs(hp[ring]-np.median(hp[ring],0)),0)*1.4826
        rng=np.random.default_rng(seed)
        n=ndi.gaussian_filter(rng.normal(size=(H,W,3)),(0.6,0.6,0)); n=n/n.std((0,1))*mad*grain_k
        gm=ndi.gaussian_filter(fm.astype(float),1.0)[...,None]
        out=out+n*gm
        if verbose: print('grain mad',mad.round(2))
    out=np.clip(out,0,255)
    # keep every change inside the 164x201 patch frame (2273,72): ramp the delta to 0 over the last 6 px of the frame
    xs_=X0+np.arange(W)[None,:]; ys_=Y0+np.arange(H)[:,None]
    dedge=np.minimum(np.minimum(xs_-FRAME[0],FRAME[2]-xs_),np.minimum(ys_-FRAME[1],FRAME[3]-ys_)).astype(float)
    fe=np.clip((dedge-2)/6.0,0,1)[...,None]
    out=sub+(out-sub)*fe
    return dict(F=out,um=um,a=a_,b=b_,W0=W0,st=st,body=body,img=img,fm=fm)
if __name__=='__main__':
    r=run(verbose=True); F=r['F']
    np.save('F_final.npy',F)
    vis=np.concatenate([sub,F],1).astype(np.uint8)
    Image.fromarray(vis).resize((vis.shape[1]*3,vis.shape[0]*3),Image.BICUBIC).save('F_final.png')

def unveiled_plate(r):
    """plate with ONLY the veil removed (glow, mushrooms, lava untouched): C' = C - a*V + a*F  (a = veil share, F = clean wall)"""
    a_=r['a'][...,None]
    return np.clip(sub-a_*B.VV[None,None,:]+a_*r['F'],0,255)
