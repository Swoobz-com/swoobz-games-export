"""Hand-pack the thief's loose 2x images into one libgdx atlas.
The Spine Trial CLI cannot pack (see SPINE-S40-RECIPE section 1), so this shelf
packer stands in; correctness is proved by RENDERING the rig through the atlas."""
import os, glob
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__))
IMG=os.path.join(HERE,"images"); OUT=os.path.join(HERE,"atlas")
os.makedirs(OUT,exist_ok=True)
PAD=4   # transparent gutter; a naive edge-extrude paints a dark halo, do NOT do it
items=[]
for view in ("front","side","back"):
    for f in sorted(glob.glob(os.path.join(IMG,view,"*.png"))):
        im=Image.open(f).convert("RGBA")
        items.append((f"{view}/{os.path.splitext(os.path.basename(f))[0]}",im))
items.sort(key=lambda t:-t[1].height)
W=512
x=y=rowh=0; placed=[]
for name,im in items:
    w,h=im.width+PAD,im.height+PAD
    if x+w>W: x=0; y+=rowh; rowh=0
    placed.append((name,im,x,y)); x+=w; rowh=max(rowh,h)
H=y+rowh
H=1<<(H-1).bit_length()
sheet=Image.new("RGBA",(W,H),(0,0,0,0))
for name,im,px,py in placed: sheet.alpha_composite(im,(px,py))
sheet.save(os.path.join(OUT,"thief.png"))
lines=["","thief.png",f"size: {W},{H}","format: RGBA8888","filter: Linear,Linear","repeat: none"]
for name,im,px,py in placed:
    lines+= [name,"  rotate: false",f"  xy: {px}, {py}",
             f"  size: {im.width}, {im.height}",f"  orig: {im.width}, {im.height}",
             "  offset: 0, 0","  index: -1"]
open(os.path.join(OUT,"thief.atlas"),"w").write("\n".join(lines)+"\n")
print(f"packed {len(placed)} regions into {W}x{H}  ({os.path.getsize(os.path.join(OUT,'thief.png'))} bytes)")
