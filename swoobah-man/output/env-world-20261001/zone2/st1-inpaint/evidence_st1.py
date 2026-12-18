"""Evidence sheets from the PNG on disk (COMP.npy = plate with ST1-wall.new.png composited)."""
import numpy as np, json
from common import *
from PIL import ImageDraw
COMP=np.load('COMP.npy'); pj=json.load(open('patch.json'))
mfull=np.zeros(PLATE.shape[:2],bool); mfull[Y0:Y1,X0:X1]=np.load('mask_final.npy')
core=np.zeros(PLATE.shape[:2],bool); core[Y0:Y1,X0:X1]=np.load('mask_core_final.npy')
feat=np.zeros(PLATE.shape[:2],bool); feat[Y0:Y1,X0:X1]=np.load('features_win.npy')
def lab_(img,txt):
    im=Image.fromarray(np.asarray(img).astype(np.uint8)); d=ImageDraw.Draw(im); d.rectangle([0,0,6*len(txt)+8,14],fill=(0,0,0)); d.text((4,2),txt,fill=(255,255,0)); return np.asarray(im)
def crop(img,box): x0,y0,x1,y1=box; return img[y0:y1,x0:x1]
def rs(a,k,f=Image.LANCZOS): 
    im=Image.fromarray(np.clip(a+0.5,0,255).astype(np.uint8)); return np.asarray(im.resize((int(im.shape[1]*k) if False else int(im.width*k),int(im.height*k)),f))
def overlay(img,m,k,boxcol=(255,255,0),core_=None):
    b=rs(img,k).copy()
    for mm,col in ((m,boxcol),(core_,(0,255,0))):
        if mm is None: continue
        up_=np.kron(mm,np.ones((k,k),bool)); up_=up_[:b.shape[0],:b.shape[1]]
        rim=up_&~ndi.binary_erosion(up_,iterations=1); 
        b[rim]=col
    return b
box=(850,60,1070,275)   # 220x215
for k in (1,3):
    bx=crop(PLATE,box); ax=crop(COMP,box)
    mm=crop(mfull,box); cc=crop(core,box)
    ov=overlay(bx,mm,k,core_=cc) if k>1 else None
    if k==1:
        b=bx.copy(); 
        for m_,col in ((mm,(255,255,0)),(cc,(0,255,0))):
            rim=m_&~ndi.binary_erosion(m_); b[rim]=col
        ov=b
    sheet=np.concatenate([lab_(rs(bx,k),'BEFORE %dx'%k),lab_(ov,'MASK %dx (yellow=fill, green=strict plume)'%k),lab_(rs(ax,k),'AFTER %dx'%k)],1)
    Image.fromarray(sheet.astype(np.uint8)).save('img/E1_extent_mask_and_before_after_x%d.png'%k)
# phone-size: 390x560 crop at 1x (device px of a 390 css-px wide viewport) + the board at 0.5x
pb=(760,40,1150,600)
sheet=np.concatenate([lab_(crop(PLATE,pb),'BEFORE phone 390x560 @1x'),lab_(crop(COMP,pb),'AFTER phone 390x560 @1x')],1)
Image.fromarray(sheet.astype(np.uint8)).save('img/D_phone_390x560_x1.png')
hb=(560,0,1360,560)
b_=rs(crop(PLATE,hb),0.5,Image.BOX); a_=rs(crop(COMP,hb),0.5,Image.BOX)
Image.fromarray(np.concatenate([lab_(b_,'BEFORE board 0.5x (800x560 region)'),lab_(a_,'AFTER board 0.5x')],1).astype(np.uint8)).save('img/D_board_x0.5.png')
# 3x of the three sub-areas (worst-case detail), after only + before
for nm,bb in dict(top_wall=(900,70,1010,145),ledge_vein=(895,130,1030,200),lane_vent=(905,185,1020,262)).items():
    s=np.concatenate([lab_(rs(crop(PLATE,bb),3),'BEFORE '+nm+' 3x'),lab_(rs(crop(COMP,bb),3),'AFTER '+nm+' 3x')],1)
    Image.fromarray(s.astype(np.uint8)).save('img/R_%s_x3.png'%nm)
# 1x full-res crop of AFTER only, no overlay (what a viewer sees)
Image.fromarray(crop(COMP,box).astype(np.uint8)).save('img/A_after_x1_clean.png')
# residue map: |COMP-PLATE| and beige signature
Lc=lab(COMP); reg=ndi.binary_dilation(mfull,structure=disk(2))
bs=(reg&(Lc[...,2]>11)&(Lc[...,0]>24)&~((Lc[...,1]>40)&(Lc[...,2]>22))&~feat)
vis=COMP.copy(); vis[bs]=(0,255,0)
Image.fromarray(rs(crop(vis,box),3).astype(np.uint8)).save('img/R_beige_signature_after_green_x3.png')
ext=dict(strict_plume_px=int(core.sum()),fill_mask_px=int(mfull.sum()))
ys,xs=np.nonzero(core); ext['strict_plume_bbox_xyxy']=[int(xs.min()),int(ys.min()),int(xs.max()),int(ys.max())]
ys,xs=np.nonzero(mfull); ext['fill_mask_bbox_xyxy']=[int(xs.min()),int(ys.min()),int(xs.max()),int(ys.max())]
ext['patch']=pj
json.dump(ext,open('extent.json','w'),indent=1); print(ext)
