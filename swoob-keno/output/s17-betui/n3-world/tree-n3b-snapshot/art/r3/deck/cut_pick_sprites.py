"""Local sprite key/grade and measurement. No API calls; writes only art/r3.
Uses canonical key_and_grade alpha, replaces blanket despill with edge-only cleanup.
"""
from pathlib import Path
import json, hashlib, importlib.util
import numpy as np
from scipy import ndimage as ndi
from PIL import Image, ImageDraw, ImageFont
R=Path(__file__).resolve().parents[1]; D=R/'deck'; B=R/'boats'; W=D/'pick-sprite-work'
WEIGHTS=np.array([.2126,.7152,.0722]); FONT='C:/Windows/Fonts/arialbd.ttf'
spec=importlib.util.spec_from_file_location('canonical_key',Path.home()/'.claude/skills/slot-asset-pack-from-reference/tools/key_and_grade.py')
mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
def lum(rgb):
 s=np.asarray(rgb,dtype=float)/255
 return np.where(s<=.04045,s/12.92,((s+.055)/1.055)**2.4)@WEIGHTS
def linear_rgb(x):return np.where(x<=.0031308,x*12.92,1.055*np.maximum(x,0)**(1/2.4)-.055)*255
def bleed(a):
 rgb=a[:,:,:3].copy();alpha=a[:,:,3];clean=alpha>=245
 _,inds=ndi.distance_transform_edt(~clean,return_indices=True)
 edge=ndi.binary_dilation(alpha<245,iterations=3)&(alpha>0)
 rgb[edge,1]=np.minimum(rgb[edge,1],np.maximum(rgb[edge,0],rgb[edge,2]))
 rgb[alpha==0]=rgb[inds[0][alpha==0],inds[1][alpha==0]]
 return np.dstack([rgb,alpha]).astype(np.uint8)
def keyed(name):
 a=np.array(Image.open(W/name).convert('RGB'));_,alpha=mod.key_green(a[:,:,::-1].copy())
 labs,n=ndi.label(alpha>.05);counts=np.bincount(labs.ravel());counts[0]=0
 keep=labs==np.argmax(counts);alpha*=ndi.binary_dilation(keep,iterations=2)
 clean=alpha>.99;_,idx=ndi.distance_transform_edt(~clean,return_indices=True)
 rgb=a.astype(float); edge=(alpha<.999)&(alpha>0)
 rgb[edge]=rgb[idx[0][edge],idx[1][edge]]
 return bleed(np.dstack([rgb,np.rint(alpha*255)]).astype(np.uint8))
def save_rgba(a,path):
 a=bleed(a);Image.fromarray(a,'RGBA').save(path);return np.array(Image.open(path))
def bbox(alpha):
 y,x=np.where(alpha>0)
 return [int(x.min()),int(y.min()),int(x.max()+1),int(y.max()+1)] if len(x) else None
def sprite_stats(path):
 a=np.array(Image.open(path));rgb=a[:,:,:3].astype(float);alpha=a[:,:,3];mask=alpha>127
 ring=(ndi.binary_dilation(~mask,iterations=2)&mask)|((alpha>0)&(alpha<255))
 excess=np.maximum(0,rgb[:,:,1]-np.maximum(rgb[:,:,0],rgb[:,:,2]))
 mx=rgb.max(2);sat=(mx-rgb.min(2))/np.maximum(mx,1)
 return {'file':path.relative_to(R).as_posix(),'size':list(Image.open(path).size),'bytes':path.stat().st_size,'alpha_bbox_xyxy':bbox(alpha),'opaque_area_alpha_gt127':int(mask.sum()),'edge_ring_pixels':int(ring.sum()),'green_edge_mean_255':float(excess[ring].mean()) if ring.any() else 0,'green_edge_max_255':float(excess[ring].max()) if ring.any() else 0,'green_spill_pct_alpha_gt0':float(((excess>2)&(alpha>0)).sum()/(alpha>0).sum()*100),'brightest_channel_mean':float(mx[mask].mean()) if mask.any() else None,'saturation_mean':float(sat[mask].mean()) if mask.any() else None,'headroom_pass':bool(mx[mask].mean()<=148 and sat[mask].mean()>=.45) if mask.any() else None,'sha256':hashlib.sha256(path.read_bytes()).hexdigest()}
raft=keyed('raft-raw.png');bb=bbox(raft[:,:,3]);crop=Image.fromarray(raft).crop((bb[0]-5,bb[1]-5,bb[2]+5,bb[3]+5));crop=crop.resize((352,round(crop.height*352/crop.width)),Image.Resampling.LANCZOS)
a=bleed(np.array(crop));rgb=a[:,:,:3].astype(float);alpha=a[:,:,3];h,w=alpha.shape
mask=alpha>127;lo,hi=1.,4.
for _ in range(40):
 gam=(lo+hi)/2;v=255*(rgb/255)**gam
 if v.max(2)[mask].mean()>126:lo=gam
 else:hi=gam
rgb=255*(rgb/255)**hi
# Quiet dark numeral reserve; soft stain preserves texture and does not change geometry.
y,x=np.mgrid[:h,:w];cx=w*.5;cy=h*.49
rx=w*.27;ry=h*.255;d=((x-cx)/rx)**6+((y-cy)/ry)**6
stain=1-np.clip((d-.45)/.9,0,1);stain=ndi.gaussian_filter(stain,3)
rgb*=1-.32*stain[:,:,None]
# Smooth highlight shoulder creates contrast room without flattening the grain.
base_lin=np.where((rgb/255)<=.04045,(rgb/255)/12.92,((rgb/255+.055)/1.055)**2.4)
base_y=base_lin@WEIGHTS; shouldered=.18*(1-np.exp(-base_y/.18))
base_lin*= (shouldered/np.maximum(base_y,1e-8))[:,:,None]
rgb=linear_rgb(base_lin)
idle=np.dstack([np.clip(np.rint(rgb),0,255).astype(np.uint8),alpha]);idle=save_rgba(idle,D/'raft_cell.png')
center=(np.abs(x-cx)<=w*.22)&(np.abs(y-cy)<=h*.20)&mask
face=(y>=h*.14)&(y<=h*.74)&(x>=w*.1)&(x<=w*.9)&mask
boundary=face&~ndi.binary_dilation(center,iterations=9)
lin=np.where((idle[:,:,:3]/255)<=.04045,(idle[:,:,:3]/255)/12.92,((idle[:,:,:3]/255+.055)/1.055)**2.4)
iy0=lin@WEIGHTS
# Preserve local grain and end-grain instead of blending to a flat solid gold.
away=ndi.distance_transform_edt(~center);weight=np.clip(away/8,0,1);weight=weight*weight*(3-2*weight)
target_y=iy0+(3.15*(iy0+.05)-.05-iy0)*weight
# Within numeral reserve use a restrained warm lift, never a bright text backing.
target_y+=.006*(1-weight)
scaled=lin*(target_y/np.maximum(iy0,1e-6))[:,:,None]
# Gamut map toward equal-luminance neutral only as far as needed for RGB <= 1.
maxc=scaled.max(2);desat=np.clip((maxc-1)/np.maximum(maxc-target_y,1e-6),0,1)
litlin=scaled*(1-desat[:,:,None])+target_y[:,:,None]*desat[:,:,None]
lit=np.dstack([np.clip(np.rint(linear_rgb(litlin)),0,255).astype(np.uint8),alpha]);lit=save_rgba(lit,D/'raft_cell_lit.png')
Image.fromarray((center*255).astype(np.uint8)).save(W/'numeral-region-mask.png')
Image.fromarray((boundary*255).astype(np.uint8)).save(W/'state-boundary-mask.png')
boat=keyed('boat-raw.png');bb=bbox(boat[:,:,3]);obj=Image.fromarray(boat).crop(bb);obj=obj.resize((300,round(obj.height*300/obj.width)),Image.Resampling.LANCZOS)
canvas=Image.new('RGBA',(432,488));canvas.paste(obj,(66,(488-obj.height)//2));ba=bleed(np.array(canvas));brgb=ba[:,:,:3].astype(float)
# Hand-marked main sail polygon, source coordinate frame = 768px generation preview.
poly=[(291,123),(546,264),(499,514),(259,375),(237,336),(242,254)]
origsize=Image.open(W/'boat-raw.png').width;sc=origsize/768
pts=[(round((px*sc-bb[0])*300/(bb[2]-bb[0])+66),round((py*sc-bb[1])*300/(bb[2]-bb[0])+(488-obj.height)//2)) for px,py in poly]
pm=Image.new('L',canvas.size);ImageDraw.Draw(pm).polygon(pts,fill=255);sail=np.array(pm)>0
mx=brgb.max(2);mn=brgb.min(2);sat=(mx-mn)/np.maximum(mx,1);L=brgb@WEIGHTS
cloth=sail&(sat<.35)&(L<180)&(ba[:,:,3]>240)
f=ndi.gaussian_filter(cloth.astype(float),1.2);brgb*=1-.40*f[:,:,None]
# Grade only warm timber; black cloth and white skull are reserved colours.
wood=(brgb[:,:,0]>1.15*brgb[:,:,1])&(brgb[:,:,1]>1.20*brgb[:,:,2])&(sat>.45)&(ba[:,:,3]>240)
wlo,whi=1.,3.
for _ in range(35):
 wg=(wlo+whi)/2;wrgb=255*(brgb/255)**wg
 if wrgb.max(2)[wood].mean()>138:wlo=wg
 else:whi=wg
wf=ndi.gaussian_filter(wood.astype(float),1)
brgb=brgb*(1-wf[:,:,None])+(255*(brgb/255)**whi)*wf[:,:,None]
ba[:,:,:3]=np.rint(brgb).astype(np.uint8);ba=save_rgba(ba,B/'pick_boat.png')
Image.fromarray((wood*255).astype(np.uint8)).save(W/'boat-timber-mask.png')
Image.fromarray((cloth*255).astype(np.uint8)).save(W/'sail-cloth-mask.png')
sy,sx=np.mgrid[:488,:432];shadow=np.exp(-.5*(((sx-220)/65)**2+((sy-381)/15)**2));shadow[shadow<.01]=0
sa=np.zeros((488,432,4),dtype=np.uint8);sa[:,:,3]=np.rint(shadow*77).astype(np.uint8);Image.fromarray(sa).save(B/'pick_boat_shadow.png')
cream=np.array([243,230,200]);whiteY=float(lum(cream));iy=lum(idle[:,:,:3]);ly=lum(lit[:,:,:3])
nums={'source':'User task 2026-09-20; D14-GAP-PLAN raft section; producer measurement, not independent art approval','generation_usd':.45,'generation_count':3,'raft_downward_gamma':hi,'styles':{k:sprite_stats(v) for k,v in [('raft_idle',D/'raft_cell.png'),('raft_lit',D/'raft_cell_lit.png'),('boat',B/'pick_boat.png'),('shadow',B/'pick_boat_shadow.png')]},'raft':{'numeral_color':'#F3E6C8 (user permitted assumption; proof does not alter live DOM)','contrast_method':'WCAG linear sRGB relative luminance; minimum across entire numeral-reserve mask, not mean face','numeral_mask_bbox':bbox(center.astype(np.uint8)),'numeral_mask_pixels':int(center.sum()),'idle_numeral_contrast_min':float(((whiteY+.05)/(iy[center]+.05)).min()),'lit_numeral_contrast_min':float(((whiteY+.05)/(ly[center]+.05)).min()),'boundary_method':'Pixel-paired WCAG contrast idle vs lit over top face outside dilated central numeral reserve; mask saved','boundary_pixels':int(boundary.sum()),'idle_lit_boundary_contrast_min':float(((ly[boundary]+.05)/(iy[boundary]+.05)).min()),'idle_lit_boundary_contrast_mean':float(((ly[boundary]+.05)/(iy[boundary]+.05)).mean()),'silhouette_iou':float(np.logical_and(idle[:,:,3]>127,lit[:,:,3]>127).sum()/np.logical_or(idle[:,:,3]>127,lit[:,:,3]>127).sum()),'alpha_identical':bool(np.array_equal(idle[:,:,3],lit[:,:,3]))},'boat':{'sail_method':'Hand-bounded sail polygon; neutral cloth only, skull excluded; mask saved. L=BT709 gamma-encoded luma 0-255','sail_pixels':int(cloth.sum()),'sail_cloth_L_mean':float((ba[:,:,:3].astype(float)@WEIGHTS)[cloth].mean()),'whole_object_width_px':300,'composite_whole_object_width_px':75,'hull_excluding_bowsprit_width_px_approx':280,'hull_cell_width_pct_approx':70/88.5*100,'canvas_margin_x_pct':66/432*100,'contact_anchor_canvas_px':[220,381]}}
woodrgb=ba[:,:,:3].astype(float)[wood];wmx=woodrgb.max(1);wsat=(wmx-woodrgb.min(1))/np.maximum(wmx,1)
nums['boat']['timber_headroom']={'brightest_channel_mean':float(wmx.mean()),'saturation_mean':float(wsat.mean()),'gamma':whi,'pixels':int(wood.sum()),'pass':bool(wmx.mean()<=148 and wsat.mean()>=.45)}
(D/'pick-sprite-numbers.json').write_text(json.dumps(nums,indent=2),encoding='utf-8')
# Reuse the arrays without reading masters again in the proof builder.
exec((D/'build_pick_proof.py').read_text(encoding='utf-8'))
