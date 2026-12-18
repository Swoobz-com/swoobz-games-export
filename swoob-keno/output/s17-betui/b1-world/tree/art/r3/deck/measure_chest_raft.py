"""Measure shipped PNGs and produce static live-rect compositing evidence.
Numerals in the proof are separate Pillow text, not a DOM integration claim.
All metrics are deterministic producer measurements, not independent art QA.
"""
from pathlib import Path
import json,hashlib
import numpy as np, cv2
from scipy.ndimage import distance_transform_edt
from PIL import Image,ImageDraw,ImageFont
D=Path(__file__).resolve().parent;W=D/'chest-work';R=D.parent
L=np.array([.2126,.7152,.0722]); FONT='C:/Windows/Fonts/arialbd.ttf'
def im(name):return Image.open(D/name).convert('RGBA')
def arr(name):return np.array(im(name))
def linear(rgb):
 s=np.array(rgb,dtype=float)/255;return np.where(s<=.04045,s/12.92,((s+.055)/1.055)**2.4)
def rel(rgb):return linear(rgb)@L
def bb(a):
 y,x=np.where(a[:,:,3]>0);return [int(x.min()),int(y.min()),int(x.max()+1),int(y.max()+1)]
def check(size):
 yy,xx=np.mgrid[:size[1],:size[0]];v=np.where(((xx//12+yy//12)%2)==0,47,64).astype(np.uint8)
 return Image.fromarray(np.dstack([v,v,v,np.full_like(v,255)]))
def place(base,layer,xy,size=None):
 if size:layer=layer.resize(size,Image.Resampling.LANCZOS)
 base.alpha_composite(layer,(round(xy[0]),round(xy[1])))
def addlight(base,layer,xy,size=None,strength=1):
 if size:layer=layer.resize(size,Image.Resampling.LANCZOS)
 overlay=Image.new('RGBA',base.size);overlay.alpha_composite(layer,(round(xy[0]),round(xy[1])))
 b=np.array(base).astype(float);o=np.array(overlay).astype(float)
 b[:,:,:3]=np.minimum(255,b[:,:,:3]+o[:,:,:3]*o[:,:,3:4]/255*strength)
 base.paste(Image.fromarray(np.rint(b).astype(np.uint8)),(0,0))
def title(base,text,xy,size=16):
 ImageDraw.Draw(base).text(xy,text,font=ImageFont.truetype(FONT,size),fill='#F3E6C8')
a=arr('raft_cell.png');lit=arr('raft_cell_lit.png');face=np.array(Image.open(W/'raft-face-mask.png'))>0;logs=np.array(Image.open(W/'raft-logs-mask.png'))>0
hsv=cv2.cvtColor(a[:,:,:3].astype(np.float32)/255,cv2.COLOR_RGB2HSV);lhsv=cv2.cvtColor(lit[:,:,:3].astype(np.float32)/255,cv2.COLOR_RGB2HSV)
luma=a[:,:,:3]@L;lluma=lit[:,:,:3]@L
nums={'source':'Task 2026-09-20 plus coordinator numeral-treatment amendment, producer deterministic measurements; independent art review NOT_RUN','generation_spend_usd':.45,'generation_count':3,'pricing':'fal get_pricing confirmed USD0.15/image nano-banana-pro/edit at2K','definitions':{'L':'BT709 gamma-encoded RGB luma 0-255','S':'HSV saturation 0-255, explicit interpretation because user units did not specify model','H':'HSV hue degrees','contrast':'WCAG sRGB linear relative luminance','taper':'Median alpha>127 silhouette width over y45:70 versus y225:245 on352x320','side_width':'Visible inner seam positions from minima of y60:235 mean luma in outer20pct; width normalized to whole alpha silhouette at same rows','bodyIoU':'Pairwise silhouette intersection/union within full sidewall region below the registered top rim; not whole lid silhouette','shadow_falloff':'Distance between50pct and5pct of peak alpha on center vertical profile, divided by4','bloom':'Nonzero alpha extent outside raft alpha>=128 silhouette in source pixels'}}
metrics={}
def gate(name,value,target,ok,unit=''):
 metrics[name]={'value':float(value),'unit':unit,'target':target,'status':'PASS' if ok else 'FAIL'}
fl=luma[face].mean();fs=hsv[:,:,1][face].mean()*255
sl=luma[logs].mean();ll=lluma[logs].mean()
gate('idle_face_L',fl,'135..145',135<=fl<=145)
gate('idle_face_S',fs,'110..125',110<=fs<=125)
gate('logs_vs_face_deltaL',abs(sl-fl),'<=20',abs(sl-fl)<=20)
widths=np.sum(a[:,:,3]>127,axis=1);wt=np.median(widths[45:70]);wb=np.median(widths[225:245]);taper=abs(wt-wb)/wb*100
gate('taper',taper,'<=6pct',taper<=6,'%');nums['taper_widths_px']=[float(wt),float(wb)]
gate('canvas_width',a.shape[1],'352',a.shape[1]==352,'px')
gate('aspect',a.shape[1]/a.shape[0],'1.10',abs(a.shape[1]/a.shape[0]-1.1)<.001)
profile=luma[60:235].mean(axis=0);left=int(np.argmin(profile[30:70])+30);right=int(np.argmin(profile[282:322])+282)
leftw=left/352*100;rightw=(352-right)/352*100;facew=(right-left)/352*100
nums['seam_x_px']=[left,right]
gate('left_log_width',leftw,'12..14pct',12<=leftw<=14,'%')
gate('right_log_width',rightw,'12..14pct',12<=rightw<=14,'%')
gate('face_width',facew,'>=72pct',facew>=72,'%')
lfl=lluma[face].mean();lh=lhsv[:,:,0][face].mean()
gate('lit_face_L',lfl,'200..220',200<=lfl<=220)
gate('lit_face_hue',lh,'44..50deg',44<=lh<=50,'degrees')
gate('lit_log_deltaL',abs(ll-sl),'<=15',abs(ll-sl)<=15)
iou=np.logical_and(a[:,:,3]>127,lit[:,:,3]>127).sum()/np.logical_or(a[:,:,3]>127,lit[:,:,3]>127).sum()
gate('raft_alpha_IoU',iou,'>=0.98',iou>=.98)
contrast=(rel(a[:,:,:3][face])+.05)/(rel([42,20,8])+.05)
gate('plank_vs_outline_contrast_min',contrast.min(),'>=3',contrast.min()>=3,':1')
nums['cream_vs_outline_analytical_not_DOM']=(rel([243,230,200])+.05)/(rel([42,20,8])+.05)
nums['DOM_numeral_gate']='NOT_RUN; delegated to codotty by amendment. No numeral or backing baked into sprites.'
g=arr('raft_cell_glow.png');padded=np.pad(a[:,:,3]>127,((32,32),(32,32)));dist=distance_transform_edt(~padded);reach=dist[g[:,:,3]>0].max()
gate('bloom_reach',reach,'20..30sourcepx',20<=reach<=30,'sourcepx')
s=arr('raft_cell_shadow.png');peak=s[:,:,3].max()/255;pr=s[:,s.shape[1]//2,3].astype(float);at=int(pr.argmax());tail=pr[at:];x50=int(np.argmin(abs(tail-tail[0]*.5)));x5=int(np.argmin(abs(tail-tail[0]*.05)));fall=(x5-x50)/4
nums['shadow_profile_half_and_5pct_px']=[at+x50,at+x5]
gate('shadow_L_reduction_peak',peak*100,'45pct +/-0.5',abs(peak-.45)<=.005,'%')
gate('shadow_falloff_88px',fall,'12..16displaypx',12<=fall<=16,'displaypx')
# Shared-body metrics use an eroded support so antialiasing at lid seam is not misreported.
body=np.array(Image.open(W/'chest-body-shared.png'));support=cv2.erode((body[:,:,3]>250).astype(np.uint8),np.ones((3,3),np.uint8))>0
chests=[arr('chest_'+state+'.png') for state in ('closed','mid','open')]
bodyious=[];bodyerrors=[]
region=np.array(Image.open(W/'chest-sidewall-region.png'))>127
bodymasks=[(c[:,:,3]>127)&region for c in chests]
for i in range(3):
 for j in range(i+1,3):
  bodyious.append(float(np.logical_and(bodymasks[i],bodymasks[j]).sum()/np.logical_or(bodymasks[i],bodymasks[j]).sum()))
for c in chests:
 bodyerrors.append(float((np.max(abs(c[:,:,:3].astype(int)-body[:,:,:3].astype(int)),axis=2)[support]>8).mean()*100))
gate('chest_body_IoU_min',min(bodyious),'>=0.95',min(bodyious)>=.95)
nums['chest_body_reassembly_error_gt8_pct_per_state']=bodyerrors
box=bb(body);bw=box[2]-box[0];gate('chest_body_width',bw/352*100,'60..70pct',60<=bw/352*100<=70,'%')
nums['chest_body_area_alpha_gt127']=int((body[:,:,3]>127).sum());nums['chest_body_bbox_xyxy']=box;nums['chest_contact_anchor_xy']=json.loads((W/'chest-anchor.json').read_text())['contact_anchor']
margins=[]
for c in chests:
 b=bb(c);margins.append(min(b[0],b[1],352-b[2],352-b[3])/352*100)
gate('chest_minimum_canvas_margin',min(margins),'>=15pct',min(margins)>=15,'%');nums['chest_margins_pct']=margins
coins=arr('chest_coins.png');n,labels,stats,cent=cv2.connectedComponentsWithStats((coins[:,:,3]>127).astype(np.uint8),8)
count=int(sum(stats[1:,cv2.CC_STAT_AREA]>20));gate('coin_count',count,'8..12',8<=count<=12)
assets={};meta={'coordinate_frame':'Each offset is sprite top-left relative to its own canvas centre. For shared placement use raft_relative_top_left_px and contact anchors.','assets':{}}
files=['raft_cell.png','raft_cell_lit.png','raft_cell_glow.png','raft_cell_shadow.png','chest_closed.png','chest_mid.png','chest_open.png','chest_coins.png','chest_shadow.png']
for name in files:
 c=arr(name);rgb=c[:,:,:3].astype(float);alpha=c[:,:,3]
 edge=(alpha>0)&(distance_transform_edt(alpha>250)<=3)
 excess=np.maximum(rgb[:,:,1]-np.maximum(rgb[:,:,0],rgb[:,:,2]),0)
 mx=float(excess[edge].max()) if edge.any() else 0
 opaque=alpha>250;chsv=cv2.cvtColor(c[:,:,:3].astype(np.float32)/255,cv2.COLOR_RGB2HSV)
 bright=float(rgb[opaque].max(axis=1).mean()) if opaque.any() else None
 sat=float(chsv[:,:,1][opaque].mean()) if opaque.any() else None
 assets[name]={'size':[c.shape[1],c.shape[0]],'bytes':(D/name).stat().st_size,'alpha_bbox':bb(c),'sha256':hashlib.sha256((D/name).read_bytes()).hexdigest(),'edge_green_excess_max_255':mx,'edge_green_excess_mean_255':float(excess[edge].mean()) if edge.any() else 0,'spill_status':'PASS' if mx<2 else 'FAIL','brightest_channel_mean_opaque':bright,'S_mean_opaque':sat,'rest_headroom_status':'PASS' if bright is not None and bright<=148 and sat>=.45 else 'FAIL' if bright is not None else 'N/A'}
 meta['assets'][name]={'size':[c.shape[1],c.shape[0]],'offset':[-c.shape[1]/2,-c.shape[0]/2],'alpha_bbox':bb(c),'raft_relative_top_left_px':[-32,-32] if name=='raft_cell_glow.png' else [-176,-64] if name=='raft_cell_shadow.png' else [176-nums['chest_contact_anchor_xy'][0],-32] if name.startswith('chest_') else [0,0]}
nums['metrics']=metrics;nums['assets']=assets;nums['headroom_warning']='Requested tan raft brightness is preserved; report generic rest-headroom failure rather than silently darkening. Lit is not a rest body. Chest whole-object figures include brass and coins; wood-only measurements needed for rig headroom.'
nums['visual_readability_88px']='PENDING_VIEW';nums['overall']='PARTIAL_PENDING_VIEW_AND_INDEPENDENT_REVIEW'
# True display-scale strip and large checkerboard montage.
strip=Image.new('RGBA',(720,170),'#14343c')
for i,state in enumerate(('idle','picked','closed','mid','open','win')):
 x=12+i*118;cxoff=(176-nums['chest_contact_anchor_xy'][0])/4;place(strip,im('raft_cell_lit.png' if state=='win' else 'raft_cell.png'),(x,60),(88,80))
 if state=='picked':
  b=Image.open(R/'boats/pick_boat.png').convert('RGBA');b=b.crop(b.getbbox());place(strip,b,(x+20,28),(50,65))
 elif state in ('closed','mid','open','win'):
  place(strip,im('chest_shadow.png'),(x+cxoff,52),(88,88));place(strip,im('chest_'+('open' if state=='win' else state)+'.png'),(x+cxoff,52),(88,88))
  if state=='win':place(strip,im('chest_coins.png'),(x+cxoff,20),(88,88))
 title(strip,state,(x,8),14)
strip.save(D/'chest-88px-proof.png')
mont=check((1440,1160))
for i,name in enumerate(files):
 x=(i%5)*288;y=(i//5)*340;image=im(name);image.thumbnail((268,285))
 place(mont,image,(x+(288-image.width)//2,y+36));title(mont,name,(x+7,y+6),14)
place(mont,strip,(10,710));title(mont,'88px cells, native 1x proof',(10,685),18)
ref=Image.open(W/'d14-chest-reference.png').convert('RGBA');ref.thumbnail((260,230));place(mont,ref,(800,705));title(mont,'d14 reference',(800,685),18)
ra=Image.open(W/'raft-raw.png').convert('RGBA');ra.thumbnail((240,240));place(mont,ra,(1080,705));title(mont,'generated raw raft',(1080,685),18)
for i,state in enumerate(('closed','mid','open')):
 c=chests[i].copy();c[:,:,:3][support]=[80,190,220];viz=Image.fromarray(c);viz.thumbnail((170,170));place(mont,viz,(10+i*190,960))
title(mont,'cyan = common registered body; lids intentionally differ',(590,1010),17)
addproof=check((416,384));place(addproof,im('raft_cell.png'),(32,32));addlight(addproof,im('raft_cell_glow.png'),(0,0),strength=.30)
addproof.thumbnail((195,180));place(mont,addproof,(1210,960));title(mont,'bloom ADD30%',(1210,1140),14)
mont.save(D/'qa_montage_chest.png')
# Static composite at frozen live rectangles, background cover-fit like live CSS.
rects=json.loads((R/'live-rects.json').read_text())['viewports']['desktop-1440x900'];bg=Image.open(R/'backdrop/desktop-d14.png').convert('RGBA')
scale=max(1440/bg.width,900/bg.height);bg=bg.resize((round(bg.width*scale),round(bg.height*scale)),Image.Resampling.LANCZOS)
bg=bg.crop(((bg.width-1440)//2,(bg.height-900)//2,(bg.width+1440)//2,(bg.height+900)//2))
picks={10,12,14};hits={26,28}
for win in (False,True):
 canvas=bg.copy()
 for rect in rects['cells']:
  n=rect['number'];x=rect['x'];cxoff=(176-nums['chest_contact_anchor_xy'][0])/4;y=rect['y']+4;ww=round(rect['width']);hh=round(ww*320/352)
  place(canvas,im('raft_cell_shadow.png'),(x-44,y-16),(176,144))
  if win and n in hits:addlight(canvas,im('raft_cell_glow.png'),(x-8,y-8),(104,96))
  place(canvas,im('raft_cell_lit.png' if win and n in hits else 'raft_cell.png'),(x,y),(ww,hh))
  draw=ImageDraw.Draw(canvas);f=ImageFont.truetype(FONT,22)
  draw.text((x+ww/2,y+hh/2-2),str(n),anchor='mm',font=f,fill='#F3E6C8',stroke_width=2,stroke_fill='#2A1408')
  if n in picks:
   b=Image.open(R/'boats/pick_boat.png').convert('RGBA');b=b.crop(b.getbbox());place(canvas,b,(x+19,y-8),(51,64))
  if n in hits:
   place(canvas,im('chest_shadow.png'),(x+cxoff,y-8),(88,88));place(canvas,im('chest_open.png' if win else 'chest_closed.png'),(x+cxoff,y-8),(88,88))
   if win:place(canvas,im('chest_coins.png'),(x+cxoff,y-40),(88,88))
 title(canvas,'WIN: 2 open chests + detached coins' if win else 'HIT: 3 picks remain boats, 2 hits become closed chests',(350,760),22)
 canvas.save(D/('composite-win-chest.png' if win else 'composite-hit-chest.png'))
proof=Image.new('RGB',(2880,900));proof.paste(Image.open(D/'composite-hit-chest.png'),(0,0));proof.paste(Image.open(D/'composite-win-chest.png'),(1440,0));proof.save(D/'composite-proof-chest.png')
nums['composite']={'size':[2880,900],'panels':[1440,900],'picked_cells':sorted(picks),'hit_cells':sorted(hits),'idle_row':'1..8','source':'live-rects.json desktop-1440x900, no server','background':'desktop-d14.png, centered cover-fit','method':'Pillow static proof, separate text and outline; not a DOM capture or game integration'}
meta['reference_canvas']=[352,320];meta['reference_canvas_centre']=[176,160];meta['coordinate_frame']='Offsets are top-left from common352x320 raft canvas centre. raft_relative_top_left_px is the same placement from raft top-left.'
meta['chest_body_bbox_in_chest_canvas']=nums['chest_body_bbox_xyxy'];meta['chest_body_area']=nums['chest_body_area_alpha_gt127'];meta['chest_contact_anchor']=nums['chest_contact_anchor_xy']
for entry in meta['assets'].values():
 entry['offset']=[entry['raft_relative_top_left_px'][0]-176,entry['raft_relative_top_left_px'][1]-160]
(D/'meta.json').write_text(json.dumps(meta,indent=2)+'\n');(W/'numbers.json').write_text(json.dumps(nums,indent=2)+'\n')
print(json.dumps(metrics,indent=2));print('ASSETS',json.dumps(assets,indent=2))
