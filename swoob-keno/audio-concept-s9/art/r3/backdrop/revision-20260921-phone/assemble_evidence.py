from pathlib import Path
import json,hashlib,importlib.util
import numpy as np
from PIL import Image,ImageDraw,ImageFont
O=Path(__file__).resolve().parent;ROOT=O.parents[3]
spec=importlib.util.spec_from_file_location('measure',O/'measure_phone.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
result=json.loads((O/'phone-d14-numbers.json').read_text());live=json.loads((O/'live-geometry.json').read_text());frozen=m.RECTS
im=Image.open(O.parent/'phone-d14.png').convert('RGB')
for name,g in live['viewports'].items():
 v=m.cover(im,g['viewport']['width'],g['viewport']['height']);a,L,proxy,water=m.arrays(v)
 def rect(r):return [round(r[t]) for t in ('x','y','right','bottom')]
 x,y,x2,y2=rect(g['topPill']);pL=L[y:y2,x:x2];pw=water[y:y2,x:x2]
 p=result['phones'][name];p['actual_top_pill']=g['topPill'];p['actual_top_pill_underlay_luma_std']=float(pL.std());p['actual_top_pill_underlay_scenery_proxy_pct']=float((~pw).mean()*100)
 x,y,x2,y2=rect(g['board']);bw=water[y:y2,x:x2];p['live_board_secondary']={'rect':g['board'],'wood_ui_proxy_pixels':int(proxy[y:y2,x:x2].sum()),'mean_L':float(L[y:y2,x:x2].mean()),'water_fraction':float(bw.mean()),'source':'live Chromium DOM, frozen source differs'}
 # Native-file counts using inverse of the cover-fit transform, not resampled screenshot RGB.
 w,h=g['viewport']['width'],g['viewport']['height'];sc=max(w/im.width,h/im.height);offx=(im.width*sc-w)/2;offy=(im.height*sc-h)/2
 b=frozen[name]['board'];box=tuple(round((b[t]+(offx if t in ('x','right') else offy))/sc) for t in ('x','y','right','bottom'))
 _,nl,np_,nw=m.arrays(im.crop(box));p['native_file_board']={'bbox':box,'proxy_pixels':int(np_.sum()),'mean_L':float(nl.mean()),'area':int(np_.size)}
 # White board, grey 24px expansion, same canvas as actual viewport.
 mask=Image.new('L',(w,h),0);d=ImageDraw.Draw(mask);x,y,x2,y2=rect(b);d.rectangle((x-24,y-24,x2+24,y2+24),fill=96);d.rectangle((x,y,x2,y2),fill=255);mask.save(O/(name+'-board-mask.png'))
 overlay=v.copy();d=ImageDraw.Draw(overlay);d.rectangle((x,y,x2,y2),outline='#ff3050',width=2);x,y,x2,y2=rect(g['topPill']);d.rectangle((x,y,x2,y2),outline='#f8e8ae',width=1);overlay.save(O/(name+'-plate-overlay.png'))
result.update(status='PARTIAL / FAIL: rejected native-resolution candidate; NOT approved, NOT wired',generations=2,spent_usd=.30,budget_usd=.60,final_4k_generated=False,reason_not_4k='Neither 2K proof passed. Two-attempt limit reached.',grade={'global_RGB_power_gamma':1.65,'masks_used':False,'purpose':'Bring luminance into150..190 without rectangular local repairs'},geometry_source='Primary gates use art/r3/live-rects.json; actual live DOM checked separately and supplied as live-geometry.json.',independent_art_approval='MISSING',visual_observations=['Proof1 preserves chunky d14 harbour materials and camera better; its two ships intrude into first raft row.','Proof2 changes fort identity, smooths upper water, and places a dock inside the board.','Both phone live composites viewed: water removes coal backdrop; ship silhouettes crowd row1 behind pill.','Existing grey ladder hint and caption lose contrast over bright water; no UI changes authorized.','Frozen phone board heights differ from actual live DOM; both proof sets supplied.'],server=json.loads((O/'server-cleanup.json').read_text()),jev=json.loads((O/'jev-outcome-answer.json').read_text()))
result['rejected_attempts']=[json.loads((O/f).read_text()) for f in ['proof1-cropped-numbers.json','proof2-graded-numbers.json']]
keep=json.loads((O/'keep-hashes-before.json').read_text());result['source_files_unchanged']={f:hashlib.sha256(Path(f).read_bytes()).hexdigest()==h for f,h in keep.items()}
(O/'numbers.json').write_text(json.dumps(result,indent=2))
# Contact sheet combines both attempts and current and frozen DOM proofs.
font=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',18)
files=[('Attempt1 graded - FAIL','proof1-graded.png'),('Attempt2 - FAIL','proof2-graded.png'),('Pixel7 LIVE - FAIL','pixel7-412x915-live-composite.png'),('iPhone LIVE - FAIL','iphone14pro-390x844-live-composite.png'),('Pixel7 FROZEN - FAIL','pixel7-412x915-frozen-rects-composite.png'),('iPhone FROZEN - FAIL','iphone14pro-390x844-frozen-rects-composite.png')]
mont=Image.new('RGB',(6*285,710),'#161c23');d=ImageDraw.Draw(mont)
for i,(label,file) in enumerate(files):
 pic=Image.open(O/file).convert('RGB');pic.thumbnail((270,640),Image.Resampling.LANCZOS);x=i*285+7;mont.paste(pic,(x,45));d.text((x,12),label,font=font,fill='#ffd2c6')
mont.save(O/'qa_montage.png')
print('source hashes unchanged',result['source_files_unchanged']);print('native counts',[(k,v['native_file_board']) for k,v in result['phones'].items()])
