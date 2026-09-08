"""S40 DOZE - derive a clean rig part set from output/cast-s40/doze (read-only).
Writes only into output/spine-s40/doze/images/ + derived-parts.json."""
import json, os, numpy as np
from PIL import Image
from collections import deque

SRC="output/cast-s40/doze"; OUT="output/spine-s40/doze"
ASM_TL={"front":(-50.5,100.0),"side":(-43.5,100.0),"back":(-51.0,100.0)}
FOOT_TOP={"front":10,"side":10,"back":9}      # root-y at/below which the feet live
ANKLE=3                                        # extra rows of foot kept above the cut (tuck)

def load(p): return np.array(Image.open(p).convert("RGBA")).astype(int)

def comps(mask):
    H,W=mask.shape; seen=np.zeros_like(mask); out=[]
    for y in range(H):
        for x in range(W):
            if mask[y,x] and not seen[y,x]:
                q=deque([(y,x)]); seen[y,x]=True; px=[]
                while q:
                    cy,cx=q.popleft(); px.append((cy,cx))
                    for dy in(-1,0,1):
                        for dx in(-1,0,1):
                            ny,nx=cy+dy,cx+dx
                            if 0<=ny<H and 0<=nx<W and mask[ny,nx] and not seen[ny,nx]:
                                seen[ny,nx]=True; q.append((ny,nx))
                out.append(px)
    out.sort(key=len,reverse=True); return out

def dilate(m,n=1):
    m=m.copy()
    for _ in range(n):
        d=m.copy()
        d[1:]|=m[:-1]; d[:-1]|=m[1:]; d[:,1:]|=m[:,:-1]; d[:,:-1]|=m[:,1:]
        m=d
    return m

def inpaint(rgb, known):
    """fill rgb where ~known from the nearest known pixel (iterative dilation)."""
    rgb=rgb.copy().astype(float); k=known.copy()
    for _ in range(80):
        if k.all(): break
        acc=np.zeros_like(rgb); cnt=np.zeros(k.shape)
        for dy,dx in ((1,0),(-1,0),(0,1),(0,-1),(1,1),(1,-1),(-1,1),(-1,-1)):
            s=np.roll(np.roll(rgb*k[...,None],dy,0),dx,1)
            c=np.roll(np.roll(k.astype(float),dy,0),dx,1)
            acc+=s; cnt+=c
        new=(~k)&(cnt>0)
        rgb[new]=(acc[new]/cnt[new][:,None])
        k|=new
    return rgb.astype(int)

def place(view, box_xy, w, h):
    """part top-left in root coords -> (col,row) in the assembled crop"""
    ax,ay=ASM_TL[view]
    return int(round(box_xy[0]-ax)), int(round(ay-box_xy[1]))

def savepart(view,name,rgba,c0,r0):
    """rgba is a full-canvas array; crop to bbox and record root coords"""
    a=rgba[:,:,3]
    ys,xs=np.nonzero(a>0)
    if len(ys)==0: return None
    y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1
    im=Image.fromarray(rgba[y0:y1,x0:x1].astype(np.uint8),"RGBA")
    d=f"{OUT}/images/{view}"; os.makedirs(d,exist_ok=True)
    im.save(f"{d}/{name}.png")
    ax,ay=ASM_TL[view]
    X=ax+x0; Y=ay-y0; W=x1-x0; H=y1-y0
    return {"file":f"{d}/{name}.png","x":X,"y":Y,"w":int(W),"h":int(H),
            "pivot":[X+W/2.0, Y-H/2.0]}

result={}
relabels=[]
for view in ("front","side","back"):
    pj=json.load(open(f"{SRC}/{view}/parts.json"))["parts"]
    A=load(f"{SRC}/{view}/assembled.png")
    H,W=A.shape[:2]; ax,ay=ASM_TL[view]
    alpha=A[:,:,3]
    fig=alpha>0
    cuts={}   # name -> boolean mask on the assembled canvas

    def frompart(pn,dil=1):
        p=pj[pn]; c0,r0=place(view,(p["x"],p["y"]),p["w"],p["h"])
        pa=load(p["file"])[:,:,3]>0
        m=np.zeros((H,W),bool)
        m[r0:r0+pa.shape[0], c0:c0+pa.shape[1]]|=pa
        return dilate(m,dil)&fig

    # ---- eyes
    if "eyes-open" in pj:
        cuts["eyes"]=frompart("eyes-open",2)
    # ---- mouth
    if view=="front":
        r,g,b=A[:,:,0],A[:,:,1],A[:,:,2]
        red=(alpha>128)&(r>b+70)
        cs=comps(red)
        # the mouth is the component whose centroid sits just under the eye line
        eyerow=place(view,(pj["eyes-open"]["x"],pj["eyes-open"]["y"]),0,0)[1]+pj["eyes-open"]["h"]
        best=None
        for c in cs:
            cy=np.mean([p[0] for p in c])
            if cy<eyerow: continue
            if best is None or cy<best[0]: best=(cy,c)
        m=np.zeros((H,W),bool)
        for y,x in best[1]: m[y,x]=True
        cuts["mouth"]=dilate(m,2)&fig
    elif view=="side":
        cuts["mouth"]=frompart("mouth",1)
    # ---- belly (front only, the tan patch)
    if view=="front":
        cuts["belly"]=frompart("belly",1)
    # ---- arms (front + back only; side arm parts are body-edge slices, see report)
    if view in ("front","back"):
        cuts["arm-L"]=frompart("arm-L",1)
        cuts["arm-R"]=frompart("arm-R",1)
    # ---- feet, cut from the silhouette below FOOT_TOP
    ft=FOOT_TOP[view]; rowcut=int(round(ay-ft))
    below=np.zeros((H,W),bool); below[rowcut:]=True
    footmask=below&(alpha>128)
    fcs=[c for c in comps(footmask) if len(c)>=40]
    fboxes=[]
    for c in fcs:
        xs=[p[1] for p in c]; fboxes.append((np.mean(xs),c))
    fboxes.sort()
    names=["foot-L","foot-R"] if len(fboxes)>=2 else ["foot-R"]
    for nm,(cx,c) in zip(names,fboxes):
        m=np.zeros((H,W),bool)
        for y,x in c: m[y,x]=True
        # grow the ankle upward so it tucks under the body
        cols=np.any(m,axis=0)
        tuck=np.zeros((H,W),bool)
        tuck[max(0,rowcut-ANKLE):rowcut,:]=True
        m=(m|(tuck&cols[None,:]&fig))
        m=dilate(m,2)&fig
        cuts[nm]=m
    # ---- body = everything not cut, with the cut holes inpainted (rgb only)
    cutall=np.zeros((H,W),bool)
    for k,m in cuts.items():
        if k in ("foot-L","foot-R"): continue
        cutall|=m
    keep=fig&~cutall
    rgb=inpaint(A[:,:,:3], keep)
    body=np.dstack([rgb, alpha]).astype(int)
    # the feet are removed from the body outright (no fill under them)
    feet=np.zeros((H,W),bool)
    for k in ("foot-L","foot-R"):
        if k in cuts: feet|=cuts[k]
    feetcut=below&fig
    body[:,:,3]=np.where(feetcut,0,body[:,:,3])

    parts={}
    parts["body"]=savepart(view,"body",body,0,0)
    for nm,m in cuts.items():
        if nm=="eyes": continue
        px=np.dstack([A[:,:,:3], np.where(m,alpha,0)]).astype(int)
        r=savepart(view,nm,px,0,0)
        if r: parts[nm]=r
    # eyes-open / eyes-closed come straight from the input parts (already clean cuts)
    for nm in ("eyes-open","eyes-closed"):
        if nm in pj:
            p=pj[nm]
            im=Image.open(p["file"]).convert("RGBA")
            d=f"{OUT}/images/{view}"; os.makedirs(d,exist_ok=True)
            im.save(f"{d}/{nm}.png")
            parts[nm]={"file":f"{d}/{nm}.png","x":p["x"],"y":p["y"],"w":p["w"],"h":p["h"],
                       "pivot":p["pivot"]}
    result[view]=parts
    print(view, {k:(v["w"],v["h"],v["x"],v["y"]) for k,v in parts.items()})

os.makedirs(OUT,exist_ok=True)
json.dump({"figure":"doze","rig_height_px":100,"board_scale_px":50,
           "root":"ground line, mid-figure; x right-positive, y UP-positive",
           "views":result}, open(f"{OUT}/derived-parts.json","w"), indent=1)
