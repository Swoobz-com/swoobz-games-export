"""Round3 source: immutable cyan-r2.json; shared body vertices, no inflated triangles.
Only mesh seams, bilateral rim shape, top-chain coverage and matte image reference change.
Usage: python build_r3.py [rows=24] [left_near_gain=.16] [lead_mix=.70]
"""
from pathlib import Path
import json,math,sys
import numpy as np
from PIL import Image
H=Path(__file__).resolve().parent;D=1.7;RATE=120;EPS=1/240
cfg={'rows':int(sys.argv[1]) if len(sys.argv)>1 else 24,'left_near_gain':float(sys.argv[2]) if len(sys.argv)>2 else .16,'lead_mix':float(sys.argv[3]) if len(sys.argv)>3 else .70,'rim_left_far_gain':.42*1.4,'rim_right_gain':.34,'images':'images-matte-v2','source':'cyan-r2.json','triangle_inflation':0,'shared_vertices':True}
doc=json.loads((H/'cyan-r2.json').read_text());a=doc['animations']['idle'];old_a=json.loads(json.dumps(a));n=round(D*RATE)
# Round2 already has safe120Hz stepped keys. Every exact sample incl loop-end maps to the same key.
ts=[0 if i==n else i/RATE for i in range(n+1)]+[0]
kt=[0 if i==0 else round(i/RATE-EPS,9) for i in range(n+1)]+[D]
def make(fn):return [dict(time=k,**({'curve':'stepped'} if j<len(kt)-1 else {}),**fn(t,j)) for j,(t,k) in enumerate(zip(ts,kt))]
def hip(t):return 90*.027*math.sin(2*math.pi*t/D)
def head(t):return 90*.015*math.sin(2*math.pi*(t-.120)/D)
def torso(t):return 90*.021*math.sin(2*math.pi*(t-.085)/D)
# Existing first settled link is a measured physics response relative to body translation.
# Reuse half that lag for the root skin row, cancel it on link1 so links1..6 keep world motion.
old_hem=a['bones']['hem-1']['translate'];lead=[cfg['lead_mix']*k['x'] for k in old_hem]
a['bones']['wave-root']={'translatex':[dict(time=k['time'],value=lead[j],**({'curve':'stepped'} if j<len(lead)-1 else {})) for j,k in enumerate(old_hem)]}
a['bones']['hem-1']['translate']=[dict(k,x=k['x']-lead[j]) for j,k in enumerate(old_hem)]
for sk in doc['skins']:
 if 'body' not in sk['attachments']:continue
 b=sk['attachments']['body']['body'];pp=np.array(b['vertices']).reshape(-1,2);uu=np.array(b['uvs']).reshape(-1,2);w=b['width'];hh=b['height'];x0=float(np.median(pp[:,0]-uu[:,0]*w));y1=float(np.median(pp[:,1]+uu[:,1]*hh));bottom=y1-hh
 image=np.array(Image.open(H/'images/body.png'));alpha=image[:,:,3];grid=[];rows=cfg['rows']
 for row in range(rows+1):
  v=row/rows;iy=min(alpha.shape[0]-1,round(v*(alpha.shape[0]-1)));xs=np.flatnonzero(alpha[iy]>=128)
  l=xs.min()/alpha.shape[1] if len(xs)>2 else .25;r=(xs.max()+1)/alpha.shape[1] if len(xs)>2 else .75
  us=[0,l*.5]+[l+(r-l)*f for f in [0,.006,.015,.03,.06,.12,.25,.5,.75,.88,.94,.97,.985,.994,1]]+[(r+1)/2,1]
  grid.extend([(u,v) for u in us])
 uv=np.array(grid);pos=np.column_stack([x0+uv[:,0]*w,y1-uv[:,1]*hh]);tri=[]
 for j in range(rows):
  for i in range(18):
   v=j*19+i;tri.extend([v,v+19,v+1,v+1,v+19,v+20])
 b.update(uvs=uv.ravel().tolist(),vertices=pos.ravel().tolist(),triangles=tri,hull=0)
 q=np.clip((pos[:,1]-bottom)/hh,0,1);left=[];right=[]
 for row in alpha:
  xs=np.flatnonzero(row>=128);left.append(xs.min()/alpha.shape[1] if len(xs) else 0);right.append((xs.max()+1)/alpha.shape[1] if len(xs) else 1)
 yi=np.clip((uv[:,1]*alpha.shape[0]).astype(int),0,alpha.shape[0]-1);u=uv[:,0]
 dl=np.maximum(0,(u-np.array(left)[yi])*w);dr=np.maximum(0,(np.array(right)[yi]-u)*w)
 # Near-left warp has compact support: widen the narrow bright band, do not shove the whole cheek.
 on=np.clip(dl/2,0,1);on=on*on*(3-2*on);off=np.clip((12-dl)/5,0,1);off=off*off*(3-2*off);local_left=(dl-4.5)*on*off
 def deform(t,j):
  z=np.clip((q-.23)/.20,0,1);z=z*z*(3-2*z);z2=np.clip((q-.60)/.20,0,1);z2=z2*z2*(3-2*z2)
  target=np.where(q<.60,hip(t)+(torso(t)-hip(t))*z,torso(t)+(head(t)-torso(t))*z2)
  breath=pos[:,0]*.003*math.sin(4*math.pi*t/D)*np.sin(math.pi*q)
  yaw=math.sin(2*math.pi*t/D);rw=np.sin(np.pi*np.clip((q-.25)/.55,0,1))
  lfield=(cfg['rim_left_far_gain']*dl*np.exp(-dl/16) if yaw>=0 else cfg['left_near_gain']*local_left)
  rim=-yaw*(lfield+cfg['rim_right_gain']*dr*np.exp(-dr/16))*rw
  # Smoothly extend top-chain drag through the bottom body to exactly match wave-root at the seam.
  world_y=pos[:,1]+6;blend=np.clip((43-world_y)/(43-28.786),0,1);blend=blend*blend*(3-2*blend)
  dx=target-hip(t)+breath+rim+lead[j]*blend
  return {'vertices':np.column_stack([dx,np.zeros(len(dx))]).round(7).ravel().tolist()}
 a['attachments'][sk['name']]['body']['body']['deform']=make(deform)
doc['skeleton']['images']='./images-matte-v2/'
(H/'cyan.json').write_text(json.dumps(doc,indent=1)+'\n',encoding='utf-8',newline='\n');(H/'r3/config.json').write_text(json.dumps(cfg,indent=2)+'\n',encoding='utf-8',newline='\n')
print(cfg,'body vertices',(cfg['rows']+1)*19,'non-overlapping triangles',cfg['rows']*18*2)
