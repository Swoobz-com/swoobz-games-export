import glob, numpy as np, json
from PIL import Image, ImageDraw
OUT="output/spine-s40/doze"; SEQ=f"{OUT}/_seq"
SETUP={"front":(-50.5,50.5),"side":(-43.5,43.5),"back":(-51.0,51.0)}
def root_of(sk):
    im=Image.open(f"{SEQ}/setup-{sk}/setup_0000.png")
    a=np.array(im.convert("RGBA"))[:,:,3]
    ys,xs=np.nonzero(a>=8)
    xl,_=SETUP[sk]; return xs.min()+(0-xl)*0.5, ys.max()+1
# 32 px tall silhouettes: board render is 50 px tall -> resize by 32/50
K=32/50.0
for sk in ("front","side","back"):
    rx,ry=root_of(sk)
    files=sorted(glob.glob(f"{SEQ}/idle-{sk}/idle_*.png"))
    CW,CH=int(round(84*K))+2, int(round(62*K))+2
    strip=Image.new("RGB",(CW*len(files),CH+12),(255,255,255))
    d=ImageDraw.Draw(strip)
    for i,f in enumerate(files):
        im=Image.open(f).convert("RGBA")
        cell=Image.new("RGBA",(84,62),(0,0,0,0))
        cell.alpha_composite(im,(int(round(42-rx)),int(round(59-ry))))
        a=np.array(cell)[:,:,3]
        sil=Image.fromarray(np.where(a>=96,0,255).astype(np.uint8),"L")
        sil=sil.resize((CW-2,CH-2),Image.LANCZOS).point(lambda v:0 if v<160 else 255)
        strip.paste(sil.convert("RGB"),(i*CW+1,1))
        d.text((i*CW+2,CH+1),f"{i}",fill=(120,120,120))
    strip=strip.resize((strip.size[0]*3,strip.size[1]*3),Image.NEAREST)
    strip.save(f"{OUT}/silhouette-idle-{sk}-32px.png")
    print(sk, strip.size, len(files),"frames")
