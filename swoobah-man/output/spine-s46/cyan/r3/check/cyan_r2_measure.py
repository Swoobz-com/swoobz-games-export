from pathlib import Path
import json,hashlib
import numpy as np
from PIL import Image,ImageDraw
from scipy.spatial import cKDTree
from scipy.optimize import minimize_scalar
from skimage.measure import find_contours
import cv2
V=Path(__file__).resolve().parent; H=V.parent.parent
read=lambda p:np.asarray(Image.open(p).convert('RGBA'))
def center(a,lo,hi):
 w=a[max(0,int(lo)):min(560,int(hi)),:,3].astype(float);return float((w*np.arange(600)).sum()/w.sum()) if w.sum() else None
def fit(x,T=1.7):
 x=np.array(x,float);t=np.arange(len(x))/30;M=np.array([np.ones(len(t)),np.sin(2*np.pi*t/T),np.cos(2*np.pi*t/T)]).T;b=np.linalg.lstsq(M,x,rcond=None)[0];return {'amp':float(np.hypot(*b[1:])), 'phase':float(np.arctan2(b[2],b[1])), 'rmse':float(np.sqrt(np.mean((x-M@b)**2))),'halfstroke':float(np.ptp(x)/2)}
def describe(x,parent):
 b=fit(x);p=fit(parent);return {'halfstroke_pctH':b['halfstroke']/4.5,'fundamental_amp_pctH':b['amp']/4.5,'lag_ms':float((p['phase']-b['phase']+np.pi)%(2*np.pi)-np.pi)*1700/(2*np.pi),'fit_rmse_pctH':b['rmse']/4.5,'max_step_pctH':float(np.max(np.abs(np.diff(np.r_[x,x[0]]))))/4.5}
def contour(a):return np.concatenate(find_contours(a[:,:,3],127.5))
def haus(a,b):return max(cKDTree(a).query(b)[0].max(),cKDTree(b).query(a)[0].max())/4.5
def lstar(a):
 c=a[:,:,:3].astype(float)/255;c=np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4);y=c@np.array([.2126729,.7151522,.072175]);return 116*np.where(y>(6/29)**3,np.cbrt(y),y/(3*(6/29)**2)+4/29)-16
out={'md5_before':hashlib.md5((H/'cyan.json').read_bytes()).hexdigest(),'instrument':'Independent NumPy/SciPy/OpenCV; no maker imports','definitions':{'H':'450 render px =112.5 source px; percent divisor 4.5','camera':'600x560 translate(300,520) scale(5,-5), identical across renders','time':'persistent AnimationState four 1/120 updates per frame, no reset; f0..102','masks':'coloured body alpha>0 & RGB chroma>40; motion alpha-weighted body isolation; contour alpha127.5','bands':'ground y520 hip259:349; silhouette-bottom490 hip229:319; head40:175; torso175:259; six hem bands362.5:520 or332.5:490','L':'Rec709 sRGB premultiplied; core L>220; energy over alpha>0'},'skins':{}}
for skin in ['front','side','back']:
 body=[read(V/'body'/skin/f'{f}.png') for f in range(51)];full=[read(V/'full'/skin/f'{f}.png') for f in range(51)];hem=[read(V/'hem'/skin/f'{f}.png') for f in range(51)];setup=read(V/'full'/skin/'setup.png');old=read(V/f's41-{skin}.png');ys,xs=np.where(setup[:,:,3]>0);d={'setup_bbox':[int(xs.min()),int(ys.min()),int(xs.max()+1),int(ys.max()+1)]}
 bands={'hip_ground':(259,349),'hip_silhouette_bottom':(229,319),'head_top30':(40,175),'torso_between':(175,259),'maker_hip':(330,375),'maker_torso':(230,300),'maker_crown':(60,125)}
 tracks={name:[center(a,*span) for a in body] for name,span in bands.items()};parent=tracks['hip_ground'];d['bands']={name:describe(x,parent) for name,x in tracks.items()};d['head_lag_silhouette_anchor_ms']=describe(tracks['head_top30'],tracks['hip_silhouette_bottom'])['lag_ms'];d['head_lag_maker_hip_ms']=describe(tracks['head_top30'],tracks['maker_hip'])['lag_ms']
 def err(T):
  t=np.arange(51)/30;M=np.array([np.ones(51),np.sin(t*2*np.pi/T),np.cos(t*2*np.pi/T)]).T;return np.mean((parent-M@np.linalg.lstsq(M,parent,rcond=None)[0])**2)
 d['period_fit_s']=float(minimize_scalar(err,bounds=(1.4,2.0),method='bounded').x)
 d['chains']={}
 for label,arr,edges in [('ground_hem_isolation',hem,np.linspace(362.5,520,7)),('bottom35_composite',full,np.linspace(332.5,490,7)),('attachment_six',hem,np.linspace(377,485,7))]:
  ts=[[center(a,l,r) for a in arr] for l,r in zip(edges[:-1],edges[1:])];chain=[];p=parent
  for x,l,r in zip(ts,edges[:-1],edges[1:]):
   if None in x:chain.append({'rows':[float(l),float(r)],'missing':True});continue
   m=describe(x,p);m['ratio']=fit(x)['amp']/fit(p)['amp'];m['rows']=[float(l),float(r)];chain.append(m);p=x
  d['chains'][label]=chain
 texture=[]
 for y in [386,403,420,437,454,471]:
  ref=cv2.cvtColor(hem[0],cv2.COLOR_RGBA2GRAY).astype(np.float32);tpl=ref[y-6:y+6,230:370];xx=[];qq=[]
  for a in hem:
   g=cv2.cvtColor(a,cv2.COLOR_RGBA2GRAY).astype(np.float32);res=cv2.matchTemplate(g[y-10:y+10,190:410],tpl,cv2.TM_CCOEFF_NORMED);iy,ix=np.unravel_index(res.argmax(),res.shape);dx=0
   if 0<ix<res.shape[1]-1:
    l,c,r=res[iy,ix-1:ix+2];dx=float(.5*(l-r)/(l-2*c+r))
   xx.append(ix+dx);qq.append(float(res[iy,ix]))
  m=describe(xx,parent);m['rows']=[y-6,y+6];m['minimum_correlation']=min(qq);texture.append(m)
 d['hem_texture']=texture
 cc=[contour(a) for a in full];d['contour_max_step_pctH']=max(haus(a,b) for a,b in zip(cc,cc[1:]+cc[:1]));small=[np.asarray(Image.fromarray(a).resize((150,140),Image.Resampling.BOX)) for a in full];binary=[]
 for a in small:
  m=(a[:,:,3]>=128).astype(np.uint8);edge=m-cv2.erode(m,np.ones((3,3),np.uint8));binary.append(np.column_stack(np.where(edge)))
 d['binary_source_contour_max_step_pctH']=max(haus(a,b)*4 for a,b in zip(binary,binary[1:]+binary[:1]));d['ground_alpha_gt0_max']=max(int(np.count_nonzero(a[520:,:,3])) for a in full)
 d['iou']={str(q):float(np.count_nonzero((setup[:,:,3]>=q)&(old[:,:,3]>=q))/np.count_nonzero((setup[:,:,3]>=q)|(old[:,:,3]>=q))) for q in [1,128,250]}
 d['repeat']={};d['maker_render_delta_max']=0
 for f in range(52):
  a=read(V/'full'/skin/f'{f}.png');b=read(V/'full'/skin/f'{f+51}.png');delta=np.abs(a.astype(int)-b.astype(int));d['repeat'][str(f)]={'max_RGBA':int(delta.max()),'changed_pixels':int(np.count_nonzero(delta.max(2))),'PNG_bytes_equal':(V/'full'/skin/f'{f}.png').read_bytes()==(V/'full'/skin/f'{f+51}.png').read_bytes()};c=read(H/'r3/full'/skin/f'{f}.png');d['maker_render_delta_max']=max(d['maker_render_delta_max'],int(np.abs(a.astype(int)-c.astype(int)).max()))
 d['deform_deletion']={'max_RGBA':max(int(np.abs(a.astype(int)-read(V/'nodeform'/skin/f'{f}.png').astype(int)).max()) for f,a in enumerate(body))}
 widths=[];faces=[]
 for f,a in enumerate(body):
  L=lstar(a);w=[[],[]]
  for y in range(180,260):
   ix=np.flatnonzero(a[y,:,3]>=128)
   for k,sl in enumerate([slice(ix[0],ix[0]+35),slice(ix[-1]-34,ix[-1]+1)]):w[k].append(float(np.sum(np.clip((L[y,sl]-60)/5,0,1)*a[y,sl,3]/255))/4)
  widths.append([float(np.mean(v)) for v in w]);face=read(V/'face'/skin/f'{f}.png');ww=face[:,:,3].astype(float);fc=(ww*np.arange(600)).sum()/ww.sum() if ww.sum() else 0;std=np.sqrt((ww*(np.arange(600)-fc)**2).sum()/ww.sum()) if ww.sum() else 0;faces.append([float(fc),float(std)])
 widths=np.array(widths);d['rims']={'width_source_px':widths.tolist(),'f13_vs0_pct':((widths[13]/widths[0]-1)*100).tolist(),'f38_vs0_pct':((widths[38]/widths[0]-1)*100).tolist(),'range_vs0_pct':[(widths.min(0)/widths[0]*100-100).tolist(),(widths.max(0)/widths[0]*100-100).tolist()]};faces=np.array(faces)
 if skin!='back':d['face']={'width_min_over_max':float(faces[:,1].min()/faces[:,1].max()),'slide_minus_head':describe(faces[:,0]-tracks['head_top30'],parent),'max_step_pctH':float(np.abs(np.diff(np.r_[faces[:,0],faces[0,0]])).max()/4.5)}
 d['frame_diagnostics']=[]
 for a in full:
  alpha=a[:,:,3].astype(float)/255;rgb=a[:,:,:3].astype(float);L=(rgb@np.array([.2126,.7152,.0722]))*alpha;mask=(alpha>0)&(np.ptp(rgb,axis=2)>40);d['frame_diagnostics'].append({'body_chroma40_px':int(mask.sum()),'bright_core_L220':int((L>220).sum()),'energy':float(L.sum())})
 out['skins'][skin]=d;print(skin,json.dumps({k:d[k] for k in ['bands','head_lag_silhouette_anchor_ms','head_lag_maker_hip_ms','period_fit_s','contour_max_step_pctH','binary_source_contour_max_step_pctH','maker_render_delta_max','iou']},indent=2),flush=True)
 frames=[0,6,13,19,26,32,38,45];sheet=Image.new('RGB',(2400,440),(42,35,44));draw=ImageDraw.Draw(sheet)
 for k,f in enumerate(frames):
  a=Image.fromarray(full[f]).resize((150,140),Image.Resampling.BOX).crop((35,8,110,113)).resize((300,420),Image.Resampling.NEAREST);sheet.paste(a,(k*300,20),a);draw.text((k*300+5,3),f'{skin} f{f} {f/30:.3f}s',fill='white')
 sheet.save(V/f'yaw-4x-{skin}.png');(V/'measurements.json').write_text(json.dumps(out,indent=2))
