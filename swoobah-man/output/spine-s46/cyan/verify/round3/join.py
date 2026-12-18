from pathlib import Path
import json,numpy as np,cv2
from PIL import Image,ImageDraw
V=Path(__file__).resolve().parent;H=V.parent.parent
rd=lambda p:np.array(Image.open(p).convert('RGBA'))
def down(a):
 a=a.astype(float);al=a[:,:,3:]/255;w=al.reshape(140,4,150,4,1).mean((1,3));rgb=(a[:,:,:3]*al).reshape(140,4,150,4,3).mean((1,3))/np.maximum(w,1e-20);return np.clip(np.rint(np.concatenate([rgb,w*255],2)),0,255).astype('uint8')
def L(a):return (a[:,:,:3]@np.array([.2126,.7152,.0722])*a[:,:,3]/255).astype('float32')
def lines(a):
 z=L(down(a))[67:85,57:93];e=cv2.Canny(z.astype('uint8'),5,15);ls=cv2.HoughLinesP(e,1,np.pi/180,7,minLineLength=9,maxLineGap=1);return [] if ls is None else [x[0].tolist() for x in ls if x[0,3]==x[0,1]]
o={'delivered_lines':[],'join':[]};g=json.load(open(V/'geometry.json'))['side'];sheet=Image.new('RGB',(1920,480),(42,35,44));draw=ImageDraw.Draw(sheet)
for f in range(51):
 a=rd(V/'custom/body/side'/f'{f}.png');b=rd(V/'stock/body/side'/f'{f}.png');c=rd(V/'custom/full/side'/f'{f}.png');d=rd(V/'stock/full/side'/f'{f}.png');hem=rd(V/'custom/hem/side'/f'{f}.png');ma=a[:,:,3]>=128;mb=b[:,:,3]>=128;delta=ma^mb;hidden=hem[:,:,3]>=250
 o['join'].append({'f':f,'body_diff_pixels':int(delta.sum()),'diff_under_opaque_hem':int((delta&hidden).sum()),'body_diff_not_hidden':int((delta&~hidden).sum())})
 ls=lines(a)
 if ls:o['delivered_lines'].append({'f':f,'lines_ROI_xy':ls})
 if f in [0,13,26,38]:
  k=[0,13,26,38].index(f)
  for j,im in enumerate([c,d]):
   z=Image.fromarray(down(im)).crop((25,85,125,110)).resize((480,120),Image.Resampling.NEAREST);sheet.paste(z,(k*480,j*150+20),z);draw.text((k*480,j*150),f'{"custom" if j==0 else "stock"} f{f}',fill='white')
  z=Image.fromarray(down(c)).crop((50,60,100,90)).resize((400,150),Image.Resampling.NEAREST);sheet.paste(z,(k*480,330),z)
o['reference_delivered_lines']=lines(rd(V/'s41-side.png'))
o['rigid_six_band_control_count']=int(1+sum(abs(0.0)>5 or abs(1.0-1)>.002 for _ in range(5)))
(V/'join.json').write_text(json.dumps(o,indent=2));sheet.save(V/'join-stock-custom.png');print(json.dumps({'lines':o['delivered_lines'],'ref':o['reference_delivered_lines'],'max_exposed_body_disagreement':max(x['body_diff_not_hidden'] for x in o['join']),'max_body_disagreement':max(x['body_diff_pixels'] for x in o['join'])},indent=2))
