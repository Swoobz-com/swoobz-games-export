import numpy as np, cv2, networkx as nx
from PIL import Image
from skimage.color import rgb2hsv
import scipy.ndimage as ndi
P='C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/'
W=P+'assets/env-world/zone1/'
PLATE=np.asarray(Image.open(P+'characterpacman/board-plate-XL.png').convert('RGB'))
def disk(r):
    y,x=np.ogrid[-r:r+1,-r:r+1]; return x*x+y*y<=r*r
def veil_mask(box=(2000,450,2230,670)):
    x0,y0,x1,y1=box
    c=PLATE[y0:y1,x0:x1].astype(float); hsv=rgb2hsv(c/255)
    h=(hsv[...,0]*360+30)%360-30; s=hsv[...,1]; v=hsv[...,2]
    br=c[...,2]/(c[...,0]+1)
    raw=(h>-5)&(h<22)&(br>0.33)&(v>0.38)&(s<0.70)
    raw=ndi.binary_opening(raw,structure=disk(1))
    lab,n=ndi.label(ndi.binary_closing(raw,structure=disk(3)))
    sz=ndi.sum(raw,lab,range(1,n+1)); k=1+int(np.argmax(sz))
    m=lab==k
    m=ndi.binary_fill_holes(ndi.binary_closing(m,structure=disk(4)))
    full=np.zeros(PLATE.shape[:2],bool); full[y0:y1,x0:x1]=m
    return full
def lavaness(rgb):
    hsv=rgb2hsv(rgb.astype(float)/255); h=(hsv[...,0]*360+30)%360-30
    return (hsv[...,1]>0.72)&(hsv[...,2]>0.55)&(h>-5)&(h<45)
def mincut_new(A,Bp,forced_old,forced_new):
    """label array: True where new patch is used."""
    h,w=forced_old.shape
    d=np.sqrt(((A-Bp)**2).sum(-1))+1e-3
    G=nx.DiGraph(); INF=1e9
    idx=lambda y,x: y*w+x
    for y in range(h):
        for x in range(w):
            for dy,dx in ((0,1),(1,0)):
                yy,xx=y+dy,x+dx
                if yy<h and xx<w:
                    c=d[y,x]+d[yy,xx]
                    if forced_new[y,x]: c=d[yy,xx]*2
                    if forced_new[yy,xx]: c=d[y,x]*2
                    if forced_new[y,x] and forced_new[yy,xx]: c=0.001
                    G.add_edge(idx(y,x),idx(yy,xx),capacity=c); G.add_edge(idx(yy,xx),idx(y,x),capacity=c)
    for y in range(h):
        for x in range(w):
            if forced_old[y,x]: G.add_edge('S',idx(y,x),capacity=INF)
            if forced_new[y,x]: G.add_edge(idx(y,x),'T',capacity=INF)
    _,(Sset,Tset)=nx.minimum_cut(G,'S','T')
    new=np.zeros((h,w),bool)
    for n in Tset:
        if n!='T': new[n//w,n%w]=True
    return new
def quilt(hole,mutable,src_box,B=32,topk=1,seed=0,allow_lava_below=606,excl=None,log=None,A_sel='ssd',weights=(1,1,1)):
    """hole: bool plate-size unknown; mutable: bool (hole + band) where pixels may change."""
    rng=np.random.default_rng(seed)
    canvas=PLATE.astype(np.float32).copy()
    known=~hole
    sx0,sy0,sx1,sy1=src_box
    src=canvas[sy0:sy1,sx0:sx1]
    def gradimg(img):
        L=cv2.cvtColor(np.clip(img,0,255).astype(np.uint8),cv2.COLOR_RGB2GRAY).astype(np.float32)
        L=cv2.GaussianBlur(L,(0,0),0.8)
        gx=cv2.Sobel(L,cv2.CV_32F,1,0,ksize=3)/4; gy=cv2.Sobel(L,cv2.CV_32F,0,1,ksize=3)/4
        return np.dstack([gx,gy,np.zeros_like(gx)]).astype(np.float32)
    srcg=gradimg(src); GW=weights[1]
    bad=(excl if excl is not None else ndi.binary_dilation(mutable,structure=disk(6)))[sy0:sy1,sx0:sx1].astype(np.float32)
    lav=lavaness(PLATE[sy0:sy1,sx0:sx1]).astype(np.float32)
    badcnt=cv2.boxFilter(bad,-1,(B,B),normalize=False,anchor=(0,0),borderType=cv2.BORDER_CONSTANT)[:src.shape[0]-B+1,:src.shape[1]-B+1]
    lavcnt=cv2.boxFilter(lav,-1,(B,B),normalize=False,anchor=(0,0),borderType=cv2.BORDER_CONSTANT)[:src.shape[0]-B+1,:src.shape[1]-B+1]
    valid=(badcnt<0.5)
    H,Wd=hole.shape
    steps=0
    label=np.zeros(hole.shape,np.int32); srcmap={}
    while True:
        U=~known
        if not U.any(): break
        fr=U&ndi.binary_dilation(known,structure=np.array([[0,1,0],[1,1,1],[0,1,0]],bool))
        ys,xs=np.nonzero(fr)
        # priority: known count in window centred at p
        kc=cv2.boxFilter(known.astype(np.float32),-1,(B,B),normalize=False,borderType=cv2.BORDER_CONSTANT)
        pr=kc[ys,xs]; i=int(np.argmax(pr)); py,px=ys[i],xs[i]
        ty0=int(np.clip(py-B//2,0,H-B)); tx0=int(np.clip(px-B//2,0,Wd-B))
        win_known=known[ty0:ty0+B,tx0:tx0+B]
        T=canvas[ty0:ty0+B,tx0:tx0+B].copy()
        M=np.repeat(win_known[...,None].astype(np.float32),3,-1)
        res=cv2.matchTemplate(src,T,cv2.TM_SQDIFF,mask=M)
        Tg=gradimg(canvas[ty0:ty0+B,tx0:tx0+B])
        Mg=np.repeat(ndi.binary_erosion(win_known,iterations=2)[...,None].astype(np.float32),3,-1)
        if Mg.sum()>0:
            resg=cv2.matchTemplate(srcg,Tg,cv2.TM_SQDIFF,mask=Mg)/max(1.0,Mg[...,0].sum())
            res=res/max(1.0,win_known.sum())+GW*resg
        else: res=res/max(1.0,win_known.sum())
        res[~valid]=1e12
        if ty0+B//2<allow_lava_below:
            res[lavcnt>3]=1e12
        flat=res.ravel()
        order=np.argsort(flat)[:max(1,topk)]
        j=order[rng.integers(len(order))] if topk>1 else order[0]
        sy,sx=divmod(int(j),res.shape[1])
        Bp=src[sy:sy+B,sx:sx+B]
        mut=mutable[ty0:ty0+B,tx0:tx0+B]
        unk=~win_known
        forced_new=unk.copy()
        forced_old=win_known&~mut
        edge=np.zeros((B,B),bool); edge[0,:]=edge[-1,:]=edge[:,0]=edge[:,-1]=True
        forced_old|=(win_known&edge)
        # ensure no node both
        forced_old&=~forced_new
        new=mincut_new(T,Bp,forced_old,forced_new)
        new&=(unk|mut)
        new|=unk
        sub=canvas[ty0:ty0+B,tx0:tx0+B]; sub[new]=Bp[new]
        label[ty0:ty0+B,tx0:tx0+B][new]=steps+1; srcmap[steps+1]=(ty0,tx0,sy0+sy,sx0+sx,B)
        known[ty0:ty0+B,tx0:tx0+B]|=new
        steps+=1
        if log: print(steps,(ty0,tx0),'src',(sy0+sy,sx0+sx),'cost',round(float(flat[j]),1),'unk',int(unk.sum()),flush=True)
    return canvas,label,srcmap

import scipy.sparse as sp, scipy.sparse.linalg as spl
def poisson_stitch(canvas,label,srcmap,box_pad=3):
    """Re-integrate canvas over Omega=label>0 with cross-seam gradients averaged between the two source patches."""
    om=label>0
    H,W=om.shape
    ys,xs=np.nonzero(om); y0,y1,x0,x1=ys.min()-2,ys.max()+3,xs.min()-2,xs.max()+3
    idmap=-np.ones((H,W),np.int64); idmap[om]=np.arange(om.sum())
    n=int(om.sum())
    def S(k,y,x):
        ty0,tx0,sy,sx,B=srcmap[k]
        if ty0<=y<ty0+B and tx0<=x<tx0+B: return PLATE[sy+y-ty0,sx+x-tx0].astype(float)
        return None
    rows=[];cols=[];vals=[]; b=np.zeros((n,3)); diag=np.zeros(n)
    def grad(p,q):
        # desired f(q)-f(p)
        lp,lq=label[p],label[q]; gs=[]
        for k in {lp,lq}-{0}:
            a=S(k,*p); c=S(k,*q)
            if a is not None and c is not None: gs.append(c-a)
        if gs: return np.mean(gs,0)
        return canvas[q].astype(float)-canvas[p].astype(float)
    I=[];J=[];V=[]
    for (dy,dx) in ((0,1),(1,0)):
        for y in range(y0,y1):
            for x in range(x0,x1):
                p=(y,x); q=(y+dy,x+dx)
                if q[0]>=H or q[1]>=W: continue
                if not (om[p] or om[q]): continue
                g=grad(p,q)  # f(q)-f(p)=g
                ip,iq=idmap[p],idmap[q]
                if ip>=0 and iq>=0:
                    diag[ip]+=1; diag[iq]+=1; I+=[ip,iq];J+=[iq,ip];V+=[-1,-1]
                    b[iq]+=g; b[ip]-=g
                elif ip>=0:  # q fixed
                    diag[ip]+=1; b[ip]+= PLATE[q].astype(float)-g
                else:
                    diag[iq]+=1; b[iq]+= PLATE[p].astype(float)+g
    A=sp.csr_matrix((V+list(diag),(I+list(range(n)),J+list(range(n)))),shape=(n,n))
    out=canvas.copy()
    lu=spl.splu(A.tocsc())
    f=lu.solve(b)
    out[om]=f
    return np.clip(out,0,255),om

from skimage.color import rgb2lab, lab2rgb
def stone_chroma_table(hole_dil):
    """median a*,b* per L* bin from lane stone pixels (purple hue, not lava, not near hole)."""
    x0,y0,x1,y1=1900,380,2330,760
    sub=PLATE[y0:y1,x0:x1]; lab=rgb2lab(sub/255.0)
    hsv=rgb2hsv(sub/255.0); h=hsv[...,0]*360
    ok=((h>300)&(h<358)&(hsv[...,1]>0.3)&(hsv[...,2]<0.62)&~lavaness(sub)&~hole_dil[y0:y1,x0:x1])
    L=lab[...,0][ok]; a=lab[...,1][ok]; b=lab[...,2][ok]
    bins=np.arange(5,60,2.5); tab=[]
    for lo in bins:
        m=(L>=lo)&(L<lo+2.5)
        tab.append((lo+1.25,np.median(a[m]) if m.sum()>30 else np.nan,np.median(b[m]) if m.sum()>30 else np.nan))
    tab=np.array(tab); good=~np.isnan(tab[:,1]); tab=tab[good]
    return tab
def chroma_fix(out,om,hole_dil,ramp=10.0,start=14,full=34):
    tab=stone_chroma_table(hole_dil)
    lab=rgb2lab(out/255.0)
    L=lab[...,0]
    ta=np.interp(L,tab[:,0],tab[:,1]); tb=np.interp(L,tab[:,0],tab[:,2])
    ang=np.degrees(np.arctan2(lab[...,2],lab[...,1])); tang=np.degrees(np.arctan2(tb,ta))
    dang=np.abs((ang-tang+180)%360-180)
    off=np.clip((dang-start)/(full-start),0,1)
    dist=ndi.distance_transform_edt(om)
    w=off*np.clip(dist/ramp,0,1)**1.0
    w=ndi.gaussian_filter(w,1.0)*om
    lab2=lab.copy()
    lab2[...,1]=lab[...,1]*(1-w)+ta*w; lab2[...,2]=lab[...,2]*(1-w)+tb*w
    res=np.clip(lab2rgb(lab2)*255,0,255)
    o=out.copy(); o[om]=res[om]
    return o,w

def remnant_mask(rgb):
    """veil/pellet-colour classifier (same family used to find the veil) + pellet-like bright pink-orange."""
    c=rgb.astype(float); hsv=rgb2hsv(c/255)
    h=(hsv[...,0]*360+30)%360-30; s=hsv[...,1]; v=hsv[...,2]
    br=c[...,2]/(c[...,0]+1)
    veil=(h>-12)&(h<22)&(br>0.33)&(v>0.38)&(s<0.70)
    return veil
def max_cluster(mask,region):
    lab,n=ndi.label(mask&region)
    if n==0: return 0
    return int(max(ndi.sum(mask&region,lab,range(1,n+1))))

def lum_cap(out,om,Lc=31.0,k=0.4):
    lab=rgb2lab(out/255.0); L=lab[...,0]
    L2=np.where(L>Lc,Lc+(L-Lc)*k,L)
    lab[...,0]=np.where(om,L2,L)
    res=np.clip(lab2rgb(lab)*255,0,255); o=out.copy(); o[om]=res[om]; return o
def finalize(out,om,hd):
    o,w=chroma_fix(out.astype(float),om,hd,ramp=6.0,start=2,full=10)
    o=lum_cap(o,om)
    return np.clip(o,0,255).astype(np.uint8)

def lowfreq_L(out,om,hi=28.0,sigma=6.0,ramp=6.0):
    lab=rgb2lab(out/255.0); L=lab[...,0]
    m=om.astype(float)
    # normalized blur inside om only (+ the surrounding real pixels for support)
    low=ndi.gaussian_filter(L,sigma)
    excess=np.clip(low-hi,0,None)
    dist=ndi.distance_transform_edt(om)
    w=np.clip(dist/ramp,0,1)
    L2=L-excess*w*1.0
    lab[...,0]=np.where(om,L2,L)
    res=np.clip(lab2rgb(lab)*255,0,255); o=out.copy(); o[om]=res[om]; return o
def seam_stats(img,hole_edge_region,om_unused=None,sep=2.5):
    """mean |dL*| and |dHue_ab| between band inside (depth sep) and outside (+sep) of region mask; baseline pairs outside."""
    reg=hole_edge_region
    d_out=ndi.distance_transform_edt(~reg); d_in=ndi.distance_transform_edt(reg)
    sd=np.where(reg,-d_in,d_out)
    gy,gx=np.gradient(ndi.gaussian_filter(sd,1.0))
    lab=rgb2lab(img/255.0)
    L=lab[...,0]; hue=np.degrees(np.arctan2(lab[...,2],lab[...,1]))
    from scipy.ndimage import map_coordinates
    def pairs(d_o,d_i_off):
        ys,xs=np.nonzero((sd>=d_o-0.5)&(sd<d_o+0.5))
        n=np.hypot(gx[ys,xs],gy[ys,xs])+1e-9; nx=gx[ys,xs]/n; ny=gy[ys,xs]/n
        yq=ys-ny*d_i_off; xq=xs-nx*d_i_off
        La=L[ys,xs]; Lb=map_coordinates(L,[yq,xq],order=1)
        ha=hue[ys,xs]; hb=map_coordinates(hue,[yq,xq],order=1)
        dh=np.abs((ha-hb+180)%360-180)
        ok=(np.abs(sd[np.clip(yq.round().astype(int),0,sd.shape[0]-1),np.clip(xq.round().astype(int),0,sd.shape[1]-1)]-(d_o-d_i_off))<1.5)
        return np.abs(La-Lb)[ok].mean(),dh[ok].mean(),int(ok.sum())
    seam=pairs(sep,2*sep)
    base=[pairs(sep+6*k+3,5.0) for k in (0,1,2)]
    return seam,base

def hot_mask_plate():
    hsv=rgb2hsv(PLATE/255.0); h=(hsv[...,0]*360+30)%360-30
    return lavaness(PLATE)|((hsv[...,1]>0.7)&(hsv[...,2]>0.55)&(h<40)&(h>-5))
def rim_profile(far_from,maxd=9):
    """mean L* of purple stone pixels vs distance to the nearest hot (ember/lava) pixel, away from the hole."""
    hot=hot_mask_plate()
    x0,y0,x1,y1=1900,380,2330,760
    dist=ndi.distance_transform_edt(~hot)
    lab=rgb2lab(PLATE[y0:y1,x0:x1]/255.0); L=lab[...,0]
    hsv=rgb2hsv(PLATE[y0:y1,x0:x1]/255.0); hh=hsv[...,0]*360
    ok=(~far_from[y0:y1,x0:x1])&(hh>300)&(hh<358)&(L<40)
    d=dist[y0:y1,x0:x1]
    prof=[]
    for k in range(1,maxd+1):
        m=ok&(d>=k-0.5)&(d<k+0.5)
        prof.append(L[m].mean() if m.sum()>50 else np.nan)
    return np.array(prof)
def rim_darken(out,om,hole_far,maxd=8):
    hot=hot_mask_plate()&~om
    d=ndi.distance_transform_edt(~hot)
    prof=rim_profile(hole_far,maxd+1)
    lab=rgb2lab(out/255.0); L=lab[...,0]
    P=np.interp(d,np.arange(1,maxd+2),prof)
    w=np.clip(1-(d-1)/maxd,0,1)
    tgt=np.minimum(L,L-(L-P)*w)
    lab[...,0]=np.where(om&(d<=maxd+1),tgt,L)
    res=np.clip(lab2rgb(lab)*255,0,255); o=out.copy(); o[om]=res[om]; return o,prof

def full_post(raw,om,mutable):
    hd=ndi.binary_dilation(mutable,structure=disk(4))
    o=finalize(raw,om,hd)
    o=lowfreq_L(o.astype(float),om)
    o,prof=rim_darken(np.clip(o,0,255),om,ndi.binary_dilation(mutable,structure=disk(25)))
    return np.clip(o,0,255).astype(np.uint8)
