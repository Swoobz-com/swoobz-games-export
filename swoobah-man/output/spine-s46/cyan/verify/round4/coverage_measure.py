"""Independent R4 delta audit. No maker instrument imports."""
from pathlib import Path
import json,hashlib,csv
import numpy as np,cv2
from PIL import Image,ImageDraw
V=Path(__file__).resolve().parent; H=V.parent.parent
read=lambda p:np.array(Image.open(p).convert('RGBA'))
def down(a):
 a=a.astype(float);alpha=a[:,:,3:]/255
 w=alpha.reshape(140,4,150,4,1).mean((1,3));rgb=(a[:,:,:3]*alpha).reshape(140,4,150,4,3).mean((1,3))/np.maximum(w,1e-20)
 return np.clip(np.rint(np.concatenate([rgb,w*255],2)),0,255).astype('uint8')
def lum(a):return (a[:,:,:3]@np.array([.2126,.7152,.0722])*a[:,:,3]/255).astype('float32')
def lap(a,sl):return float(abs(cv2.Laplacian(lum(a)[sl],cv2.CV_32F)).mean())
def delta(a,b,mask):
 d=abs(a.astype('int16')-b.astype('int16'))[mask]
 return {'max_RGBA':int(d.max()),'max_RGB':int(d[:,:3].max()),'max_alpha':int(d[:,3].max()),'pixels':int(mask.sum()),'changed_pixels':int(np.any(d,axis=1).sum())}
ref=Path('C:/Users/Erstr/projects/yokai-reels-spine/spine-mcp/spine-mcp.mjs').read_text(encoding='utf8')
ref=ref.replace('from "@napi-rs/canvas"','from "file:///C:/Users/Erstr/projects/yokai-reels-spine/spine-mcp/node_modules/@napi-rs/canvas/index.js"').replace('var transport = new StdioServerTransport();\nawait server.connect(transport);\nconsole.error("[spine-mcp] ready");','export { loadSkeleton, pose, drawSkeleton, createCanvas, renderFrame };')
out={'stock_export_only_matches_installed':ref==(H/'renderer-library.mjs').read_text(encoding='utf8'),'definitions':{'r3_mask':'common full alpha>=128, eroded square9x9 hi or5x5 delivery; independent of maker mask; compare all RGBA','stock_mask':'common isolated body alpha>=250 eroded9x9; each posed triangle edge excluded7px stroke; all RGBA; NOT a whole-body identity claim','join':'full premultiplied Rec709 four-neighbor Laplacian ROI x210:390 y360:400 hi and x52:98 y90:100 delivery; ratio to R3 and S41; threshold <=1.25; R3 join RGBA must be zero','fidelity':'delivered SHIPPED frames versus freshly rendered installed stock library, premultiplied4x BOX reduction; alpha>=128; f0..50;intersection/union; no registration adjustment'},'skins':{}}
geo=json.load(open(V/'geometry.json'));rows=[]
for skin in ['front','side','back']:
 values=[];sheet=Image.new('RGB',(1920,1140),(42,35,44));draw=ImageDraw.Draw(sheet)
 join_sheet=Image.new('RGB',(1920,440),(42,35,44));jd=ImageDraw.Draw(join_sheet)
 for f in range(51):
  a=read(V/'custom/full'/skin/f'{f}.png');r3=read(V.parent/'round3/custom/full'/skin/f'{f}.png');stock=read(V/'stock/full'/skin/f'{f}.png');delivery=read(H/'frames'/skin/f'f_{f:04d}.png');b=down(stock);ma=delivery[:,:,3]>=128;mb=b[:,:,3]>=128
  union=int((ma|mb).sum());n=int((ma^mb).sum());z={'skin':skin,'frame':f,'iou':float((ma&mb).sum()/union),'disagreement':n,'union':union,'shipped_vs_fresh_RGBA':int(abs(delivery.astype(int)-down(a).astype(int)).max())}
  for label,x,y,k in [('hi',a,r3,9),('delivery',delivery,down(r3),5)]:
   mask=cv2.erode(((x[:,:,3]>=128)&(y[:,:,3]>=128)).astype('uint8'),np.ones((k,k),'uint8')).astype(bool);z['r3_'+label]=delta(x,y,mask)
  ab=read(V/'custom/body'/skin/f'{f}.png');bb=read(V/'stock/body'/skin/f'{f}.png');g=geo[skin][f];xy=np.array(g['xy']).reshape(-1,2);edges=np.zeros(ab.shape[:2],'uint8')
  for tri in np.array(g['triangles']).reshape(-1,3):cv2.polylines(edges,[np.rint(xy[tri]).astype('int32')],True,1,7)
  mask=cv2.erode(((ab[:,:,3]>=250)&(bb[:,:,3]>=250)).astype('uint8'),np.ones((9,9),'uint8')).astype(bool)&(edges==0);z['stock_interior']=delta(ab,bb,mask)
  old=read(V/f's41-{skin}.png')
  for label,x,y,base,sl in [('hi',a,r3,old,np.s_[360:400,210:390]),('delivery',delivery,down(r3),down(old),np.s_[90:100,52:98])]:
   la=lap(x,sl);z['join_'+label]={'lap':la,'r3_ratio':la/lap(y,sl),'s41_ratio':la/lap(base,sl),'r3_max_RGBA':int(abs(x[sl].astype(int)-y[sl].astype(int)).max())}
  values.append(z);rows.append({k:z[k] for k in ['skin','frame','iou','disagreement','union','shipped_vs_fresh_RGBA']})
  if f in [0,6,13,19,26,32,38,45]:
   k=[0,6,13,19,26,32,38,45].index(f);im=Image.fromarray(delivery).crop((15,0,135,140)).resize((480,560),Image.Resampling.NEAREST);x=k%4*480;y=k//4*570;sheet.paste(im,(x,y+10),im);draw.text((x+4,y),f'{skin} f{f}',fill='white')
  if f in [0,13,26,38]:
   k=[0,13,26,38].index(f)
   for j,(label,ar) in enumerate([('r4',delivery),('r3',down(r3)),('stock',b)]):
    im=Image.fromarray(ar).crop((25,85,125,110)).resize((400,100),Image.Resampling.NEAREST);join_sheet.paste(im,(k*480,j*140+20),im);jd.text((k*480,j*140),f'{skin} {label} f{f}',fill='white')
 sheet.save(V/f'whole-cycle-4x-{skin}.png');join_sheet.save(V/f'join-4x-{skin}.png')
 out['skins'][skin]={'per_frame':values,'min_iou':min(z['iou'] for z in values),'max_disagreement':max(z['disagreement'] for z in values),'nonzero_frames':[z['frame'] for z in values if z['disagreement']],'r3_hi_RGBA_max':max(z['r3_hi']['max_RGBA'] for z in values),'r3_delivery_RGBA_max':max(z['r3_delivery']['max_RGBA'] for z in values),'stock_interior_RGBA_max':max(z['stock_interior']['max_RGBA'] for z in values),'stock_interior_min_mask_pixels':min(z['stock_interior']['pixels'] for z in values),'join_r3_RGBA_max':max(z['join_hi']['r3_max_RGBA'] for z in values),'join_hi_s41_ratio_range':[min(z['join_hi']['s41_ratio'] for z in values),max(z['join_hi']['s41_ratio'] for z in values)],'join_delivery_s41_ratio_range':[min(z['join_delivery']['s41_ratio'] for z in values),max(z['join_delivery']['s41_ratio'] for z in values)],'shipped_vs_fresh_RGBA_max':max(z['shipped_vs_fresh_RGBA'] for z in values)}
 print(skin,{k:v for k,v in out['skins'][skin].items() if k!='per_frame'},flush=True)
with (V/'coverage-per-frame.csv').open('w',newline='') as f:
 w=csv.DictWriter(f,fieldnames=rows[0].keys());w.writeheader();w.writerows(rows)
out['md5_after']=hashlib.md5((H/'cyan.json').read_bytes()).hexdigest();(V/'coverage-measurements.json').write_text(json.dumps(out,indent=2))
