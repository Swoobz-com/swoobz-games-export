from pathlib import Path
import json,hashlib
import numpy as np,cv2
from PIL import Image,ImageDraw
from scipy.interpolate import CubicSpline
from scipy.optimize import minimize_scalar
V=Path(__file__).resolve().parent;H=V.parent.parent
rd=lambda p:np.array(Image.open(p).convert('RGBA'))
def cen(a,l,u):
 w=a[l:u,:,3].astype(float);return (w*np.arange(600)).sum()/w.sum()
bands=[(377+18*i,395+18*i) for i in range(6)]
p=np.array([[cen(rd(V/'physics'/f'cycle-{f}.png'),l,u) for l,u in bands] for f in range(51)])
b=np.array([[cen(rd(V/'custom/hem/front'/f'{f}.png'),l,u) for l,u in bands] for f in range(51)])
s=CubicSpline(np.arange(52)/30,np.vstack([p,p[0]]),bc_type='periodic');t=np.arange(51)/30
loss=lambda dt:float(np.mean(((s((t+dt)%1.7)-s((t+dt)%1.7).mean(0))-(b-b.mean(0)))**2))
z=minimize_scalar(loss,bounds=(-1/120,1/120),method='bounded')
h=np.array([[cen(rd(V/'physics'/f'hold-{f}.png'),l,u) for l,u in bands] for f in range(91)])
o={'physics_provenance_RMS_pctH':float(np.sqrt(z.fun)/4.5),'phase_offset_ms':float(z.x*1000),'free_decay_last_over_first':(np.ptp(h[-16:],axis=0)/np.maximum(np.ptp(h[:16],axis=0),1e-12)).tolist(),'candidate_physics_mixes':[x.get('mix',1) for x in json.load(open(H/'cyan.json'))['physics']]}
ref=Path('C:/Users/Erstr/projects/yokai-reels-spine/spine-mcp/spine-mcp.mjs').read_text(encoding='utf-8');ref=ref.replace('from "@napi-rs/canvas"','from "file:///C:/Users/Erstr/projects/yokai-reels-spine/spine-mcp/node_modules/@napi-rs/canvas/index.js"').replace('var transport = new StdioServerTransport();\nawait server.connect(transport);\nconsole.error("[spine-mcp] ready");','export { loadSkeleton, pose, drawSkeleton, createCanvas, renderFrame };')
o['stock_library_matches_installed_mcp_export_only']=ref==(H/'renderer-library.mjs').read_text(encoding='utf-8')
fid=[];holes=[]
for f in range(51):
 a=rd(V/'custom/body/side'/f'{f}.png');b=rd(V/'stock/body/side'/f'{f}.png');ma=a[:,:,3]>=128;mb=b[:,:,3]>=128;delta=ma^mb;ys,xs=np.where(delta)
 def fill(m):
  cs,_=cv2.findContours(m.astype('uint8'),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE);r=np.zeros(m.shape,'uint8');cv2.drawContours(r,cs,-1,1,-1);return r.astype(bool)
 fa=fill(ma);fb=fill(mb);fid.append(float((fa&fb).sum()/(fa|fb).sum()));holes.append({'f':f,'disagreement_pixels':int(delta.sum()),'rows':[int(ys.min()),int(ys.max())],'outer_iou':fid[-1]})
 if f==int(np.argmax([x['disagreement_pixels'] for x in holes])):
  im=np.zeros((*ma.shape,3),'uint8');im[:,:,1]=ma*140;im[:,:,2]=mb*140;im[delta]=[255,0,0];Image.fromarray(im).save(V/'body-stock-mask-difference.png')
o['body_outer_silhouette_min_iou']=min(fid);o['body_mask_differences']=holes
for skin in ['front','side','back']:
 sheet=Image.new('RGB',(1920,1140),(42,35,44));d=ImageDraw.Draw(sheet)
 for k,f in enumerate([0,6,13,19,26,32,38,45]):
  a=Image.open(H/'frames'/skin/f'f_{f:04d}.png');a=a.crop((15,0,135,140)).resize((480,560),Image.Resampling.NEAREST);x=k%4*480;y=k//4*570;sheet.paste(a,(x,y+10),a);d.text((x+3,y),f'{skin} f{f}',fill='white')
 sheet.save(V/f'whole-cycle-4x-{skin}.png')
(V/'extra.json').write_text(json.dumps(o,indent=2));print(json.dumps({k:v for k,v in o.items() if k!='body_mask_differences'},indent=2))
