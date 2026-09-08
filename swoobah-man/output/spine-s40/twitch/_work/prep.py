"""S40 twitch: build rig-ready part PNGs from output/cast-s40/twitch (read-only source).
Fixes found at the input gate:
  1. `head` is a SUPERSET: it paints the antennae, the eyes, the nose, the mouth and (mostly) the arms.
     -> trim antennae + arms out of head (erase); trim eyes out of head and INPAINT the socket with
        nearest skin so scaling the eyes never reveals background.
  2. ~25%/19%/13% of the figure (front/side/back) belongs to NO part: the whole TORSO plus a 1 px
     anti-alias rim. -> torso = the residual core (new part, route C/residual); rim pixels are given
     to the nearest existing part.
Writes output/spine-s40/twitch/images/<view>/<part>.png + rig-parts.json. Source is never modified.
"""
import json, os, numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, binary_erosion, label

SRC='output/cast-s40/twitch'; DST='output/spine-s40/twitch/images'
report={}
for v in ['front','side','back']:
    pj=json.load(open(f'{SRC}/{v}/parts.json')); P=pj['parts']
    asm=Image.open(f'{SRC}/{v}/assembled.png').convert('RGBA')
    W,H=asm.size; RX=W//2; RY=H
    RGBA=np.array(asm); FIG=RGBA[...,3]>16
    # DEFECT 3: the S39 art bakes a DRAWN GROUND LINE into the bottom pixel row (50 px wide,
    # neutral grey-blue, wider than the feet). The brief says shadow is an engine layer, so the
    # whole bottom row is dropped; the figure then stands on y=1 and nothing is at/below y=0.
    FIG[H-1,:]=False

    def m(name):
        p=P[name]; im=Image.open(p['file']).convert('RGBA')
        M=np.zeros((H,W),bool)
        A=np.array(im.split()[3])>16
        x0=RX+int(p['x']); y0=RY-int(p['y']); h,w=A.shape
        M[y0:y0+h,x0:x0+w]|=A
        return M

    names=[n for n in P if n not in ('eyes-open','eyes-closed')]
    masks={n:m(n) for n in names}
    eyes=m('eyes-open') if 'eyes-open' in P else np.zeros((H,W),bool)

    # ---- 1. trim head
    head=masks['head'].copy()
    trimmed=np.zeros((H,W),bool)
    for n in ['antenna-L','antenna-R','arm-L','arm-R']:
        if n in masks: trimmed |= masks[n]
    head &= ~trimmed
    head_eyeless = head & ~eyes
    masks['head']=head_eyeless

    # ---- 2. residual -> torso + rim
    union=np.zeros((H,W),bool)
    for n,mm in masks.items(): union|=mm
    union|=eyes|trimmed
    resid = FIG & ~union
    core = binary_erosion(resid, np.ones((3,3),bool))
    lab,nl=label(core)
    torso_seed=np.zeros((H,W),bool)
    comps=[]
    for i in range(1,nl+1):
        c=(lab==i)
        if c.sum()>=12: torso_seed|=c; comps.append(int(c.sum()))
    # nearest-label assignment for every residual pixel
    labels=list(masks.keys())+['eyes','torso']
    seedmap=np.zeros((H,W),np.int32)
    for i,n in enumerate(labels,1):
        s = torso_seed if n=='torso' else (eyes if n=='eyes' else masks[n])
        seedmap[s & (seedmap==0)]=i
    _,idx=distance_transform_edt(seedmap==0, return_indices=True)
    near=seedmap[idx[0],idx[1]]
    rem = FIG & ~union & ~torso_seed
    assign={}
    for i,n in enumerate(labels,1):
        add = (near==i) & (rem | (torso_seed if n=='torso' else False))
        assign[n]= add
    torso = torso_seed | assign['torso']
    # a residual blob sitting at head height is a head EDGE fragment, not torso: give it to head,
    # else it would tear away when the head turns (side view produced exactly one such 4x6 sliver).
    tl,tn=label(torso)
    keep=np.zeros((H,W),bool)
    for i in range(1,tn+1):
        c=(tl==i); ys,_=np.nonzero(c); ymid=RY-ys.mean()
        if ymid>58: masks['head']|=c
        else: keep|=c
    torso=keep
    masks['torso']=torso
    for n in list(masks.keys()):
        if n!='torso': masks[n] = masks[n] | assign.get(n,np.zeros((H,W),bool))
    eyes_final = eyes | assign.get('eyes',np.zeros((H,W),bool))

    # ---- inpaint the eye socket in the head with nearest non-eye figure colour
    src_ok = FIG & ~eyes_final
    _,ii=distance_transform_edt(~src_ok, return_indices=True)
    filled=RGBA.copy()
    filled[...,:3][eyes_final]=RGBA[...,:3][ii[0][eyes_final],ii[1][eyes_final]]
    head_img_src=filled
    masks['head']=masks['head']|eyes_final   # head paints an inpainted socket under the eyes

    # ---- write PNGs
    os.makedirs(f'{DST}/{v}',exist_ok=True)
    out={}
    def write(name, mask, colours):
        ys,xs=np.nonzero(mask)
        if len(ys)==0: return
        y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1
        buf=np.zeros((y1-y0,x1-x0,4),np.uint8)
        sub=mask[y0:y1,x0:x1]
        buf[sub]=colours[y0:y1,x0:x1][sub]
        buf[...,3][sub]=np.maximum(colours[y0:y1,x0:x1,3][sub],255)
        Image.fromarray(buf).save(f'{DST}/{v}/{name}.png')
        rx0=x0-RX; ry0=RY-y0   # top-left in root coords, y up
        out[name]={'x':float(rx0),'y':float(ry0),'w':int(x1-x0),'h':int(y1-y0),
                   'pivot':[rx0+(x1-x0)/2.0, ry0-(y1-y0)/2.0]}
    for n,mm in masks.items(): write(n,mm,head_img_src if n=='head' else RGBA)
    if eyes_final.any(): write('eyes-open',eyes_final,RGBA)
    # eyes-closed straight from source (already synth-filled), keep its own box
    if 'eyes-closed' in P:
        p=P['eyes-closed']; im=Image.open(p['file']).convert('RGBA')
        im.save(f'{DST}/{v}/eyes-closed.png')
        out['eyes-closed']={'x':p['x'],'y':p['y'],'w':p['w'],'h':p['h'],
                            'pivot':[p['x']+p['w']/2.0, p['y']-p['h']/2.0]}
    report[v]={'root_in_assembled':[RX,RY],'figure_px':int(FIG.sum()),
               'residual_px':int(resid.sum()),'torso_px':int(torso.sum()),
               'torso_seed_components':comps,'parts':out}
json.dump(report,open('output/spine-s40/twitch/images/rig-parts.json','w'),indent=1)
print(json.dumps({k:{'residual':v['residual_px'],'torso':v['torso_px'],'parts':sorted(v['parts'])} for k,v in report.items()},indent=1))
