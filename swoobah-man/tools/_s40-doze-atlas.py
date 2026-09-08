import os, glob, json
from PIL import Image
OUT="output/spine-s40/doze"
os.makedirs(f"{OUT}/atlas",exist_ok=True)
items=[]
for v in ("front","side","back"):
    for f in sorted(glob.glob(f"{OUT}/images/{v}/*.png")):
        im=Image.open(f).convert("RGBA")
        items.append((f"{v}/{os.path.basename(f)[:-4]}", im))
items.sort(key=lambda t:-t[1].size[1])
PAD=8
EXT=0   # edge extrusion so linear filtering never samples an empty neighbour
for SZ in (256,512,1024):
    x=y=rowh=0; placed=[]; ok=True
    for name,im in items:
        w,h=im.size
        w+=0
        if x+w+2*EXT>SZ: x=0; y+=rowh+PAD; rowh=0
        if y+h+2*EXT>SZ: ok=False; break
        placed.append((name,im,x+EXT,y+EXT)); x+=w+2*EXT+PAD; rowh=max(rowh,h+2*EXT)
    if ok: break
assert ok, "atlas too small"
sheet=Image.new("RGBA",(SZ,SZ),(0,0,0,0))
lines=[f"doze.png",f"size: {SZ}, {SZ}","format: RGBA8888","filter: Linear, Linear","repeat: none"]
for name,im,px,py in placed:
    w0,h0=im.size
    ext=im.resize((w0,h0))
    big=Image.new("RGBA",(w0+2*EXT,h0+2*EXT),(0,0,0,0))
    for dy in range(-EXT,EXT+1):
        for dx in range(-EXT,EXT+1):
            big.paste(im,(EXT+dx,EXT+dy),im)
    big.paste(im,(EXT,EXT))
    sheet.paste(big,(px-EXT,py-EXT))
    w,h=im.size
    lines+= [name,"  rotate: false",f"  xy: {px}, {py}",f"  size: {w}, {h}",
             f"  orig: {w}, {h}","  offset: 0, 0","  index: -1"]
sheet.save(f"{OUT}/atlas/doze.png")
open(f"{OUT}/atlas/doze.atlas","w").write("\n".join(lines)+"\n")
print("atlas",SZ,"regions",len(placed))

# --- eyes-setup.json
def box(cx,cy,w,h):
    return {"rig":{"x":round(cx-w/2,2),"y_top":round(cy+h/2,2),"w":w,"h":h},
            "board":{"x":round((cx-w/2)/2,3),"y_top":round((cy+h/2)/2,3),"w":w/2,"h":h/2}}
eyes={"figure":"doze","pose":"setup","origin":"root (ground line, mid-figure), y up",
 "eyes_bone_world":[0,66],
 "front":{"eyes-open":box(-0.5,66,50,14),"eyes-closed":box(-0.5,66,54,18),
          "lids-half (yawn)":box(-0.5,70.5,54,9)},
 "side":{"eyes-open":box(28.5,70.5,12,17),"eyes-closed":box(28.5,70.5,16,21),
         "lids-half (yawn)":box(28.5,75.75,16,10.5)},
 "back":"none - no face on the back view",
 "power_note":"the eyes bone is scaled 1.3 for the whole of `power`; the boxes above scale by 1.3 about (0,66)."}
json.dump(eyes,open(f"{OUT}/eyes-setup.json","w"),indent=1)
print(json.dumps(eyes["front"],indent=1))
