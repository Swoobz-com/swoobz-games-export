"""Read-only left-rim gain ladder. Copies only; never rewrites cyan.json."""
from pathlib import Path
import json,math,copy
import numpy as np
from PIL import Image
H=Path(__file__).resolve().parent;P=H/'r3/left-probes';P.mkdir(exist_ok=True)
doc=json.loads((H/'cyan.json').read_text());config=json.loads((H/'r3/config.json').read_text())
for gain in [.12,.18,.22,.24,.26,.28,.32,.36,.40,.48,.60,.8]:
 d=copy.deepcopy(doc)
 for s in d['slots']:
  if s['name']!='body':s['attachment']=None;d['animations']['idle'].get('slots',{}).pop(s['name'],None)
 for skin in d['skins']:
  if 'body' not in skin['attachments']:continue
  b=skin['attachments']['body']['body'];pos=np.array(b['vertices']).reshape(-1,2);uv=np.array(b['uvs']).reshape(-1,2);q=1-uv[:,1];img=np.array(Image.open(H/'images/body.png'));alph=img[:,:,3];left=[]
  for row in alph:
   xs=np.flatnonzero(row>=128);left.append(xs.min()/img.shape[1] if len(xs) else 0)
  yi=np.clip((uv[:,1]*img.shape[0]).astype(int),0,img.shape[0]-1);dl=np.maximum(0,(uv[:,0]-np.array(left)[yi])*b['width']);fade=np.clip((36-dl)/18,0,1);fade=fade*fade*(3-2*fade);rw=np.sin(np.pi*np.clip((q-.25)/.55,0,1));oldfield=np.minimum(dl,9)*fade*rw
  on=np.clip(dl/2,0,1);on=on*on*(3-2*on);off=np.clip((12-dl)/5,0,1);off=off*off*(3-2*off);field=(dl-4.5)*on*off*rw
  keys=d['animations']['idle']['attachments'][skin['name']]['body']['body']['deform']
  for i,k in enumerate(keys):
   t=(i/120)%1.7;yaw=math.sin(2*np.pi*t/1.7)
   if yaw>=0:continue
   v=np.array(k['vertices']).reshape(-1,2);v[:,0]+=-yaw*(gain*field-config['left_near_gain']*oldfield);k['vertices']=v.ravel().tolist()
 (P/f'{gain:.2f}.json').write_text(json.dumps(d),encoding='utf-8')
print('Gain copies ready')
