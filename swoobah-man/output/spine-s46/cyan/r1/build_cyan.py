"""S46 cyan idle only. Run bootstrap.py, this script, then bake_render.mjs.
The approved source is frozen in source/. No generated art, no colour keys.
Weights are authored directly in Spine JSON because MCP exposes no weight writer.
Physical chain integration and settling use the installed official Spine 4.2 runtime.
"""
from pathlib import Path
import json, math, copy
from PIL import Image
HERE=Path(__file__).resolve().parent
D=1.7; FPS=30; KPS=120; EPS=1/(2*KPS)
CFG={'period_s':D,'fps':FPS,'keys_per_second':KPS,'key_eps_s':EPS,'hip_amplitude_fraction':.027,
 'head_amplitude_fraction':.015,'head_lag_s':.125,'torso_lag_s':.060,
 'breath_period_s':.85,'breath_y_rig':.20,'breath_width':.003,'face_scale_x':[.95,1.0],
 'axis_target_degrees_unverified':4,'rim_warp_rig':.4,'segments':6,
 'physics':{'inertia':1,'strength':700,'damping':.35,'mass':1,'fps':120,'x':1,'limit':5000,'mix':1},
 'warmup_cycles':20,'cell_px':[150,140],'root_px':[75,130],'render_oversample':4,
 'source_scale':2.5,'rig_to_source':1.25,'alpha_threshold':128}
def dump(name,obj):
 (HERE/name).write_text(json.dumps(obj,indent=1)+'\n',encoding='utf-8',newline='\n')
doc=json.loads((HERE/'source/cyan.json').read_text())
# H is measured on the runtime-rendered setup, not on the sheet's cell dimensions.
base=json.loads((HERE/'baseline.json').read_text())
H=base['front']['height_px']/CFG['rig_to_source']; CFG['figure_height_rig']=H
# Idle-only candidate. Other animation clips are frozen in source/cyan.json, not retargeted.
doc['animations']={}
oldbones=copy.deepcopy(doc['bones']); oldidx={b['name']:i for i,b in enumerate(oldbones)}
W={}
for b in oldbones:
 p=W.get(b.get('parent'),(0,0)); W[b['name']]=(p[0]+b.get('x',0),p[1]+b.get('y',0))
doc['bones']=[b for b in doc['bones'] if not b['name'].startswith('wave-') or b['name']=='wave-root']
wp=json.loads((HERE/'parts.json').read_text()); S=wp['scale_tile_to_rig']; hem=wp['parts']['bottom-wave']
ytop=hem['y']*S; ybottom=(hem['y']-hem['h'])*S
for i in range(1,CFG['segments']+1):
 name=f'hem-{i}'; par='wave-root' if i==1 else f'hem-{i-1}'
 b={'name':name,'parent':par,'y':(ybottom-ytop)/CFG['segments'],'length':abs(ybottom-ytop)/CFG['segments']}
 doc['bones'].append(b); W[name]=(0, W['wave-root'][1]+i*(ybottom-ytop)/CFG['segments'])
idx={b['name']:i for i,b in enumerate(doc['bones'])}
doc['physics']=[dict(name=f'hem-physics-{i}',bone=f'hem-{i}',order=i-1,**CFG['physics']) for i in range(1,7)]
# Repaint hem onto depth chain. The original UVs, triangles, positions and overlap skirt stay.
for sk in doc['skins']:
 ats=sk['attachments']
 if 'bottom-wave' not in ats: continue
 a=ats['bottom-wave']['bottom-wave']; v=a['vertices']; pts=[]; k=0
 while k<len(v):
  n=int(v[k]);k+=1; x=y=0
  for j in range(n):
   bi,lx,ly,wt=v[k:k+4];k+=4; p=W[oldbones[int(bi)]['name']];x+=(p[0]+lx)*wt;y+=(p[1]+ly)*wt
  pts.append((x,y))
 vnew=[]
 for x,y in pts:
  depth=max(0,min(6,6*(W['wave-root'][1]-y)/(ytop-ybottom)))
  lo=int(math.floor(depth));hi=min(lo+1,6);frac=depth-lo
  weights=[(lo,1-frac),(hi,frac)] if hi!=lo else [(lo,1)]
  weights=[(j,w) for j,w in weights if w>1e-8]
  vnew.append(len(weights))
  for j,w in weights:
   name='wave-root' if j==0 else f'hem-{j}'; bx,by=W[name]
   vnew.extend([idx[name],round(x-bx,6),round(y-by,6),round(w,8)])
 a['vertices']=vnew
# Body becomes a mesh so lower body leads while crown follows, with continuous surface motion.
# Independent grown triangles reproduce the existing MCP seam guard.
body_geometry={}
for sk in doc['skins']:
 if 'body' not in sk['attachments']: continue
 a=sk['attachments']['body']['body'];w=a['width'];h=a['height'];cx=a.get('x',0);cy=a.get('y',0)
 uvs=[];verts=[];tris=[]
 for j in range(12):
  for i in range(12):
   for tri in [[(i,j),(i,j+1),(i+1,j)],[(i+1,j),(i,j+1),(i+1,j+1)]]:
    pts=[(cx-w/2+w*u/12,cy+h/2-h*v/12) for u,v in tri]
    mx=sum(p[0] for p in pts)/3;my=sum(p[1] for p in pts)/3
    for x,y in pts:
     dx=x-mx;dy=y-my;z=math.hypot(dx,dy);x+=.10*dx/z;y+=.10*dy/z
     uvs.extend([(x-cx+w/2)/w,(cy+h/2-y)/h]);verts.extend([x,y]);tris.append(len(tris))
 a.clear();a.update(type='mesh',path='body',width=w,height=h,uvs=uvs,vertices=verts,triangles=tris,hull=0)
 body_geometry[sk['name']]=(verts,w,h,cx,cy)
# Transparent bounds anchor fixes camera across composite/isolation/setup skins.
Image.new('RGBA',(2,2)).save(HERE/'images/bounds_anchor.png')
doc['slots'].append({'name':'bounds_anchor','bone':'root','attachment':'bounds_anchor'})
for sk in doc['skins']:
 if sk['name']=='default': continue
 sk['attachments']['bounds_anchor']={'bounds_anchor':{'path':'bounds_anchor','width':120,'height':112,'x':0,'y':48}}
def signal(t):
 p=2*math.pi*t/D
 hip=H*CFG['hip_amplitude_fraction']*math.sin(p)
 head=H*CFG['head_amplitude_fraction']*math.sin(2*math.pi*(t-CFG['head_lag_s'])/D)
 torso=H*.021*math.sin(2*math.pi*(t-CFG['torso_lag_s'])/D)
 return hip,head,torso
N=round(D*KPS)
# Dense keys evaluated at their OWN shifted time preserve the curve instead of phase-shifting it.
ts=[0]+[i/KPS-EPS for i in range(1,N+1)]+[D]
a={'bones':{},'slots':{},'deform':{}}
def keys(fn,fields):
 return [dict(time=round(t,8),**{f:round(v,7) for f,v in zip(fields,fn(t if t<D else 0))}) for t in ts]
a['bones']['hover']={'translate':keys(lambda t:(signal(t)[0],CFG['breath_y_rig']*math.sin(4*math.pi*t/D)),['x','y'])}
a['bones']['face']={'translatex':keys(lambda t:(signal(t)[1]-signal(t)[0],),['value']),
 'scalex':keys(lambda t:(.975+.025*math.cos(2*math.pi*t/D),),['value'])}
for lid,bone in [('eyelid-L','lid-L'),('eyelid-R','lid-R')]:
 a['slots'][lid]={'attachment':[{'time':0,'name':lid},{'time':D,'name':lid}]}
 a['bones'][bone]={'scaley':keys(lambda t:(.5+.04*math.sin(4*math.pi*t/D),),['value'])}
a['bones']['mouth']={'scale':keys(lambda t:(1+.015*math.sin(4*math.pi*t/D),1+.035*math.sin(4*math.pi*t/D)),['x','y'])}
a['bones']['highlight']={'translatex':keys(lambda t:(signal(t)[1]-signal(t)[0],),['value'])}
for skin,(vs,w,h,cx,cy) in body_geometry.items():
 ks=[]
 for t in ts:
  tt=t if t<D else 0;hip,head,torso=signal(tt);p=2*math.pi*tt/D;delta=[]
  for x,y in zip(vs[::2],vs[1::2]):
   q=max(0,min(1,(y-(cy-h/2))/h))
   # Smooth blend hip -> torso -> head; pinned seam at q=0.
   if q<.5:
    z=q*2;z=z*z*(3-2*z);target=hip+(torso-hip)*z
   else:
    z=(q-.5)*2;z=z*z*(3-2*z);target=torso+(head-torso)*z
   u=max(0,min(1,(x-cx+w/2)/w))
   edge=math.sin(math.pi*u)*math.exp(-min(u,1-u)*10)
   rim=CFG['rim_warp_rig']*math.sin(p)*edge
   breath=(x-cx)*CFG['breath_width']*math.sin(2*p)*math.sin(math.pi*q)
   delta.extend([round(target-hip+breath+rim*q,6),0])
  ks.append({'time':round(t,8),'vertices':delta})
 a['deform'][skin]={'body':{'body':ks}}
doc['animations']['idle']=a
dump('cast-config.json',CFG);dump('cyan-physics.json',doc)
structure=copy.deepcopy(doc);structure['animations']={};dump('cyan-structure.json',structure)
dump('recipe_cyan_build.json',{'file':str(HERE/'cyan-structure.json'),'verbose':True,'steps':[{'tool':'spine_load'},{'tool':'spine_summary'}]})
dump('recipe_cyan.json',{'file':str(HERE/'cyan.json'),'verbose':True,'steps':[{'tool':'spine_load'},{'tool':'spine_summary'},
 {'tool':'spine_render_sequence','animation':'idle','skin':'front','fps':30,'width':600,'height':560,'scale':5,'fitSetupPose':True,'imagesDir':str(HERE/'images'),'outDir':str(HERE/'mcp-proof'),'prefix':'f'}]})
print('Authored six linked weighted physics bones. H rig',H,'source',base['front']['height_px'])
