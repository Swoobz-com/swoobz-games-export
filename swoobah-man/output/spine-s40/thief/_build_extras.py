"""walk-ruler gif, idle silhouette strips, eyes-setup.json."""
import os, json, glob
from PIL import Image, ImageDraw
import numpy as np
import _rigmath as R
HERE=os.path.dirname(os.path.abspath(__file__))
SEQ=os.path.join(HERE,"_seq")
TILE=27.5           # board px per tile
LANE=(58,25,54)

# ---------- 1. walk ruler: one cycle == exactly 2 tiles ----------
fs=sorted(glob.glob(os.path.join(SEQ,"walk-side","*.png")))
sk=R.load(); x0r,y1r=R.setup_compose(sk,"side")[1:]
b0=Image.open(fs[0]).getbbox(); rx=b0[0]-x0r; ry=b0[1]+y1r     # root pixel, rig scale
N=len(fs); CYCLES=2
W=int(TILE*6); H=90; GY=74                                     # ground row
frames=[]
for c in range(CYCLES):
    for i,f in enumerate(fs):
        t=(c*N+i)/N                                            # cycles elapsed
        x = TILE*1.0 + t*2*TILE                                # board px, 2 tiles / cycle
        bg=Image.new("RGBA",(W,H),LANE+(255,))
        d=ImageDraw.Draw(bg)
        for k in range(6):                                     # the ruler: 27.5 px tiles
            x0=int(round(k*TILE))
            d.rectangle([x0,GY,int(round((k+1)*TILE))-1,GY+8],
                        fill=(70,32,66,255) if k%2 else (46,20,44,255))
        for k in (1,3):                                        # the two marked tiles
            d.rectangle([int(round(k*TILE)),GY,int(round((k+1)*TILE))-1,GY+8],
                        outline=(80,230,220,255))
        for k in (1,3,5):
            d.line([int(round(k*TILE)),0,int(round(k*TILE)),H],fill=(80,230,220,140))
        im=Image.open(f).convert("RGBA")
        im=im.resize((im.width//2,im.height//2),Image.LANCZOS)  # rig -> board
        bg.alpha_composite(im,(int(round(x-rx/2)),int(round(GY-ry/2))))
        frames.append(bg.convert("P",palette=Image.ADAPTIVE))
frames[0].save(os.path.join(HERE,"walk-ruler-2tiles.gif"),save_all=True,
               append_images=frames[1:],duration=int(1000/30),loop=0)
print("walk-ruler-2tiles.gif",len(frames),"frames,",W,"x",H,
      "| one cycle advances", 2*TILE,"board px = 2 tiles")

# ---------- 2. silhouette strips of idle at 32 px ----------
for skin in ("front","side","back"):
    fs=sorted(glob.glob(os.path.join(SEQ,f"idle-{skin}","*.png")))
    cells=[]
    for f in fs:
        im=Image.open(f).convert("RGBA")
        bb=im.getbbox(); im=im.crop(bb)
        s=32.0/im.height
        im=im.resize((max(1,int(round(im.width*s))),32),Image.LANCZOS)
        a=np.array(im)[:,:,3]
        cell=np.full((32,im.width,3),255,np.uint8)
        cell[a>=96]=0
        cells.append(Image.fromarray(cell))
    w=max(c.width for c in cells)+6
    strip=Image.new("RGB",(w*len(cells),40),(255,255,255))
    for i,c in enumerate(cells): strip.paste(c,(i*w+(w-c.width)//2,4))
    strip.save(os.path.join(HERE,f"silhouette-idle-{skin}-32px.png"))
    print(f"silhouette-idle-{skin}-32px.png  {len(cells)} frames, widest {max(c.width for c in cells)} px")

# ---------- 3. eyes-setup.json ----------
w=R.bone_world(sk)
out={"figure":"thief","note":"setup pose, origin = root (ground line, mid-figure), y UP-positive",
     "rig_px_per_board_px":2,"skins":{}}
for skin in ("front","side","back"):
    att=[s["attachments"] for s in sk["skins"] if s["name"]==skin][0]
    e={}
    for name in ("eyes-open","eyes-closed"):
        if "eyes" not in att or name not in att["eyes"]: continue
        a=att["eyes"][name]; bx,by=w["eyes"]
        cx=bx+a["x"]; cy=by+a["y"]
        x=cx-a["width"]/2; ytop=cy+a["height"]/2
        e[name]={"rig":{"x":x,"y_top":ytop,"w":a["width"],"h":a["height"]},
                 "board":{"x":x/2,"y_top":ytop/2,"w":a["width"]/2,"h":a["height"]/2}}
    out["skins"][skin]=e if e else "none - no eyes visible from this view"
json.dump(out,open(os.path.join(HERE,"eyes-setup.json"),"w"),indent=1)
print(json.dumps(out["skins"],indent=1))
