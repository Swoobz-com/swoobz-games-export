"""D14 raft/chest cutter; only writes inside this output folder.
Canonical key_green matte, edge-only despill, premultiplied resizing.
Registration uses one common chest body, not drifting generated bases.
"""
from pathlib import Path
import json, importlib.util, hashlib
import cv2
import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter
from PIL import Image, ImageDraw, ImageFont
D=Path(__file__).resolve().parent; W=D/'chest-work'; R=D.parent
sp=importlib.util.spec_from_file_location('canonical_key',str(Path.home()/'.claude/skills/slot-asset-pack-from-reference/tools/key_and_grade.py'))
k=importlib.util.module_from_spec(sp);sp.loader.exec_module(k)
LUMA=np.array([.2126,.7152,.0722],np.float32)
def rgba(path):return np.array(Image.open(path).convert('RGBA'))
def save(a,path):Image.fromarray(np.clip(np.rint(a),0,255).astype(np.uint8),'RGBA').save(path)
def bleed(a):
 a=a.copy(); mask=a[:,:,3]>200
 if mask.any():
  idx=distance_transform_edt(~mask,return_distances=False,return_indices=True)
  edge=a[:,:,3]<245
  a[:,:,:3][edge]=a[idx[0][edge],idx[1][edge],:3]
 edge=distance_transform_edt(a[:,:,3]>250)<=3
 a[:,:,1][edge]=np.minimum(a[:,:,1][edge],np.maximum(a[:,:,0][edge],a[:,:,2][edge]))
 return a

def keyed(im):
 rgb=np.array(im.convert('RGB'));_,alpha=k.key_green(rgb[:,:,::-1])
 screen=(rgb[:,:,1].astype(float)>rgb[:,:,0]+2.0)&(rgb[:,:,1].astype(float)>rgb[:,:,2]+12.0)
 alpha[screen]=0
 out=np.dstack([rgb,alpha*255]).astype(np.uint8)
 return bleed(out)

def resize(a,size):
 f=a.astype(np.float32)/255; f[:,:,:3]*=f[:,:,3:4]
 f=cv2.resize(f,size,interpolation=cv2.INTER_AREA)
 f[:,:,:3]/=np.maximum(f[:,:,3:4],1e-6)
 return bleed(np.clip(np.rint(f*255),0,255).astype(np.uint8))

def bbox(a,thr=8):
 y,x=np.where(a[:,:,3]>thr);return [int(x.min()),int(y.min()),int(x.max()+1),int(y.max()+1)]
def crop(a):
 x0,y0,x1,y1=bbox(a);return a[y0:y1,x0:x1]
def poly(shape,pts):
 m=np.zeros(shape[:2],np.uint8);cv2.fillPoly(m,[np.rint(pts).astype(np.int32)],255);return m

def over(back,front):
 a=back.astype(np.float32)/255;b=front.astype(np.float32)/255
 al=b[:,:,3:4]+a[:,:,3:4]*(1-b[:,:,3:4])
 rgb=(b[:,:,:3]*b[:,:,3:4]+a[:,:,:3]*a[:,:,3:4]*(1-b[:,:,3:4]))/np.maximum(al,1e-8)
 return np.clip(np.rint(np.concatenate([rgb,al],2)*255),0,255).astype(np.uint8)

def colour(a,mask,targetL,targetS,hue=None,gain=.35):
 rgb=a[:,:,:3].astype(np.float32)/255
 hsv=cv2.cvtColor(rgb,cv2.COLOR_RGB2HSV)
 hsv[:,:,1]=np.clip(targetS/255+(hsv[:,:,1]-np.median(hsv[:,:,1][mask]))*.10,.01,.98)
 if hue is not None:hsv[:,:,0]=hue
 oldL=rgb@LUMA*255
 desired=np.maximum(targetL-24,targetL+(oldL-np.mean(oldL[mask]))*gain)
 unit=hsv.copy();unit[:,:,2]=1
 ratios=cv2.cvtColor(unit,cv2.COLOR_HSV2RGB)
 hsv[:,:,2]=np.clip(desired/(ratios@LUMA*255),0,1)
 out=a.copy();out[:,:,:3]=np.clip(np.rint(cv2.cvtColor(hsv,cv2.COLOR_HSV2RGB)*255),0,255)
 return out

raw=keyed(Image.open(W/'raft-raw.png'));save(raw,W/'raft-keyed-native.png')
a=crop(raw); h,w=a.shape[:2]
# Narrow over-wide generated side logs; preserve texture and log order.
xx=np.interp(np.linspace(0,1,352),[0,.13,.87,1],[0,.20,.80,1])*(w-1)
yy=np.linspace(0,h-1,320);mx,my=np.meshgrid(xx,yy)
f=a.astype(np.float32);f[:,:,:3]*=f[:,:,3:4]/255
f=cv2.remap(f,mx.astype(np.float32),my.astype(np.float32),cv2.INTER_CUBIC,borderMode=cv2.BORDER_CONSTANT)
f[:,:,:3]/=np.maximum(f[:,:,3:4]/255,1e-6)
a=bleed(np.clip(np.rint(f),0,255).astype(np.uint8))
Y,X=np.mgrid[:320,:352]
face=(X>=48)&(X<304)&(Y>=45)&(Y<247)&(a[:,:,3]>250)
logs=(((X>=5)&(X<44))|((X>=308)&(X<347)))&(Y>=45)&(Y<247)&(a[:,:,3]>250)
a=colour(a,face,140,118,hue=33);save(a,D/'raft_cell.png')
face_soft=np.zeros((320,352),np.float32);face_soft[44:247,46:306]=1
face_soft=cv2.GaussianBlur(face_soft,(5,5),.7)
litcolour=colour(a,face,210,130,hue=47,gain=1.0)
lit=a.copy();lit[:,:,:3]=np.rint(a[:,:,:3]*(1-face_soft[:,:,None])+litcolour[:,:,:3]*face_soft[:,:,None])
save(lit,D/'raft_cell_lit.png')
Image.fromarray(face.astype(np.uint8)*255).save(W/'raft-face-mask.png')
Image.fromarray(logs.astype(np.uint8)*255).save(W/'raft-logs-mask.png')
pad=32;mask=np.pad(a[:,:,3]/255,((pad,pad),(pad,pad)))
dist=distance_transform_edt(mask<.5)
bloom=np.exp(-.5*(dist/10)**2)*(dist<=27)*(1-mask)*.48
g=np.zeros((*mask.shape,4),np.float32);g[:,:,:3]=[180,100,28];g[:,:,3]=bloom*255
save(g,D/'raft_cell_glow.png')
sw,sh=704,576;sy,sx=np.mgrid[:sh,:sw]
dx=np.maximum(np.abs(sx-352)-145,0);dy=np.abs(sy-384)
sigma=56/(np.sqrt(2*np.log(20))-np.sqrt(2*np.log(2)))
shade=.45*np.exp(-.5*((dx/sigma)**2+(dy/sigma)**2));shade[shade<.002]=0
s=np.zeros((sh,sw,4),np.float32);s[:,:,3]=shade*255;save(s,D/'raft_cell_shadow.png')

sheet=Image.open(W/'chest-sheet-raw.png').convert('RGB');states={}
for name,(qx,qy) in {'closed':(0,0),'mid':(1,0),'open':(0,1),'coins':(1,1)}.items():
 ar=keyed(sheet.crop((qx*1024,qy*1024,(qx+1)*1024,(qy+1)*1024)))
 states[name]=resize(ar,(384,384));save(states[name],W/f'chest-{name}-keyed.png')
# Common downward gamma preserves common body across every state.
closed=states['closed'];opaque=closed[:,:,3]>250
v=closed[:,:,:3][opaque].max(axis=1)/255;lo,hi=1.,3.
for _ in range(36):
 gam=(lo+hi)/2
 if np.mean(255*v**gam)>140:lo=gam
 else:hi=gam
gamma=(lo+hi)/2
for state in ('closed','mid','open'):
 states[state][:,:,:3]=np.rint(255*(states[state][:,:,:3].astype(float)/255)**gamma)
(W/'chest-grade.json').write_text(json.dumps({'shared_gamma':gamma,'target_closed_brightest':140}))
# Hand-marked top rim and body boundary on 384px sheet cells.
cy,cx=np.mgrid[:384,:384]
cutline=np.interp(np.arange(384),[0,65,157,332,383],[206,206,254,210,210])
bm=(cy>=cutline[None,:]).astype(np.uint8)*255
master=states['open'].copy()
master[:,:,3]=np.minimum(master[:,:,3],bm);save(master,W/'chest-master-body.png')
anchors={
 'open':np.float32([[65,206],[157,254],[332,210]]),
 'mid':np.float32([[62,199],[148,247],[324,194]]),
 'closed':np.float32([[60,183],[146,235],[321,184]])}
dst=anchors['open'];assembled={}
for name in ('closed','mid','open'):
 mat=cv2.getAffineTransform(anchors[name],dst)
 aligned=cv2.warpAffine(states[name],mat,(384,384),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT)
 top=aligned.copy();top[:,:,3]=np.where(bm>0,0,top[:,:,3])
 out=over(top,master);save(out,W/f'chest-{name}-registered.png');assembled[name]=out
bx0,by0,bx1,by1=bbox(master);scale=216/(bx1-bx0)
top=min(bbox(v)[1] for v in assembled.values());yscale=238/(by1-top)
unionleft=min(bbox(v)[0] for v in assembled.values());unionright=max(bbox(v)[2] for v in assembled.values())
shiftx=176-scale*(unionleft+unionright)/2
anchorx=scale*(bx0+bx1)/2+shiftx
(W/'chest-anchor.json').write_text(json.dumps({'contact_anchor':[anchorx,291],'body_width_target':216}))
transform=np.array([[scale,0,shiftx],[0,yscale,291-yscale*by1]],np.float32)
for name,out in assembled.items():
 result=cv2.warpAffine(out,transform,(352,352),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT)
 save(bleed(result),D/f'chest_{name}.png')
bodyout=cv2.warpAffine(master,transform,(352,352),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT)
save(bodyout,W/'chest-body-shared.png')
bodyregion=cv2.warpAffine(bm,transform,(352,352),flags=cv2.INTER_NEAREST,borderMode=cv2.BORDER_CONSTANT)
Image.fromarray(bodyregion).save(W/'chest-sidewall-region.png')
coins=crop(states['coins']);coins=resize(coins,(210,145))
c=np.zeros((352,352,4),np.uint8);coinx=round(anchorx-105);c[53:198,coinx:coinx+210]=coins;save(bleed(c),D/'chest_coins.png')
cy,cx=np.mgrid[:352,:352];alpha=.35*np.exp(-.5*(((cx-anchorx)/78)**2+((cy-280)/15)**2));alpha[alpha<.003]=0
shadow=np.zeros((352,352,4),np.float32);shadow[:,:,3]=alpha*255;save(shadow,D/'chest_shadow.png')
print('CUT COMPLETE')
