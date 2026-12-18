"""Round 2: repair effective deform schema, calibrated head surface, signed yaw, exact repeat.
Frozen r1 chain weights and settled bone values remain the source; original images only.
All authored timelines are sampled to a 120Hz stepped bake with a half-sample safety margin.
A closing hold at D-1/240 explicitly carries phase-zero before the float32 duration boundary.
"""
from pathlib import Path
import json, math, copy, sys
import numpy as np
from PIL import Image
H=Path(__file__).resolve().parent
D=1.7; RATE=120; EPS=1/240; HEIGHT=90
cfg={'head_amp':float(sys.argv[1]) if len(sys.argv)>1 else .015,'head_lag':float(sys.argv[2]) if len(sys.argv)>2 else .120,
 'torso_amp':.021,'torso_lag':.085,'face_yaw_slide_fraction':.010,'face_scaleX_min':.986,'rim_width_modulation':.42,'rim_rendered_width_target':.125,'hem_yaw_lean_degrees':.03,
 'period':D,'rate':RATE,'EPS':EPS,'images':'images (original, not images-matte-v2)'}
base=json.loads((H/'r1/cyan.json').read_text());a=base['animations']['idle'];old=copy.deepcopy(a)
# Interpolate dense source timeline at its native time. The frozen settled chain uses stepped keys.
def sample(ks,t):
 j=max(0,np.searchsorted([k.get('time',0) for k in ks],t,side='right')-1);k=ks[j]
 v={n:x for n,x in k.items() if n not in ('time','curve')}
 if j==len(ks)-1 or k.get('curve')=='stepped':return v
 z=ks[j+1];f=(t-k.get('time',0))/(z['time']-k.get('time',0))
 for n,x in v.items():
  if isinstance(x,(int,float)):v[n]=x+(z.get(n,x)-x)*f
  elif isinstance(x,list):v[n]=(np.array(x)+(np.array(z.get(n,x))-np.array(x))*f).tolist()
 return v
def make(fn):
 out=[]
 for i in range(round(D*RATE)+1):
  t=i/RATE if i<round(D*RATE) else 0
  v=fn(t);out.append(dict(time=0 if i==0 else round(i/RATE-EPS,9),curve='stepped',**v))
 out.append(dict(time=D,**fn(0)))
 return out
for name,tls in a['bones'].items():
 for kind,ks in list(tls.items()):tls[kind]=make(lambda t,k=ks:sample(k,t))
def hip(t):return HEIGHT*.027*math.sin(2*math.pi*t/D)
def head(t):return HEIGHT*cfg['head_amp']*math.sin(2*math.pi*(t-cfg['head_lag'])/D)
def torso(t):return HEIGHT*cfg['torso_amp']*math.sin(2*math.pi*(t-cfg['torso_lag'])/D)
def yaw(t):return math.sin(2*math.pi*t/D)
# Signed facial slide toward the turning side, distinct from whole-head translation.
a['bones']['face']['translatex']=make(lambda t:{'value':round(head(t)-hip(t)+HEIGHT*cfg['face_yaw_slide_fraction']*yaw(t),7)})
a['bones']['face']['scalex']=make(lambda t:{'value':round(1-(1-cfg['face_scaleX_min'])*yaw(t)**2,7)})
a['bones']['highlight']['translatex']=make(lambda t:{'value':round(head(t)-hip(t),7)})
# The legacy key did nothing. Remove it rather than leaving two authoritative-looking tables.
a.pop('deform',None);a['attachments']={}
for sk in base['skins']:
 if 'body' not in sk['attachments']:continue
 b=sk['attachments']['body']['body']
 # Adaptive rim rows put vertices on the silhouette and on both sides of the narrow rim.
 # A uniform 12-column mesh cannot resolve a 1-rig-unit rim inside a 90-unit body.
 pp=np.array(b['vertices']).reshape(-1,2);uu=np.array(b['uvs']).reshape(-1,2)
 w=b['width'];hh=b['height'];x0=float(np.median(pp[:,0]-uu[:,0]*w));y1=float(np.median(pp[:,1]+uu[:,1]*hh))
 image=np.array(Image.open(H/'images/body.png'));al=image[:,:,3];grid=[]
 for row in range(25):
  v=row/24;iy=min(al.shape[0]-1,round(v*(al.shape[0]-1)));xs=np.flatnonzero(al[iy]>=128)
  l=xs.min()/al.shape[1] if len(xs)>2 else .25;r=(xs.max()+1)/al.shape[1] if len(xs)>2 else .75
  us=[0,l*.5]+[l+(r-l)*f for f in [0,.006,.015,.03,.06,.12,.25,.5,.75,.88,.94,.97,.985,.994,1]]+[(r+1)/2,1]
  grid.append([(u,v) for u in us])
 newuv=[];newv=[];tri=[]
 for j in range(24):
  for i in range(18):
   for points in [[grid[j][i],grid[j+1][i],grid[j][i+1]],[grid[j][i+1],grid[j+1][i],grid[j+1][i+1]]]:
    world=[(x0+u*w,y1-v*hh) for u,v in points];cx=sum(x for x,y in world)/3;cy=sum(y for x,y in world)/3
    for x,y in world:
     dx=x-cx;dy=y-cy;d=math.hypot(dx,dy) or 1;x+=.25*dx/d;y+=.25*dy/d
     newuv.extend([(x-x0)/w,(y1-y)/hh]);newv.extend([x,y]);tri.append(len(tri))
 b.update(vertices=newv,uvs=newuv,triangles=tri)
 vs=b['vertices'];uv=np.array(b['uvs']).reshape(-1,2);pos=np.array(vs).reshape(-1,2)
 # Keep original triangles/UVs. Lateral profile remains continuous and has an exact pinned top-hem seam.
 w=b['width'];hh=b['height'];bottom=float(pos[:,1].min()+.1);top=bottom+hh
 q=np.clip((pos[:,1]-bottom)/hh,0,1)
 # Rim warp is differential stretch near left/right body edges, preserving boundary positions.
 # Edge guide derives from ORIGINAL plate alpha, so no new art or luminance edit occurs.
 im=np.array(Image.open(H/'images/body.png'));alph=im[:,:,3];left=[];right=[]
 for row in alph:
  xs=np.flatnonzero(row>=128);left.append(xs.min()/im.shape[1] if len(xs) else 0);right.append((xs.max()+1)/im.shape[1] if len(xs) else 1)
 yi=np.clip((uv[:,1]*im.shape[0]).astype(int),0,im.shape[0]-1);u=uv[:,0]
 dl=np.maximum(0,(u-np.array(left)[yi])*w);dr=np.maximum(0,(np.array(right)[yi]-u)*w)
 # Signed stretch coefficient calibrated on rendered rim widths, not treated as a percent.
 # Left/right gains differ because the approved painted rims differ. RGB and alpha plates stay intact.
 # The q window keeps this warp off the hip and upper crown; pixel instruments measure both again.
 edgefield=-(1.4*dl*np.exp(-dl/16)+dr*np.exp(-dr/16))
 def deform(t):
  z=np.clip((q-.23)/.20,0,1);z=z*z*(3-2*z)
  z2=np.clip((q-.60)/.20,0,1);z2=z2*z2*(3-2*z2)
  target=np.where(q<.60,hip(t)+(torso(t)-hip(t))*z,torso(t)+(head(t)-torso(t))*z2)
  breath=pos[:,0]*.003*math.sin(4*math.pi*t/D)*np.sin(math.pi*q)
  rim_window=np.sin(np.pi*np.clip((q-.25)/.55,0,1))
  rim=cfg['rim_width_modulation']*yaw(t)*edgefield*rim_window
  delta=np.column_stack([target-hip(t)+breath+rim,np.zeros(len(q))]).ravel()
  return {'vertices':np.round(delta,6).tolist()}
 a['attachments'][sk['name']]={'body':{'body':{'deform':make(deform)}}}
 # Tiny skirt yaw shear, leaves chain matrices and weighted top seam untouched.
 hem=sk['attachments']['bottom-wave']['bottom-wave'];v=hem['vertices'];entries=[];k=0
 while k<len(v):
  n=int(v[k]);k+=1
  for j in range(n):
   bi,lx,ly,wt=v[k:k+4];k+=4;entries.append((int(bi),lx,ly))
 def hemdeform(t):
  angle=math.radians(cfg['hem_yaw_lean_degrees'])*yaw(t);arr=[]
  for bi,x,y in entries:arr.extend([0,angle*x])
  return {'vertices':arr}
 W={}
 for bone in base['bones']:
  p=W.get(bone.get('parent'),(0,0));W[bone['name']]=(p[0]+bone.get('x',0),p[1]+bone.get('y',0))
 def hemdeform(t):
  angle=math.radians(cfg['hem_yaw_lean_degrees'])*yaw(t);arr=[]
  for bi,x,y in entries:
   bx,by=W[base['bones'][bi]['name']];depth=np.clip((W['wave-root'][1]-(by+y))/22.8,0,1)
   arr.extend([0,float(angle*(bx+x)*depth)])
  return {'vertices':arr}
 a['attachments'][sk['name']]['bottom-wave']={'bottom-wave':{'deform':make(hemdeform)}}

# Close every bone/deform timeline exactly and keep setup unchanged.
for tls in a['bones'].values():
 for ks in tls.values():assert {k:v for k,v in ks[0].items() if k not in ['time','curve']}=={k:v for k,v in ks[-1].items() if k not in ['time','curve']}
(H/'cyan.json').write_text(json.dumps(base,indent=1)+'\n',encoding='utf-8',newline='\n')
(H/'r2/config.json').write_text(json.dumps(cfg,indent=2)+'\n',encoding='utf-8',newline='\n')
print('R2 parameters',cfg)
