import json,os,glob,math
import numpy as np
from PIL import Image, ImageDraw
B='output/spine-s40/twitch'
RP=json.load(open(f'{B}/images/rig-parts.json'))
LANE=(58,25,54,255)

# ---------- 1. crop the review gifs to a tight frame ----------
def crop_gif(path,w):
    im=Image.open(path); frames=[];dur=im.info.get('duration',33)
    try:
        while True:
            f=im.convert('RGBA'); W,H=f.size
            frames.append(f.crop(((W-w)//2,0,(W-w)//2+w,H))); im.seek(im.tell()+1)
    except EOFError: pass
    frames[0].save(path,save_all=True,append_images=frames[1:],duration=dur,loop=0,disposal=2)
    return len(frames),frames[0].size
for g,w in [('idle-front-50px.gif',96),('idle-side-50px.gif',96),
            ('idle-front-100px.gif',180),('power-50px.gif',96)]:
    print(g, crop_gif(f'{B}/{g}',w))

# ---------- 2. walk ruler: 2 tiles per cycle, feet must not slide ----------
TILE=27.5
files=sorted(glob.glob(f'{B}/_seq/walk-side/walk_*.png'))
n=len(files); ROOTX,ROOTY=21.5,62.5
W,H=int(4*TILE+60),74
frames=[]
for c in range(2):
    for i,f in enumerate(files):
        adv=(c*n+i)/n*2*TILE
        cv=Image.new('RGBA',(W,H),LANE)
        d=ImageDraw.Draw(cv)
        d.line([(0,H-11),(W,H-11)],fill=(90,50,84,255))
        for k in range(4):
            x=30+k*TILE
            d.line([(x,H-11),(x,H-11-(14 if k%2==0 else 7))],
                   fill=(0,230,230,255) if k%2==0 else (0,120,120,255))
        im=Image.open(f).convert('RGBA')
        cv.alpha_composite(im,(int(round(30+adv-ROOTX)), int(round(H-11-ROOTY))))
        frames.append(cv)
frames[0].save(f'{B}/walk-ruler-2tiles.gif',save_all=True,append_images=frames[1:],
               duration=int(1000/30),loop=0,disposal=2)
print('walk-ruler',len(frames),frames[0].size,'advance per cycle px',2*TILE)

# ---------- 3. idle silhouette strips at 32 px ----------
sil={}
for sk in ['front','side','back']:
    fs=sorted(glob.glob(f'{B}/_seq/idle-{sk}/idle_*.png'))
    cells=[]
    for f in fs:
        im=Image.open(f).convert('RGBA')
        h=int(round(im.height*32/50.0))          # figure 50 px tall -> 32 px tall
        w=int(round(im.width*32/50.0))
        sm=im.resize((w,h),Image.LANCZOS)
        a=np.array(sm.split()[3])
        blk=np.zeros((h,w,3),np.uint8)+255
        blk[a>90]=0
        cells.append(Image.fromarray(blk))
    cw,ch=cells[0].size
    strip=Image.new('RGB',(cw*len(cells),ch),(255,255,255))
    for i,c in enumerate(cells): strip.paste(c,(i*cw,0))
    strip.save(f'{B}/silhouette-idle-{sk}-32px.png')
    # antenna readability: count black pixels ABOVE the skull line (top 18% of the figure box)
    ok=[]
    for c in cells:
        a=np.array(c)[...,0]<128
        ys,xs=np.nonzero(a)
        if len(ys)==0: ok.append(0);continue
        top=ys.min(); bot=ys.max()
        band=a[top:top+max(1,int(0.16*(bot-top)))]
        # antennae read if the top band is WIDER than the neck-narrow test: count separate runs
        row=band.any(0)
        runs=np.diff(np.r_[0,row.astype(int),0]); nruns=int((runs==1).sum())
        ok.append(nruns)
    sil[sk]={'frames':len(cells),'cell':[cw,ch],'top_band_runs_per_frame':ok,
             'antennae_read_all_frames':bool(min(ok)>=2)}
    print('silhouette',sk,cw,'x',ch,'runs',set(ok),'antennae read every frame:',min(ok)>=2)

# ---------- 4. eye boxes ----------
eyes={}
for sk in ['front','side','back']:
    d=RP[sk]['parts']; e={}
    for n2 in ['eyes-open','eyes-closed']:
        if n2 not in d: continue
        p=d[n2]
        e[n2]={'rig_px':{'x':p['x'],'y_top':p['y'],'w':p['w'],'h':p['h']},
               'board_px':{'x':p['x']/2,'y_top':p['y']/2,'w':p['w']/2,'h':p['h']/2}}
    eyes[sk]=e if e else 'none - the back view paints no eyes'
json.dump({'note':'setup pose, origin = root (ground line, mid-figure), y up. rig px = 2x board px.',
           'skins':eyes,'silhouette':sil},open(f'{B}/eyes-setup.json','w'),indent=1)
print('eyes',json.dumps(eyes)[:300])

# ---------- 5. hand-packed 2x atlas ----------
imgs=[]
for sk in ['front','side','back']:
    for n2 in sorted(RP[sk]['parts']):
        f=f'{B}/images/{sk}/{n2}.png'
        if os.path.exists(f): imgs.append((f'{sk}/{n2}',Image.open(f).convert('RGBA')))
imgs.sort(key=lambda t:-t[1].height)
SZ=256; PAD=2
x=y=rowh=0; place=[]
for name,im in imgs:
    if x+im.width+PAD>SZ: x=0; y+=rowh+PAD; rowh=0
    place.append((name,im,x,y)); x+=im.width+PAD; rowh=max(rowh,im.height)
assert y+rowh<=SZ, (y,rowh)
os.makedirs(f'{B}/atlas',exist_ok=True)
sheet=Image.new('RGBA',(SZ,SZ),(0,0,0,0))
lines=['twitch.png',f'size: {SZ}, {SZ}','format: RGBA8888','filter: Linear, Linear','repeat: none']
for name,im,px,py in place:
    sheet.paste(im,(px,py))
    lines+=[name,'  rotate: false',f'  xy: {px}, {py}',f'  size: {im.width}, {im.height}',
            f'  orig: {im.width}, {im.height}','  offset: 0, 0','  index: -1']
sheet.save(f'{B}/atlas/twitch.png')
open(f'{B}/atlas/twitch.atlas','w').write('\n'.join(lines)+'\n')
print('atlas',len(place),'regions, used height',y+rowh,'/',SZ)
