"""Compose engine sheets + measure the thief rig from RENDERED PIXELS.
Root pinned per SPINE-S40-RECIPE gotcha D: frame 0 of every clip is the setup
pose, so its alpha bbox in root coords is known from _rigmath.setup_compose."""
import os, json, glob
from PIL import Image
import numpy as np
import _rigmath as R

HERE=os.path.dirname(os.path.abspath(__file__))
SEQ=os.path.join(HERE,"_seq"); SH=os.path.join(HERE,"sheets")
os.makedirs(SH,exist_ok=True)
TILE_BOARD=27.5; TILE_RIG=55.0
CLIPS=[("idle",1.0,12,True),("walk",0.4,30,True),("turn",0.12,25,False),
       ("eat",0.15,40,False),("hit",0.4,30,False),("down",1.1,20,False),
       ("cheer",0.6,30,False)]
SKINS=("front","side","back")
sk=R.load()
setup={s:R.setup_compose(sk,s)[1:] for s in SKINS}   # (x0_root, y1_root)

def frames(anim,skin):
    return sorted(glob.glob(os.path.join(SEQ,f"{anim}-{skin}","*.png")))

# pass 1 - measure everything in ROOT coords (rig px)
meas={}
for anim,dur,fps,loop in CLIPS:
    for skin in SKINS:
        fs=frames(anim,skin)
        im0=Image.open(fs[0]); bb0=im0.getbbox()
        x0r,y1r=setup[skin]
        rx=bb0[0]-x0r; ry=bb0[1]+y1r          # root pixel inside these renders
        rec={"root_px":[rx,ry],"frames":[]}
        for f in fs:
            b=Image.open(f).getbbox()
            a=np.array(Image.open(f))[:,:,3]
            ys,xs=np.where(a>=32)
            rec["frames"].append({"l":b[0]-rx,"r":b[2]-rx,"t":ry-b[1],"b":ry-b[3],
                                  "b32":ry-(ys.max()+1),"l32":xs.min()-rx,"r32":xs.max()+1-rx})
        meas[(anim,skin)]=rec

# pass 2 - one cell that fits every frame of every sheet
L=min(fr["l"] for r in meas.values() for fr in r["frames"])
Rt=max(fr["r"] for r in meas.values() for fr in r["frames"])
T=max(fr["t"] for r in meas.values() for fr in r["frames"])
B=min(fr["b"] for r in meas.values() for fr in r["frames"])
pad=2
cw_rig=int(np.ceil((max(Rt,-L)+pad)*2/2)*2)      # symmetric about root, even
BELOW_RIG=8   # 4 board px kept under the root so a below-ground bleed is VISIBLE in the sheet
cell_w_rig=cw_rig; cell_h_rig=int(np.ceil((T+pad+BELOW_RIG)/2)*2)
root_in_cell_rig=(cell_w_rig//2, int(round(T+pad)))
print("rig-px envelope  L%.1f R%.1f T%.1f B%.1f"%(L,Rt,T,B))
print("cell rig",cell_w_rig,cell_h_rig,"root",root_in_cell_rig)
cell_w=cell_w_rig//2; cell_h=cell_h_rig//2
root_cell=(root_in_cell_rig[0]//2, root_in_cell_rig[1]//2)
print("cell board",cell_w,cell_h,"root",root_cell)

sheets={}
for anim,dur,fps,loop in CLIPS:
    for skin in SKINS:
        fs=frames(anim,skin); rec=meas[(anim,skin)]; rx,ry=rec["root_px"]
        n=len(fs)
        big=Image.new("RGBA",(cell_w_rig*n,cell_h_rig),(0,0,0,0))
        for i,f in enumerate(fs):
            im=Image.open(f).convert("RGBA")
            big.alpha_composite(im,(int(i*cell_w_rig+root_in_cell_rig[0]-rx),
                                    int(root_in_cell_rig[1]-ry)))
        out=big.resize((cell_w*n,cell_h),Image.LANCZOS)
        name=f"{anim}-{skin}.png"; out.save(os.path.join(SH,name))
        w=[fr["r"]-fr["l"] for fr in rec["frames"]]
        sheets[name]={"animation":anim,"skin":skin,"frames":n,
            "loop":loop,"loop_seconds":dur,"sheet_fps":fps,
            "cell":[cell_w,cell_h],"root_in_cell":list(root_cell),
            "max_width_rig_px":round(max(w),1),
            "max_width_board_px":round(max(w)/2,1),
            "max_width_tiles":round(max(w)/2/TILE_BOARD,3),
            "max_top_rig_px":round(max(fr["t"] for fr in rec["frames"]),1),
            "min_y_rig_px":round(min(fr["b"] for fr in rec["frames"]),1),
            "min_y_rig_px_opaque":round(min(fr["b32"] for fr in rec["frames"]),1),
            "max_excursion_tiles":round(max(max(fr["r"],-fr["l"]) for fr in rec["frames"])*2/2/TILE_BOARD/2*2,3)}
json.dump({"figure":"thief","rig_height_px":100,"board_scale_px":50,
           "tile_board_px":TILE_BOARD,"cell":[cell_w,cell_h],
           "root_in_cell":list(root_cell),"sheets":sheets},
          open(os.path.join(SH,"sheets.json"),"w"),indent=1)
print()
print(f"{'sheet':20s} {'n':>3s} {'fps':>4s} {'wid rig':>8s} {'tiles':>6s} {'top':>6s} {'minY':>6s} {'minY32':>7s}")
for k,v in sheets.items():
    print(f"{k:20s} {v['frames']:3d} {v['sheet_fps']:4d} {v['max_width_rig_px']:8.1f} "
          f"{v['max_width_tiles']:6.3f} {v['max_top_rig_px']:6.1f} {v['min_y_rig_px']:6.1f} {v['min_y_rig_px_opaque']:7.1f}")
