import numpy as np, json, os
from PIL import Image, ImageDraw
import build_st2 as B, compose as C
new=np.asarray(Image.open('ST2-wall.new.png')).astype(np.float64)
old=np.asarray(Image.open('ST2-wall.prev.png')).astype(np.float64)
Pu=C.PLATE.copy(); Pu[B.Y0:B.Y1,B.X0:B.X1]=np.load('Pu_win.npy')
def recut(plate_rgb):
    out=[]
    for id_,x,y,im in C.fb_layers():
        im2=im.copy(); h,w=im.shape[:2]; im2[...,:3]=plate_rgb[y:y+h,x:x+w]; out.append((id_,x,y,im2))
    return out
OLD_L=C.fb_layers(); NEW_L=recut(Pu)
def comp(layers,patch,dx=0,dy=0):
    c=C.apply_patch(C.PLATE,patch) if patch is not None else C.PLATE.copy()
    for id_,x,y,im in layers: C.paste(c,im,x,y,dx,dy)
    return c
BOX=(2240,60,2450,285)   # 210x225 plate px
def label(img,text):
    im=Image.fromarray(np.clip(img,0,255).astype(np.uint8)); d=ImageDraw.Draw(im); d.rectangle([0,0,im.width,12],fill=(0,0,0)); d.text((2,0),text,fill=(255,255,255)); return np.asarray(im).astype(float)
def strip(tiles,names,k,filt=Image.BICUBIC):
    ups=[np.asarray(C.up(C.crop(t,BOX),k,filt)).astype(float) for t in tiles]
    ups=[label(u,n) for u,n in zip(ups,names)]
    return np.concatenate(ups,1)
os.makedirs('img',exist_ok=True)
wall_prev=comp([],old); wall_new=comp([],new)
for k,tag in ((0.55,'x055'),(1.0,'x1'),(3.0,'x3')):
    filt=Image.LANCZOS if k<1 else Image.BICUBIC
    s=strip([C.PLATE,wall_prev,wall_new],['plate (baked plume)','PREV patch, wall only','NEW patch, wall only'],k,filt)
    Image.fromarray(np.clip(s,0,255).astype(np.uint8)).save(f'img/before_after_wall_{tag}.png')
for k,tag in ((0.55,'x055'),(1.0,'x1'),(3.0,'x3')):
    filt=Image.LANCZOS if k<1 else Image.BICUBIC
    s=strip([C.PLATE,comp(OLD_L,old),comp(OLD_L,new),comp(NEW_L,new)],['plate','PREV patch+layers','NEW patch+layers(as shipped)','NEW patch+RECUT layers'],k,filt)
    Image.fromarray(np.clip(s,0,255).astype(np.uint8)).save(f'img/rest_composite_{tag}.png')
# sway sheets: x1 and x3, new patch with both layer sets, rest / +-4.5 px x / +-4.5 px y
combos=[(0,0),(4.5,0),(-4.5,0),(0,4.5),(0,-4.5)]
for set_name,layers in (('shipped_layers',OLD_L),('recut_layers',NEW_L)):
    for k,tag in ((1.0,'x1'),(3.0,'x3')):
        tiles=[comp(layers,new,dx,dy) for dx,dy in combos]; names=[f'rest' if (dx,dy)==(0,0) else f'sway dx{dx:+.1f} dy{dy:+.1f}' for dx,dy in combos]
        s=strip(tiles,names,k)
        if k==3.0:   # too wide: two rows
            half=3
            row1=np.concatenate([np.asarray(label(np.asarray(C.up(C.crop(t,BOX),k)).astype(float),n)) for t,n in zip(tiles[:3],names[:3])],1)
            row2=np.concatenate([np.asarray(label(np.asarray(C.up(C.crop(t,BOX),k)).astype(float),n)) for t,n in zip(tiles[3:],names[3:])]+[np.zeros_like(row1[:, :row1.shape[1]//3])],1)
            s=np.concatenate([row1,row2],0)
        Image.fromarray(np.clip(s,0,255).astype(np.uint8)).save(f'img/sway_{set_name}_{tag}.png')
print('ok')
