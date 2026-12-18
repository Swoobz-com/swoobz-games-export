"""Bounded relight evidence. No grading, no production promotion on failed gates.
Run with Python + Pillow/numpy/scipy/opencv. Raw generations are immutable inputs.
"""
from pathlib import Path
from datetime import datetime, timezone
import json, hashlib
import numpy as np
import cv2
from scipy.ndimage import distance_transform_edt
from PIL import Image, ImageDraw, ImageFont
D=Path(__file__).resolve().parent
W=D/'chest-work'; R=D.parent
L=np.array([.2126,.7152,.0722])
idle=np.array(Image.open(D/'raft_cell.png').convert('RGBA'))
face=np.array(Image.open(W/'raft-face-mask.png'))>0
logs=np.array(Image.open(W/'raft-logs-mask.png'))>0
y,x=np.mgrid[:320,:352]
core=face&(x>95)&(x<257)&(y>90)&(y<210)
edge=face&((x<80)|(x>272))
hp_mask=cv2.erode(face.astype('uint8'),np.ones((5,5),np.uint8))>0
for name,m in [('lit-core-mask',core),('lit-edge-mask',edge),('lit-highpass-mask',hp_mask)]:
 Image.fromarray((m*255).astype('uint8')).save(W/(name+'.png'))
def sha(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def energy(z): return float(np.mean(np.square((z-cv2.GaussianBlur(z,(0,0),2))[hp_mask])))
def metric(a):
 rgb=a[:,:,:3].astype(float); lum=rgb@L
 hsv=cv2.cvtColor(rgb.astype('float32')/255,cv2.COLOR_RGB2HSV)
 support=a[:,:,3]>127; base=idle[:,:,3]>127
 band=(a[:,:,3]>0)&(distance_transform_edt(a[:,:,3]>250)<=3)
 excess=np.maximum(rgb[:,:,1]-np.maximum(rgb[:,:,0],rgb[:,:,2]),0)
 rows={}
 def add(k,v,t,ok):rows[k]={'value':float(v),'target':t,'status':'PASS' if ok else 'FAIL','source':'User relight dispatch 2026-09-21'}
 v=lum[core].mean();add('hot_centre_L',v,'200..220',200<=v<=220)
 v=lum[face].mean();add('mean_face_L',v,'185..215',185<=v<=215)
 v=hsv[:,:,0][face].mean();add('face_hue_degrees',v,'44..50',44<=v<=50)
 v=lum[core].mean()-lum[edge].mean();add('centre_to_edge_deltaL',v,'>=25',v>=25)
 v=energy(lum)/energy(idle[:,:,:3]@L);add('highpass_energy_ratio',v,'>=0.6',v>=.6)
 v=abs(lum[logs].mean()-(idle[:,:,:3]@L)[logs].mean());add('log_deltaL_abs',v,'<=20',v<=20)
 v=excess[band].max();add('alpha_edge_green_excess_max_255',v,'<2',v<2)
 v=np.logical_and(support,base).sum()/np.logical_or(support,base).sum();add('alpha_IoU',v,'>=0.98',v>=.98)
 return {'gates':rows,'face_area':int(face.sum()),'core_area':int(core.sum()),'edge_area':int(edge.sum()),'log_L':float(lum[logs].mean()),'edge_L':float(lum[edge].mean()),'highpass_energy':energy(lum),'idle_highpass_energy':energy(idle[:,:,:3]@L),'alpha_identical':bool(np.array_equal(a[:,:,3],idle[:,:,3])),'overall':'PASS_NUMERICAL_ONLY' if all(v['status']=='PASS' for v in rows.values()) else 'FAIL'}
results=[]
for n in (1,2):
 raw=np.array(Image.open(W/f'lit-relight-{n:02}-raw.png').convert('RGB'))
 r=raw.astype(float)
 # Key before resampling. Nearest foreground RGB bleed removes the green matte;
 # registration uses the exact idle alpha, as explicitly allowed by the task.
 green=(r[:,:,1]>r[:,:,0]*1.25)&(r[:,:,1]>r[:,:,2]*1.25)&(r[:,:,1]>70)
 inds=distance_transform_edt(green,return_distances=False,return_indices=True)
 clean=raw.copy();clean[green]=raw[inds[0][green],inds[1][green]]
 rgb=np.array(Image.fromarray(clean).resize((352,320),Image.Resampling.LANCZOS))
 # Edge-band-only despill, never change wood's interior colour or luma.
 band=distance_transform_edt(idle[:,:,3]>250)<=3
 rgb[:,:,1][band]=np.minimum(rgb[:,:,1][band],np.maximum(rgb[:,:,0][band],rgb[:,:,2][band]))
 a=np.dstack([rgb,idle[:,:,3]])
 path=W/f'lit-relight-{n:02}-candidate.png';Image.fromarray(a).save(path)
 m=metric(a);m.update({'candidate':str(path),'sha256':sha(path),'generation':n,'spend_usd':.15,'processing':'key green / foreground RGB bleed / full-canvas resize / edge despill / idle alpha; NO colour grading','production_promoted':False})
 results.append(m)
 print('GENERATION',n,m['overall'])
 for k,v in m['gates'].items():print(k,round(v['value'],6),v['status'])
assert results[0]['overall']=='FAIL' and results[1]['overall']=='FAIL', 'If the inputs change, re-review rather than silently promote.'
assert sha(D/'raft_cell_lit.png')==sha(D/'raft_cell_lit.rejected-flatcard.png'), 'Production changed concurrently; do not overwrite.'
record={'timestamp_utc':datetime.now(timezone.utc).isoformat(),'status':'FAIL_STOPPED_AT_TWO_GENERATIONS','spend_usd':.30,'generation_count':2,'hard_cap_usd':.30,'production_asset_replaced':False,'production_sha256':sha(D/'raft_cell_lit.png'),'definitions':{'L':'BT709 gamma-encoded RGB luma, 0..255, matching existing chest-work instrument','face':'Existing raft-face-mask.png, includes central seam; not selected by output brightness','hot_centre':'Fixed face intersection x96..256 y91..209, chosen before second generation','edge':'Fixed face intersection x<80 or x>272','highpass':'Mean squared (L - Gaussian sigma2(L)) in face eroded2px, same mask and instrument idle/lit','hue':'Mean HSV hue degrees over existing face mask','logs':'Existing raft-logs-mask.png','spill':'Max positive G-max(R,B) on alpha>0 within3px of alpha<=250','IoU':'Binary alpha>127 intersection/union; exact original alpha separately checked'},'generations':results,'review':'Producer evidence only. No independent art approval. Final candidate has smooth light pools, but centre too bright and hue too orange; central seam has narrowed versus idle.'}
(W/'lit-relight-numbers.json').write_text(json.dumps(record,indent=2)+'\n')
# Proof at frozen live rectangles and CURRENT CSS chest placement, not older meta placement.
rects=json.loads((R/'live-rects.json').read_text())['viewports']['desktop-1440x900']['cells']
bg=Image.open(R/'backdrop/desktop-d14.png').convert('RGBA');scale=max(1440/bg.width,900/bg.height)
bg=bg.resize((round(bg.width*scale),round(bg.height*scale)),Image.Resampling.LANCZOS)
bg=bg.crop(((bg.width-1440)//2,(bg.height-900)//2,(bg.width+1440)//2,(bg.height+900)//2))
font='C:/Windows/Fonts/arialbd.ttf'
def place(base,im,xy,size):base.alpha_composite(im.resize(tuple(map(round,size)),Image.Resampling.LANCZOS),tuple(map(round,xy)))
lit=Image.open(W/'lit-relight-02-candidate.png').convert('RGBA');base=Image.fromarray(idle)
chest=Image.open(D/'chest_closed.png').convert('RGBA');shadow=Image.open(D/'chest_shadow.png').convert('RGBA');rs=Image.open(D/'raft_cell_shadow.png').convert('RGBA')
for rect in rects:
 n=rect['number'];xx=rect['x'];yy=rect['y'];ww=rect['width'];hh=ww*320/352
 place(bg,rs,(xx-.5*ww,yy-.2*hh),(2*ww,1.8*hh))
 place(bg,lit if n in (1,13,28) else base,(xx,yy),(ww,hh))
 if n in (1,13,28):
  s=.62*ww; cx=xx+.755*ww-.539626*s;cy=yy+.50*hh-.826705*s
  place(bg,shadow,(cx,cy),(s,s));place(bg,chest,(cx,cy),(s,s))
 draw=ImageDraw.Draw(bg);f=ImageFont.truetype(font,18 if n in (1,13,28) else 22)
 draw.text((xx+ww*(.29 if n in (1,13,28) else .5),yy+hh*(.66 if n in (1,13,28) else .49)),str(n),anchor='mm',font=f,fill='#F3E6C8',stroke_width=2,stroke_fill='#2A1408')
draw=ImageDraw.Draw(bg);draw.rectangle((315,738,1200,793),fill='#172830');draw.text((332,748),'REJECTED CANDIDATE 2 | 1 / 13 / 28 lit + closed chest',font=ImageFont.truetype(font,21),fill='#ffe0ac');draw.text((332,775),'Static live-rect proof. Not installed. Hot centre and hue FAIL.',font=ImageFont.truetype(font,14),fill='white')
bg.save(D/'composite-proof-lit.png')
# Viewed comparison sheet of all three states, including the rejected original.
w,h=1472,410;yy,xx=np.mgrid[:h,:w];v=np.where(((xx//12+yy//12)%2)==0,47,65).astype('uint8');mont=Image.fromarray(np.dstack([v,v,v,np.full_like(v,255)]))
for i,(name,title) in enumerate([('raft_cell.png','IDLE'),('raft_cell_lit.rejected-flatcard.png','REJECTED FLAT CARD'),('chest-work/lit-relight-01-candidate.png','GEN 1: FAIL'),('chest-work/lit-relight-02-candidate.png','GEN 2: FAIL, NOT INSTALLED')]):
 im=Image.open(D/name).convert('RGBA');mont.alpha_composite(im,(i*368+8,50));ImageDraw.Draw(mont).text((i*368+8,12),title,font=ImageFont.truetype(font,17),fill='white')
mont.save(D/'qa_montage_lit.png')
# Merge evidence, never pretend old production hashes describe the candidate.
p=W/'numbers.json';existing=json.loads(p.read_text());existing['lit_relight_20260921']=record;existing['overall']='FAIL_LIT_RELIGHT: two generations failed; old rejected production asset retained; see lit_relight_20260921.';p.write_text(json.dumps(existing,indent=2)+'\n')
p=R/'manifest.json';manifest=json.loads(p.read_text(encoding='utf-8'));manifest['lit_relight_20260921']={**record,'numbers':'deck/chest-work/lit-relight-numbers.json','proof':'deck/composite-proof-lit.png','montage':'deck/qa_montage_lit.png','generation_log':'deck/chest-work/lit-relight-PACK-LOG.json'};p.write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
rows=''.join(f'<tr><td>{k}</td><td>{v["value"]:.3f}</td><td>{v["target"]}</td><td>{v["status"]}</td></tr>' for k,v in results[1]['gates'].items())
block='''\n<!-- LIT-RELIGHT-20260921 START -->
<section id="lit-relight-20260921"><h2>Vlotlicht: twee pogingen, nog afgekeurd</h2>
<p><b>FAIL. $0,30 van $0,30 besteed. Het live bestand is NIET vervangen.</b> De tweede generatie heeft lichtverloop en zichtbare houtnerf, maar het midden is te fel en de tint valt buiten de opgegeven grens. Geen derde generatie en geen kleurcorrectie uitgevoerd.</p>
<div class="hero"><a href="../deck/composite-proof-lit.png"><img src="../deck/composite-proof-lit.png" alt="Afgekeurde tweede kandidaat op cellen 1 13 28 met gesloten kisten"></a></div>
<p>Statische compositie op de live-rects met de huidige CSS-kistankers; geen DOM-capture. Drie lichtvlotten tussen idle vlotten. De centrale planknaad is smaller dan in idle: geen onafhankelijke artgoedkeuring.</p>
<div class="hero"><img src="../deck/qa_montage_lit.png" alt="Idle, afgekeurde vlakke kaart en beide nieuwe afgekeurde lichtpogingen"></div>
<table><thead><tr><th>Meting kandidaat 2</th><th>Waarde</th><th>Doel</th><th>Status</th></tr></thead><tbody>'''+rows+'''</tbody></table>
<p><a href="../deck/chest-work/lit-relight-numbers.json">Meetdefinities en beide pogingen</a> | <a href="../deck/chest-work/lit-relight-PACK-LOG.json">Generatielog</a> | <a href="../deck/cut_lit_relight.py">Herhaalbare verwerking</a></p>
<p>Historische blokken hieronder zijn geen goedkeuring van deze lichtversie.</p></section>
<!-- LIT-RELIGHT-20260921 END -->\n'''
p=R/'preview/index.html';html=p.read_text(encoding='utf-8');start='<!-- LIT-RELIGHT-20260921 START -->';end='<!-- LIT-RELIGHT-20260921 END -->'
if start in html:
 a,b=html.split(start,1);_,c=b.split(end,1);html=a+c
html=html.replace('</header>','</header>'+block,1);p.write_text(html,encoding='utf-8')
