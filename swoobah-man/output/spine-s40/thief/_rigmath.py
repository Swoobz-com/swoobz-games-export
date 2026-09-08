"""Setup-pose geometry of thief.json, in ROOT coordinates (rig px, y up).
Used to pin the root pixel in every render (SPINE-S40-RECIPE gotcha D)."""
import json, os
HERE=os.path.dirname(os.path.abspath(__file__))
def load(f=None):
    return json.load(open(f or os.path.join(HERE,"thief.json")))
def bone_world(sk):
    w={}
    for b in sk["bones"]:
        p=b.get("parent")
        px,py=w[p] if p else (0.0,0.0)
        w[b["name"]]=(px+b.get("x",0.0), py+b.get("y",0.0))
    return w
def setup_bbox(sk, skin):
    """Alpha-ignorant bbox of the setup pose for one skin: (x0,y0,x1,y1) root coords."""
    w=bone_world(sk)
    slotbone={s["name"]:s["bone"] for s in sk["slots"]}
    setup={s["name"]:s.get("attachment") for s in sk["slots"]}
    att={s["name"]:a for s in sk["skins"] if s["name"]==skin for a in [s["attachments"]]}[skin]
    xs=[];ys=[]
    for slot,items in att.items():
        name=setup.get(slot)
        if name is None or name not in items: continue
        a=items[name]
        bx,by=w[slotbone[slot]]
        cx=bx+a.get("x",0.0); cy=by+a.get("y",0.0)
        hw=a["width"]/2.0; hh=a["height"]/2.0
        xs+= [cx-hw,cx+hw]; ys+=[cy-hh,cy+hh]
    return min(xs),min(ys),max(xs),max(ys)
if __name__=="__main__":
    sk=load()
    for k,v in bone_world(sk).items(): print(f"bone {k:11s} world ({v[0]:6.1f},{v[1]:6.1f})")
    for s in ("front","side","back"):
        print(s, "setup bbox", tuple(round(v,1) for v in setup_bbox(sk,s)))

# --- alpha-accurate setup pose, composited from the loose PNGs -------------
def setup_compose(sk, skin, imagesdir=None):
    """Return (PIL image, x0_root, y1_root) for the setup pose at scale 1."""
    from PIL import Image
    imagesdir=imagesdir or os.path.join(HERE,"images")
    w=bone_world(sk)
    slotbone={s["name"]:s["bone"] for s in sk["slots"]}
    setup={s["name"]:s.get("attachment") for s in sk["slots"]}
    att=[s["attachments"] for s in sk["skins"] if s["name"]==skin][0]
    items=[]
    for s in sk["slots"]:                      # draw order = slot order
        slot=s["name"]; name=setup.get(slot)
        if slot not in att or name is None or name not in att[slot]: continue
        a=att[slot][name]
        bx,by=w[slotbone[slot]]
        cx=bx+a.get("x",0.0); cy=by+a.get("y",0.0)
        left=cx-a["width"]/2.0; top=cy+a["height"]/2.0
        items.append((a.get("path",name), left, top, a["width"], a["height"]))
    x0=min(i[1] for i in items); x1=max(i[1]+i[3] for i in items)
    y1=max(i[2] for i in items); y0=min(i[2]-i[4] for i in items)
    W=int(round(x1-x0)); H=int(round(y1-y0))
    canvas=Image.new("RGBA",(W,H),(0,0,0,0))
    for path,left,top,pw,ph in items:
        im=Image.open(os.path.join(imagesdir,path.replace("/",os.sep)+".png")).convert("RGBA")
        canvas.alpha_composite(im,(int(round(left-x0)), int(round(y1-top))))
    bb=canvas.getbbox()
    canvas=canvas.crop(bb)
    return canvas, x0+bb[0], y1-bb[1]
