from pathlib import Path
import json, re, math
import numpy as np
import cv2
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage
from skimage import color as skcolor

OUT = Path(__file__).resolve().parent
ROOT = OUT.parents[2]
PAGE = OUT / 'current-page.png'
BOARD = OUT / 'current-board.png'
CROP = (16, 55, 1584, 902)  # exact #screen box at the 1600x1000 capture

# Actor boxes in canvas pixels. Tight enough for GrabCut, padded enough for cast shadows.
ACTORS = {
    'warden': (354, 302, 414, 370),
    'ghost_green': (528, 305, 586, 382),
    'ghost_violet': (623, 252, 686, 326),
    'ghost_white': (967, 337, 1035, 413),
    'ghost_pink': (907, 420, 976, 493),
    'thief': (757, 568, 836, 648),
}
GHOSTS = ['ghost_green', 'ghost_violet', 'ghost_white', 'ghost_pink']


def srgb_luminance(rgb):
    x = np.clip(rgb, 0, 1)
    lin = np.where(x <= 0.04045, x / 12.92, ((x + 0.055) / 1.055) ** 2.4)
    return 0.2126 * lin[..., 0] + 0.7152 * lin[..., 1] + 0.0722 * lin[..., 2]


def hsl(rgb):
    mx, mn = rgb.max(-1), rgb.min(-1)
    L = (mx + mn) / 2
    d = mx - mn
    S = np.where(d < 1e-8, 0.0, d / np.maximum(1 - np.abs(2 * L - 1), 1e-8))
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    idx = np.argmax(rgb, -1)
    H = np.where((d > 1e-8) & (idx == 0), ((g - b) / np.maximum(d, 1e-8)) % 6,
        np.where((d > 1e-8) & (idx == 1), (b - r) / np.maximum(d, 1e-8) + 2,
        np.where((d > 1e-8) & (idx == 2), (r - g) / np.maximum(d, 1e-8) + 4, 0.0)))
    return (H * 60) % 360, np.clip(S, 0, 1), L


def hsl2rgb(H, S, L):
    C=(1-np.abs(2*L-1))*S
    Hp=(H%360)/60.0
    X=C*(1-np.abs(Hp%2-1))
    z=np.zeros_like(C); seg=np.floor(Hp).astype(int)%6
    r=np.select([seg==0,seg==1,seg==2,seg==3,seg==4,seg==5],[C,X,z,z,X,C])
    g=np.select([seg==0,seg==1,seg==2,seg==3,seg==4,seg==5],[X,C,C,X,z,z])
    b=np.select([seg==0,seg==1,seg==2,seg==3,seg==4,seg==5],[z,z,X,C,C,X])
    m=L-C/2
    return np.clip(np.stack([r+m,g+m,b+m],-1),0,1)


def actor_mask(im8, box):
    h, w = im8.shape[:2]
    x0, y0, x1, y1 = box
    rect = (x0, y0, x1 - x0, y1 - y0)
    gc = np.zeros((h, w), np.uint8)
    bg = np.zeros((1, 65), np.float64)
    fg = np.zeros((1, 65), np.float64)
    cv2.grabCut(cv2.cvtColor(im8, cv2.COLOR_RGB2BGR), gc, rect, bg, fg, 7, cv2.GC_INIT_WITH_RECT)
    m = np.isin(gc, [cv2.GC_FGD, cv2.GC_PR_FGD])
    # Keep only components near the box centre; small detached bright board marks are rejected.
    lab, n = ndimage.label(m)
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    keep = np.zeros_like(m)
    scored = []
    for k in range(1, n + 1):
        ys, xs = np.where(lab == k)
        if len(xs) < 8:
            continue
        d = math.hypot(float(xs.mean()) - cx, float(ys.mean()) - cy)
        scored.append((d - min(len(xs), 500) / 100, k, len(xs)))
    for _, k, size in sorted(scored)[:2]:
        if size >= 12:
            keep |= lab == k
    keep = ndimage.binary_closing(keep, np.ones((3, 3), bool))
    keep = ndimage.binary_fill_holes(keep)
    # Dark actors can be under-selected by GrabCut. Recover only pixels unlike the
    # bbox border, then keep the centre-connected component.
    if int(keep.sum()) < 220:
        crop = im8[y0:y1, x0:x1].astype(np.float32) / 255
        labc = skcolor.rgb2lab(crop)
        border = np.concatenate([labc[0], labc[-1], labc[:,0], labc[:,-1]], axis=0)
        bgmed = np.median(border, axis=0)
        de = skcolor.deltaE_ciede2000(labc, np.broadcast_to(bgmed, labc.shape))
        yy, xx = np.mgrid[0:y1-y0, 0:x1-x0]
        ellipse = (((xx-(x1-x0)*0.5)/((x1-x0)*0.43))**2 + ((yy-(y1-y0)*0.52)/((y1-y0)*0.43))**2) <= 1
        cand = (de > 8.0) & ellipse
        lab2, n2 = ndimage.label(cand)
        cxi, cyi = int((x1-x0)*0.5), int((y1-y0)*0.52)
        k = lab2[min(cyi,lab2.shape[0]-1), min(cxi,lab2.shape[1]-1)]
        if k:
            recovered = lab2 == k
        else:
            sizes = np.bincount(lab2.ravel())[1:]
            recovered = lab2 == (int(np.argmax(sizes))+1) if sizes.size else cand
        keep[y0:y1,x0:x1] |= ndimage.binary_closing(recovered,np.ones((3,3),bool))
    # Confine to the authored bbox and feather only the matte edge.
    conf = np.zeros_like(keep)
    conf[y0:y1, x0:x1] = True
    keep &= conf
    return keep


def project_route_mask(size):
    w, h = size
    plate_w, plate_h = 2752, 1536
    scale = min(w / plate_w, h / plate_h)
    ox, oy = (w - plate_w * scale) / 2, (h - plate_h * scale) / 2
    corners = {'tl': (577,164), 'tr': (2225,192), 'br': (2612,1431), 'bl': (149,1419)}
    dst = [(ox + corners[k][0] * scale, oy + corners[k][1] * scale) for k in ('tl','tr','br','bl')]
    src = [(0,0),(1,0),(1,1),(0,1)]
    A, b = [], []
    for (u,v),(x,y) in zip(src,dst):
        A.append([u,v,1,0,0,0,-u*x,-v*x]); b.append(x)
        A.append([0,0,0,u,v,1,-u*y,-v*y]); b.append(y)
    Hm = np.append(np.linalg.solve(np.array(A,float), np.array(b,float)),1).reshape(3,3)
    def homography(us, vs):
        p = Hm @ np.stack([us,vs,np.ones_like(us)])
        return np.stack([p[0]/p[2],p[1]/p[2]],-1)
    def poly(i,j,cols,rows,inset=0.04):
        us=np.array([i+inset,i+1-inset,i+1-inset,i+inset])/cols
        vs=np.array([j+inset,j+inset,j+1-inset,j+1-inset])/rows
        return [tuple(q) for q in homography(us,vs)]

    text=(ROOT/'js'/'boardxl-map.js').read_text(encoding='utf8')
    obj=json.loads(text[text.index('{'):text.rindex('};')+1])
    route=obj['route_rows']; cols=obj['move']['cols']; rows=obj['move']['rows']
    rim=Image.new('L',(w,h),0); d=ImageDraw.Draw(rim)
    for j,row in enumerate(route):
        for i,ch in enumerate(row):
            if ch=='1': d.polygon(poly(i,j,cols,rows),fill=255)
    q=Image.new('L',(w,h),0)
    ImageDraw.Draw(q).polygon(dst,fill=255)
    route_hard=np.asarray(rim)>128
    quad=np.asarray(q)>128
    return route_hard, quad


def representative_L(rgb, mask, high=False):
    vals=srgb_luminance(rgb)[mask]
    if vals.size == 0: return 0.0
    lo, hi=np.quantile(vals,[0.15,0.90])
    vals=vals[(vals>=lo)&(vals<=hi)]
    if high:
        vals=vals[vals>=np.quantile(vals,0.55)]
    return float(np.mean(vals))


def mean_lab(rgb, mask):
    vals=skcolor.rgb2lab(np.clip(rgb,0,1))[mask]
    # Body colour, not shared black outlines / white facial marks.
    chroma=np.hypot(vals[:,1],vals[:,2])
    keep=(chroma>=np.quantile(chroma,0.45)) & (vals[:,0]>=np.quantile(vals[:,0],0.25)) & (vals[:,0]<=np.quantile(vals[:,0],0.88))
    vals=vals[keep] if keep.any() else vals
    return np.median(vals,axis=0)


def nearest_rung(v, rungs):
    if v <= 0: return 0
    return int(np.argmin(np.abs(np.log(np.maximum(rungs,1e-6))-math.log(v))))


def contrast(a,b):
    hi,lo=max(a,b),min(a,b)
    return (hi+0.05)/(lo+0.05)


def lift_cast(src, masks):
    out=src.copy()
    lab=skcolor.rgb2lab(np.clip(src,0,1))
    for name,m in masks.items():
        L=lab[...,0].copy(); a=lab[...,1].copy(); b=lab[...,2].copy()
        if name=='thief':
            L2=np.clip(35 + 1.00*L,0,94)
            chroma=1.10
        elif name=='warden':
            L2=np.clip(22 + 0.94*L,0,84)
            chroma=1.12
        else:
            L2=np.clip(25 + 0.88*L,0,90)
            chroma=1.24
        mod=lab.copy(); mod[...,0]=L2; mod[...,1]=a*chroma; mod[...,2]=b*chroma
        rgb2=np.clip(skcolor.lab2rgb(mod),0,0.965)
        alpha=ndimage.gaussian_filter(m.astype(np.float32),0.65)
        out=out*(1-alpha[...,None])+rgb2*alpha[...,None]
    cast=np.zeros(src.shape[:2],bool)
    for m in masks.values(): cast|=m
    out[~cast]=src[~cast]
    return np.clip(out,0,1)


def regrade_mat(src, cast_mask, route, quad):
    out=src.copy()
    H,S,L=hsl(src)
    rel=srgb_luminance(src)
    lava=quad & (((H<=48)|(H>=350)) & (S>=0.48) & (L>=0.16)) & ~cast_mask
    marks=route & (((H>=150)&(H<=245)&(S>=0.35)&(L>=0.22)) | (rel>=0.50))
    lane=route & ~lava & ~marks & ~cast_mask
    mass=quad & ~route & ~lava & ~cast_mask

    # Stage B vocabulary from map-grade.py: tone, AO, key/fill, saturation, sheen, route read.
    lab=skcolor.rgb2lab(np.clip(src,0,1))
    # Lane: lift the traversable cobble as one large mid-value, while retaining cracks and form.
    Llane=lab[...,0]
    local=ndimage.gaussian_filter(rel,8.0)
    hp=rel-local
    key=np.clip(hp/0.035,0,1)
    fill=np.clip(-hp/0.035,0,1)
    mod=lab.copy()
    mod[...,0]=np.clip(5 + 1.06*Llane + 3.0*key - 2.5*fill,0,68)
    mod[...,1]=lab[...,1]*1.12
    mod[...,2]=lab[...,2]*1.06 + 2.0*key - 2.0*fill
    lane_rgb=np.clip(skcolor.lab2rgb(mod),0,1)
    lf=ndimage.gaussian_filter(lane.astype(np.float32),2.2)
    out=out*(1-lf[...,None])+lane_rgb*lf[...,None]

    # Lava/crust: darken value without a hue rotation, so the painted AA edges stay clean.
    Ho,So,Lo=hsl(out)
    hot=np.clip((rel-0.42)/0.28,0,1)
    lava_L=np.clip(0.035 + Lo*0.28 + 0.12*hot**3,0,0.42)
    lava_S=np.clip(So*0.86,0,0.88)
    lav_rgb=hsl2rgb(Ho,lava_S,lava_L)
    out[lava]=lav_rgb[lava]

    # Non-walkable mass one step below the lane. Hard material mask, no coloured halo.
    mass_lab=skcolor.rgb2lab(np.clip(out,0,1))
    mass_lab[...,0]=np.clip(mass_lab[...,0]*0.76,3,62)
    mass_rgb=np.clip(skcolor.lab2rgb(mass_lab),0,1)
    out[mass]=mass_rgb[mass]

    # Restore cast and authored marks byte-for-byte.
    restore=cast_mask|marks
    out[restore]=src[restore]
    return np.clip(out,0,1), {'lane':lane,'lava':lava,'mass':mass,'marks':marks}


def zoom_pair(rgb, masks, names=('thief','ghost_green')):
    tiles=[]
    for name in names:
        x0,y0,x1,y1=ACTORS[name]
        pad=8
        crop=(np.clip(rgb[max(0,y0-pad):min(rgb.shape[0],y1+pad),max(0,x0-pad):min(rgb.shape[1],x1+pad)]*255,0,255)).astype(np.uint8)
        im=Image.fromarray(crop).resize((crop.shape[1]*3,crop.shape[0]*3),Image.Resampling.NEAREST)
        tiles.append(im)
    h=max(t.height for t in tiles); w=sum(t.width for t in tiles)+8
    sheet=Image.new('RGB',(w,h),(10,8,13)); x=0
    for t in tiles:
        sheet.paste(t,(x,(h-t.height)//2)); x+=t.width+8
    return sheet


def save_rgb(rgb,path):
    Image.fromarray((np.clip(rgb,0,1)*255).round().astype(np.uint8)).save(path,optimize=True)


def main():
    page=Image.open(PAGE).convert('RGB')
    board=page.crop(CROP)
    board.save(BOARD,optimize=True)
    im8=np.asarray(board)
    src=im8.astype(np.float32)/255

    masks={name:actor_mask(im8,box) for name,box in ACTORS.items()}
    # Tight silhouette envelopes remove neighbouring lane/lava without deleting warm body paint.
    envelopes={
      'ghost_green': [(539,355),(540,331),(548,315),(562,314),(572,328),(573,356),(565,368),(546,367)],
      'ghost_violet': [(636,299),(638,278),(646,263),(661,264),(670,279),(670,302),(662,312),(642,309)],
      'ghost_white': [(981,384),(984,360),(993,346),(1010,347),(1023,359),(1024,384),(1014,398),(987,395)],
      'ghost_pink': [(920,466),(922,445),(932,429),(949,431),(960,446),(960,468),(951,480),(926,478)],
      'thief': [(772,617),(777,594),(786,582),(805,583),(819,594),(821,614),(810,630),(792,635),(779,628)],
      'warden': [(366,341),(371,321),(382,312),(397,317),(406,332),(402,352),(390,361),(374,354)],
    }
    full_masks={}
    for name,points in envelopes.items():
        em=Image.new('L',board.size,0); ImageDraw.Draw(em).polygon(points,fill=255)
        env=np.asarray(em)>128
        if name=='warden':
            masks[name]=env
        else:
            masks[name]=ndimage.binary_fill_holes(masks[name]&env)
        full_masks[name]=masks[name].copy()

    def border_refine(name, threshold):
        x0,y0,x1,y1=ACTORS[name]
        crop=src[y0:y1,x0:x1]
        labc=skcolor.rgb2lab(crop)
        border=np.concatenate([labc[0],labc[-1],labc[:,0],labc[:,-1]],axis=0)
        bg=np.median(border,axis=0)
        de=skcolor.deltaE_ciede2000(labc,np.broadcast_to(bg,labc.shape))
        cand=masks[name][y0:y1,x0:x1]&(de>=threshold)
        labn,n=ndimage.label(cand)
        if n:
            sizes=np.bincount(labn.ravel())[1:]
            keep=labn==(int(np.argmax(sizes))+1)
            keep=ndimage.binary_closing(keep,np.ones((3,3),bool))
            keep=ndimage.binary_fill_holes(keep)
            m=np.zeros_like(masks[name]); m[y0:y1,x0:x1]=keep
            masks[name]=m

    # Lift masks are stricter than restore masks: no lane colour may enter the cast-only option.
    border_refine('thief',12.0)
    border_refine('ghost_green',10.0)

    cast=np.zeros(src.shape[:2],bool)
    for m in full_masks.values(): cast|=m
    route,quad=project_route_mask(board.size)

    opt1=lift_cast(src,masks)
    opt2,regions=regrade_mat(src,cast,route,quad)
    save_rgb(opt1,OUT/'option-i-cast-lift.png')
    save_rgb(opt2,OUT/'option-ii-lane-light.png')

    zoom_pair(src,masks).save(OUT/'zoom-current.png',optimize=True)
    zoom_pair(opt1,masks).save(OUT/'zoom-option-i.png',optimize=True)
    zoom_pair(opt2,masks).save(OUT/'zoom-option-ii.png',optimize=True)

    debug=np.zeros((*cast.shape,3),np.uint8)
    debug[route]=(73,96,120); debug[regions['lava']]=(255,90,20); debug[cast]=(255,255,255)
    Image.fromarray(debug).save(OUT/'mask-debug.png',optimize=True)
    lift_union=np.zeros(src.shape[:2],bool)
    for m in masks.values(): lift_union|=m
    ldebug=np.zeros((*lift_union.shape,3),np.uint8); ldebug[lift_union]=(255,255,255)
    Image.fromarray(ldebug).save(OUT/'lift-mask-debug.png',optimize=True)

    rungs=np.array([0.015*(1.95**i) for i in range(7)])
    def metrics(rgb, region_set):
        lane_mask=region_set['lane'] if region_set else (route & ~cast)
        Hx,Sx,Lx=hsl(rgb)
        lava_mask=(quad & (((Hx<=48)|(Hx>=350))&(Sx>=0.42)&(Lx>=0.10)) & ~cast)
        # The bright large surface is the upper third of the material, not a one-pixel glint.
        thief_L=representative_L(rgb,full_masks['thief'],high=True)
        lane_L=representative_L(rgb,lane_mask)
        lava_vals=srgb_luminance(rgb)[lava_mask]
        lava_L=float(lava_vals[lava_vals>=np.quantile(lava_vals,0.68)].mean()) if lava_vals.size else 0
        surface_L=max(lane_L,lava_L)
        ghost_labs=[mean_lab(rgb,full_masks[n]) for n in GHOSTS]
        ghost_min=min(float(skcolor.deltaE_ciede2000(a.reshape(1,1,3),b.reshape(1,1,3))[0,0])
                      for i,a in enumerate(ghost_labs) for b in ghost_labs[i+1:])
        dark_mass=representative_L(rgb,quad & ~route & ~lava_mask & ~cast)
        green_L=representative_L(rgb,full_masks['ghost_green'],high=True)
        return {
            'contrast':contrast(thief_L,surface_L),
            'thief_L':thief_L,'ghost_L':green_L,'ghost_min_dE00':ghost_min,
            'lane_L':lane_L,'lava_L':lava_L,'mass_L':dark_mass,
            'surface_L':surface_L,
            'rungs':{
                'dark_mass':nearest_rung(dark_mass,rungs),
                'lane':nearest_rung(lane_L,rungs),
                'lava':nearest_rung(lava_L,rungs),
                'ghost':nearest_rung(green_L,rungs),
                'thief':nearest_rung(thief_L,rungs),
            }
        }
    data={
      'ladder_values':[float(x) for x in rungs],
      'current':metrics(src,None),
      'option_i':metrics(opt1,None),
      'option_ii':metrics(opt2,regions),
      'capture':{'viewport':[1600,1000],'canvas_crop':list(CROP),'pinned_drift_ms':1300},
      'cast_pixels':{k:int(v.sum()) for k,v in full_masks.items()},
      'lift_pixels':{k:int(v.sum()) for k,v in masks.items()},
    }
    (OUT/'measurements.json').write_text(json.dumps(data,indent=2),encoding='utf8')
    print(json.dumps(data,indent=2))

if __name__=='__main__': main()
