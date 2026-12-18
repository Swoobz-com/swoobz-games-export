import sys
from PIL import Image, ImageDraw
ws=[360,361,372,373,376,384,390,393,394,399,400,414,430]
for h in (667,764):
    tiles=[]
    for w in ws:
        for tag in ("plus","minus"):
            im=Image.open(f"shots/practice-{w}x{h}-{tag}.png").convert("RGB")
            tiles.append((f"{w}x{h} {tag}",im))
    W=max(t[1].width for t in tiles)+180; H=sum(t[1].height+6 for t in tiles)
    out=Image.new("RGB",(W,H),(20,20,20)); d=ImageDraw.Draw(out); y=0
    for lab,im in tiles:
        d.text((6,y+im.height//2-6),lab,fill=(255,255,255)); out.paste(im,(180,y)); y+=im.height+6
    out.save(f"stack-practice-{h}.png"); print("saved",h,out.size)
