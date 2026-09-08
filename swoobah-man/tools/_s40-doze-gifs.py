import glob, numpy as np, json
from PIL import Image, ImageDraw
OUT="output/spine-s40/doze"; SEQ=f"{OUT}/_seq"
LANE=(58,25,54); TILE=27.5
SETUP={"front":(-50.5,50.5),"side":(-43.5,43.5),"back":(-51.0,51.0)}

def root_of(setupdir, skin, scale):
    im=Image.open(f"{SEQ}/{setupdir}/setup_0000.png")
    a=np.array(im.convert("RGBA"))[:,:,3]
    ys,xs=np.nonzero(a>=8)
    xl,_=SETUP[skin]
    return xs.min()+(0-xl)*scale, ys.max()+1

def gif(seqdir, setupdir, skin, scale, out, W, H, rootpx, fps, extra=None, advance=0.0, reps=1):
    rx,ry=root_of(setupdir, skin, scale)
    files=sorted(glob.glob(f"{SEQ}/{seqdir}/*.png"))
    frames=[]
    n=len(files)*reps
    for i in range(n):
        f=files[i%len(files)]
        im=Image.open(f).convert("RGBA")
        base=Image.new("RGBA",(W,H),LANE+(255,))
        if extra: extra(base,W,H)
        ox=int(round(rootpx[0]+advance*i-rx)); oy=int(round(rootpx[1]-ry))
        base.alpha_composite(im,(ox,oy))
        frames.append(base.convert("P",palette=Image.ADAPTIVE))
    frames[0].save(out,save_all=True,append_images=frames[1:],
                   duration=int(round(1000/fps)),loop=0,disposal=2)
    print(out,W,"x",H,n,"frames @",fps,"fps")

gif("idle24-front","setup-front","front",0.5,f"{OUT}/idle-front-50px.gif",70,62,(35,58),24)
gif("idle24-side","setup-side","side",0.5,f"{OUT}/idle-side-50px.gif",70,62,(35,58),24)
gif("idle100-front","setup100-front","front",1.0,f"{OUT}/idle-front-100px.gif",140,124,(70,116),24)
gif("power-front","setup-front","front",0.5,f"{OUT}/power-50px.gif",70,62,(35,58),32)

# --- walk ruler: 2 tiles (55 board px) per 0.8 s cycle, side skin, 2 cycles
def ruler(base,W,H):
    d=ImageDraw.Draw(base)
    d.line([(0,H-8),(W,H-8)],fill=(90,50,84,255))
    for k in range(4):
        x=40+int(round(k*2*TILE))
        d.line([(x,H-20),(x,H-2)],fill=(0,220,255,255),width=1)
        d.text((x+2,H-14),f"{2*k}T",fill=(0,220,255,255))
gif("walk-side","setup-side","side",0.5,f"{OUT}/walk-ruler-2tiles.gif",
    260,70,(40,60),30,extra=ruler,advance=2*TILE/24.0,reps=2)
