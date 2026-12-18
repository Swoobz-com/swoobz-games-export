"""Reproduce rejected d14 proof diagnostics only. Never writes production plates."""
from pathlib import Path
import json,hashlib
import numpy as np
from PIL import Image,ImageDraw,ImageFont
R=Path(__file__).resolve().parent
O=R/'backdrop/revision-20260919/d14'
def dump(name,value):(O/name).write_text(json.dumps(value,indent=2),encoding='utf-8')
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
run=json.loads((O/'run.json').read_text())
g=json.loads((R/'live-rects.json').read_text())['viewports']['desktop-1440x900']
live=json.loads((O/'live-geometry.json').read_text())['desktop']
assert live['board']==[331,235,1109,715]
for actual,expected in zip(live['cells'],g['cells']):
 assert max(abs(x-y) for x,y in zip(actual,[expected['x'],expected['y'],expected['right'],expected['bottom']]))<0.02
im=Image.open(O/'desktop-proof.png').convert('RGB');a=np.array(im).astype(np.float32);gray=np.array(im.convert('L')).astype(np.float32)
board=[331,235,1109,715];margin=[307,211,1133,739];plaque=[324,774,1116,846]
water=(a[:,:,1]>1.10*a[:,:,0])&(a[:,:,2]>1.05*a[:,:,0])&(a[:,:,1]>35)&(a[:,:,2]>40)
warm=(a[:,:,0]>1.055*a[:,:,1])&(a[:,:,1]>1.12*a[:,:,2])
luma=a@np.array([.2126,.7152,.0722])
def material(b):
 x,y,z,t=b;w=water[y:t,x:z];m=warm[y:t,x:z];l=luma[y:t,x:z]
 return {'bbox_xyxy':b,'pixels':int(w.size),'water_colour_pixels':int(w.sum()),'water_colour_pct':float(w.mean()*100),'nonwater_colour_pixels':int((~w).sum()),'warm_colour_pixels':int(m.sum()),'warm_colour_pct':float(m.mean()*100),'luma_mean':float(l.mean()),'luma_max':float(l.max()),'luma_std':float(l.std())}
def density(image,b):
 ar=np.array(image.convert('L')).astype(np.float32);x,y,z,t=b
 ts=[{'bbox':[xx,yy,xx+32,yy+32],'std':float(ar[yy:yy+32,xx:xx+32].std())} for yy in range(y,t-31,32) for xx in range(x,z-31,32)]
 v=np.array([q['std'] for q in ts]);return {'bbox_xyxy':b,'tiles':len(ts),'median_tile_std':float(np.median(v)),'mean_tile_std':float(v.mean()),'dead_tiles_std_lt3':int((v<3).sum()),'dead_pct':float((v<3).mean()*100),'detail':ts}
windows={'whole':[0,0,1440,900],'top_left':[0,0,720,450],'top_right':[720,0,1440,450],'bottom_left':[0,450,720,900],'bottom_right':[720,450,1440,900]}
mounts={
 'top_left':{'tower_bbox':[128,120,288,335],'seating_bbox':[154,149,253,198],'empty':True},
 'top_right':{'tower_bbox':[1161,118,1326,362],'seating_bbox':[1200,148,1305,199],'empty':True},
 'bottom_left':{'tower_bbox':[0,600,301,900],'seating_bbox':[12,626,253,783],'empty':False,'carriage_bbox':[61,636,190,752]},
 'bottom_right':{'tower_bbox':[1145,596,1440,900],'seating_bbox':[1190,619,1439,792],'empty':False,'carriage_bbox':[1227,635,1386,763]}}
corner_names=['topLeft','topRight','bottomLeft','bottomRight']
for (name,m),cn in zip(mounts.items(),corner_names):
 c=g['cornerFreeBlocks'][cn];x,y,z,t=m['seating_bbox'];m['seating_inside_corner']=x>=c['x'] and y>=c['y'] and z<=c['right'] and t<=c['bottom'];m['sidewalls_visible']=True
features={'cream_galleon':[388,95,608,326],'black_galleon':[842,95,1035,328],'rear_beach':[512,151,927,274],'numbered_rafts':[330,354,1109,712],'campfire_flame':[740,178,773,216]}
nums={'verdict':'FAIL','source':'User desktop d14 task 2026-09-19 + D14-GAP-PLAN.md desktop prompt verbatim','frame':'1440x900 desktop-proof.png; XYXY boxes; producer hand-marked conservative object envelopes, not segmentation','transform':run['transform'],'guide':{'board':material(board),'board_plus_margin':material(margin),'plaque':material(plaque),'respected':False,'reason':'Numbered raft grid remains; beach and hulls intrude board; foreground seating surfaces contain carriages.'},'colour_classifier':'Water G>1.10R and B>1.05R and G>35 and B>40; warm R>1.055G and G>1.12B. Proxies, not semantic segmentation. Visually inspected.','mounts':mounts,'features_bbox_xyxy':features,'camera':{'tower_sidewalls_visible':True,'both_hull_sides_visible':True,'d14_elevated_three_quarter_preserved_producer_observation':True,'crop':'camera-crop.png','independent_taste_review':'not run; not required to establish explicit content failure'},'forbidden_content':{'numbered_raft_tiles_present':True,'painted_numbers_present':True,'cannon_barrels_present':False,'cannon_carriages_present':True,'dolphin_present':False,'tentacle_present':False,'wordmark_present':False,'button_or_panel_present':False,'campfire_flame_present':True},'legacy_raft_band':{'window':board,'mean80_115':80<=material(board)['luma_mean']<=115,'max_le160':material(board)['luma_max']<=160,'std_le28':material(board)['luma_std']<=28,'status':'FAIL','interpretation':'No continuous timber slab, but numbered separate rafts remain. Cannot truthfully label this proof no raft. Legacy luminance failure is not proof of removal.'},'density_method':'PIL L on diagnostic 1440x900 PNG, complete nonoverlapping 32x32 tiles, per-window origin, remainder strips excluded; dead std<3; same formula as cut_desktop_density.py. Reflected48px top/bottom included in full-view results; native-content-only supplied separately. No density pass threshold invented for d14 task.','density':{k:density(im,b) for k,b in windows.items()},'density_native_content_only':density(im,[0,48,1440,852]),'generation':{'cost_usd':.15,'cumulative_r3_usd':2.85,'final4k_generated':False,'correction_generated':False},'jev':json.loads((O/'jev-answer.json').read_text()),'production_desktop_replaced':False}
nums['cells']=[{'number':c['number'],**material([round(c['x']),round(c['y']),round(c['right']),round(c['bottom'])])} for c in g['cells']]
overlay=Image.open(O/'desktop-live-overlay.png').convert('RGBA')
composite=Image.alpha_composite(im.convert('RGBA'),overlay).convert('RGB');composite.save(O/'desktop-live-composite.png')
nums['live_geometry_matches_frozen']=True
nums['transparent_board_gap_alpha']=int(np.array(overlay.getchannel('A'))[380,424])
annotated=im.copy();d=ImageDraw.Draw(annotated);font=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',17)
for b,color,label in [(margin,'red','EMPTY WATER REQUIRED'),(plaque,'magenta','CONTROLS')]:d.rectangle(b,outline=color,width=3);d.text((b[0]+4,b[1]+4),label,font=font,fill=color,stroke_width=1,stroke_fill='black')
for name,m in mounts.items():d.rectangle(m['seating_bbox'],outline='lime' if m['empty'] else 'red',width=3)
for name,b in features.items():d.rectangle(b,outline='yellow',width=2)
annotated.save(O/'guide-respect.png')
im.crop((90,95,630,350)).save(O/'camera-crop.png');im.crop(board).save(O/'board-crop.png')
di=im.copy();dd=ImageDraw.Draw(di)
for q in nums['density']['whole']['detail']:dd.rectangle(q['bbox'],outline='red' if q['std']<3 else '#60CF60',width=1)
di.save(O/'density-32px.png')
keep=json.loads((O/'keep-hashes.json').read_text());assert all(sha(R/p)==h for p,h in keep.items());nums['protected_files_unchanged']=len(keep)
dump('numbers.json',nums)
canvas=Image.new('RGB',(1920,1440),'#182027');draw=ImageDraw.Draw(canvas);title=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',24)
anchor=Image.open(R.parent/'directions/d14.jpg').convert('RGB')
items=[('D14 ANCHOR',anchor),('REJECTED PROOF - no 4K',im),('LIVE CHROME - html.gfx',composite),('GUIDE RESPECT - red = reserved water',annotated),('32px DENSITY - red std < 3',di),('CAMERA - visible tower walls + hull side',Image.open(O/'camera-crop.png'))]
for i,(label,img) in enumerate(items):
 x=(i%2)*960;y=(i//2)*480;draw.text((x+16,y+10),label,font=title,fill='white');img=img.copy();img.thumbnail((928,424));canvas.paste(img,(x+16,y+45))
canvas.save(O/'qa_montage.png')
print(json.dumps({'board':nums['guide']['board'],'margin':nums['guide']['board_plus_margin'],'density':{k:{a:b for a,b in v.items() if a!='detail'} for k,v in nums['density'].items()},'legacy_raft_band':nums['legacy_raft_band'],'protected_files':len(keep),'board_gap_alpha':nums['transparent_board_gap_alpha']},indent=2))
