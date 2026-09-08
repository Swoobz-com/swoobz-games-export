import json, os, glob, numpy as np
from PIL import Image

OUT="output/spine-s40/doze"; SEQ=f"{OUT}/_seq"
SETUP={"front":(-50.5,50.5),"side":(-43.5,43.5),"back":(-51.0,51.0)}
S=0.5                       # board scale: 1 rig px -> 0.5 board px
TILE=27.5                   # board px per tile
CELL_W, CELL_H = 84, 62     # board px
ROOT=(42, 59)               # root pixel inside the cell (x, y-from-top)
ANIMS={"idle":(1.0,12,True),"blink":(0.12,25,False),"walk":(0.8,30,True),
       "turn":(0.12,25,False),"power":(0.5,32,True)}

def bbox(im,thr=8):
    a=np.array(im.convert("RGBA"))[:,:,3]
    ys,xs=np.nonzero(a>=thr)
    return xs.min(),ys.min(),xs.max(),ys.max()

# --- per-skin mapping from render pixels to rig coords
MAP={}
for sk,(xl,xr) in SETUP.items():
    im=Image.open(f"{SEQ}/setup-{sk}/setup_0000.png")
    x0,y0,x1,y1=bbox(im)
    w_px=(x1+1)-x0; h_px=(y1+1)-y0
    rootx=x0+(0-xl)*S; rooty=y1+1
    MAP[sk]=(rootx,rooty)
    print(f"setup {sk}: img {im.size} bbox {(x0,y0,x1,y1)} w{w_px} (expect {(xr-xl)*S:.1f}) h{h_px} (expect 50) root px ({rootx:.2f},{rooty})")

os.makedirs(f"{OUT}/sheets",exist_ok=True)
meta={"figure":"doze","board_scale_px":50,"rig_height_px":100,"tile_board_px":TILE,
      "cell":[CELL_W,CELL_H],"root_in_cell":list(ROOT),
      "walk_cycle_tiles":2,"note":"cells are transparent; root pinned; y=0 is the ground line",
      "sheets":{}}
for anim,(dur,fps,loop) in ANIMS.items():
    for sk in ("front","side","back"):
        files=sorted(glob.glob(f"{SEQ}/{anim}-{sk}/{anim}_*.png"))
        rx,ry=MAP[sk]
        n=len(files)
        sheet=Image.new("RGBA",(CELL_W*n,CELL_H),(0,0,0,0))
        maxw=0; below=0; minx=1e9; maxx=-1e9; top=-1e9
        for i,f in enumerate(files):
            im=Image.open(f).convert("RGBA")
            # paste so that the render's root pixel lands on the cell root
            ox=int(round(i*CELL_W+ROOT[0]-rx)); oy=int(round(ROOT[1]-ry))
            sheet.alpha_composite(im,(ox,oy))
            a=np.array(im)[:,:,3]
            ys,xs=np.nonzero(a>=8)
            if len(xs)==0: continue
            lo=(xs.min()-rx)/S; hi=(xs.max()+1-rx)/S     # rig units
            minx=min(minx,lo); maxx=max(maxx,hi)
            maxw=max(maxw,(xs.max()+1-xs.min()))
            top=max(top,(ry-ys.min())/S)
            b=int((a[int(round(ry)):]>=8).sum())
            below=max(below,int(((np.nonzero(a>=8)[0])>=ry).sum()))
        sheet.save(f"{OUT}/sheets/{anim}-{sk}.png")
        meta["sheets"][f"{anim}-{sk}"]={
            "frames":int(n),"loop":loop,"loop_seconds":dur,"sheet_fps":fps,
            "cell":[CELL_W,CELL_H],"root_in_cell":list(ROOT),
            "max_width_board_px":round(float(maxw),2),
            "max_width_tiles":round(float(maxw)/TILE,3),
            "x_envelope_rig":[round(float(minx),2),round(float(maxx),2)],
            "x_envelope_tiles":round(float((maxx-minx)*S/TILE),3),
            "max_top_rig":round(float(top),2),
            "pixels_below_ground":int(below)}
        print(f"{anim}-{sk}: {n} cells, maxw {maxw} bpx = {maxw/TILE:.3f} tiles, "
              f"env {(maxx-minx)*S/TILE:.3f} tiles, top {top:.1f} rig, below-ground {below}")
json.dump(meta,open(f"{OUT}/sheets/sheets.json","w"),indent=1)
