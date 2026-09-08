import json, numpy as np
from PIL import Image
D=json.load(open("output/spine-s40/doze/derived-parts.json"))["views"]
ASM_TL={"front":(-50.5,100.0),"side":(-43.5,100.0),"back":(-51.0,100.0)}
ORDER=["foot-L","foot-R","body","belly","arm-L","arm-R","mouth","eyes-open"]
sheets=[]
for v in ("front","side","back"):
    A=Image.open(f"output/cast-s40/doze/{v}/assembled.png").convert("RGBA")
    canvas=Image.new("RGBA",A.size,(0,0,0,0))
    ax,ay=ASM_TL[v]
    for nm in ORDER:
        p=D[v].get(nm)
        if not p: continue
        im=Image.open(p["file"]).convert("RGBA")
        canvas.alpha_composite(im,(int(round(p["x"]-ax)), int(round(ay-p["y"]))))
    a=np.array(A).astype(int); c=np.array(canvas).astype(int)
    ma=(a[:,:,3]>16)|(c[:,:,3]>16)
    da=np.abs(a[:,:,3]-c[:,:,3])
    drgb=np.abs(a[:,:,:3]-c[:,:,:3]).max(axis=2)
    bad=((drgb>24)&(a[:,:,3]>128)&(c[:,:,3]>128))|(da>96)
    print(v,"mean rgb diff %.3f"%drgb[ma].mean(),"mean alpha diff %.3f"%da[ma].mean(),
          "bad %.2f%%"%(100*bad.sum()/max(ma.sum(),1)))
    cmp=Image.new("RGB",(A.size[0]*3+12,A.size[1]),(240,240,244))
    for i,im in enumerate([A,canvas]):
        b=Image.new("RGB",A.size,(255,255,255)); b.paste(im,(0,0),im); cmp.paste(b,(i*(A.size[0]+6),0))
    bd=Image.fromarray((np.dstack([bad*255,(~bad)*0,(~bad)*0])).astype(np.uint8))
    cmp.paste(bd,(2*(A.size[0]+6),0))
    sheets.append(cmp)
W=sum(s.size[0] for s in sheets)+20; H=max(s.size[1] for s in sheets)
out=Image.new("RGB",(W,H),(240,240,244)); x=0
for s in sheets: out.paste(s,(x,0)); x+=s.size[0]+10
out.save("output/spine-s40/doze/_reassemble-check.png")
