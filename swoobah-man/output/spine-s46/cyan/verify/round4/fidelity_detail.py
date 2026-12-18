from pathlib import Path
import json,numpy as np,cv2
from PIL import Image,ImageDraw
V=Path(__file__).resolve().parent
rd=lambda p:np.array(Image.open(p).convert('RGBA'))
def down(a):
 a=a.astype(float);al=a[:,:,3:]/255;w=al.reshape(140,4,150,4,1).mean((1,3));rgb=(a[:,:,:3]*al).reshape(140,4,150,4,3).mean((1,3))/np.maximum(w,1e-20);return np.clip(np.rint(np.concatenate([rgb,w*255],2)),0,255).astype('uint8')
def light(a):return (a[:,:,:3]@np.array([.2126,.7152,.0722])*a[:,:,3]/255).astype('float32')
o={'delivery':[],'join_lap_ratios':[]};old=rd(V/'s41-side.png');ref=np.abs(cv2.Laplacian(light(old)[360:400,210:390],cv2.CV_32F)).mean()
for f in range(51):
 a=rd(V/'custom/full/side'/f'{f}.png');b=rd(V/'stock/full/side'/f'{f}.png');aa=down(a);bb=down(b);ma=aa[:,:,3]>=128;mb=bb[:,:,3]>=128;diff=ma^mb;union=ma|mb
 edge=union & ~cv2.erode(union.astype('uint8'),np.ones((3,3),'uint8')).astype(bool)
 o['delivery'].append({'f':f,'disagreement':int(diff.sum()),'union':int(union.sum()),'on_one_pixel_outer_edge':int((diff&edge).sum()),'interior_disagreement':int((diff&~edge).sum())})
 o['join_lap_ratios'].append(float(np.abs(cv2.Laplacian(light(a)[360:400,210:390],cv2.CV_32F)).mean()/ref))
 if f==45:
  im=Image.new('RGB',(1800,560),(42,35,44));d=ImageDraw.Draw(im)
  for k,ar in enumerate([aa,bb]):
   z=Image.fromarray(ar).resize((600,560),Image.Resampling.NEAREST);im.paste(z,(k*600,0),z)
  z=np.zeros((*ma.shape,3),'uint8');z[union]=[90,90,90];z[diff]=[255,40,40];im.paste(Image.fromarray(z).resize((600,560),Image.Resampling.NEAREST),(1200,0));d.text((3,3),'custom f45',fill='white');d.text((603,3),'stock f45',fill='white');d.text((1203,3),'alpha128 disagreement',fill='white');im.save(V/'delivery-fidelity-f45.png')
(V/'fidelity-detail.json').write_text(json.dumps(o,indent=2));print('worst',max(o['delivery'],key=lambda x:x['disagreement']));print('max interior disagreement',max(x['interior_disagreement'] for x in o['delivery']));print('join lap range',min(o['join_lap_ratios']),max(o['join_lap_ratios']))
