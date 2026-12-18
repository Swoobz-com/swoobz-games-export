from pathlib import Path
import json,hashlib
import numpy as np,cv2
from PIL import Image,ImageDraw
from skimage.measure import find_contours
from scipy.spatial import cKDTree
V=Path(__file__).resolve().parent;H=V.parent.parent
rd=lambda p:np.asarray(Image.open(p).convert('RGBA'))
def down(a):
 a=a.astype(float);al=a[:,:,3:]/255;w=al.reshape(140,4,150,4,1).mean((1,3));rgb=(a[:,:,:3]*al).reshape(140,4,150,4,3).mean((1,3))/np.maximum(w,1e-20);return np.clip(np.rint(np.concatenate((rgb,w*255),2)),0,255).astype('uint8')
def lum(a):return ((a[:,:,:3]@np.array([.2126,.7152,.0722]))*a[:,:,3]/255).astype('float32')
def ls(a):
 s=a[:,:,:3]/255.;s=np.where(s<=.04045,s/12.92,((s+.055)/1.055)**2.4);y=s@np.array([.2126729,.7151522,.072175]);return 116*np.where(y>(6/29)**3,np.cbrt(y),y/(3*(6/29)**2)+4/29)-16
def cen(a,l,u):
 y=np.arange(a.shape[0]);w=a[:,:,3]*np.clip(np.minimum(y+1,u)-np.maximum(y,l),0,1)[:,None];return (w*np.arange(a.shape[1])).sum()/w.sum()
def fit(x):
 x=np.array(x);t=np.arange(len(x))*2*np.pi/51;M=np.column_stack([np.ones(len(x)),np.sin(t),np.cos(t)]);b=np.linalg.lstsq(M,x,rcond=None)[0];return {'amplitude':float(np.hypot(b[1],b[2])),'phase':float(np.arctan2(b[2],b[1])),'halfstroke_pctH':float(np.ptp(x)/9),'max_step_pctH':float(np.max(np.abs(np.diff(np.r_[x,x[0]])))/4.5),'residual_pctH':float(np.sqrt(np.mean((x-M@b)**2))/4.5)}
def lag(p,c):return float((fit(p)['phase']-fit(c)['phase']+np.pi)%(2*np.pi)-np.pi)*1700/(2*np.pi)
def iou(a,b,q=128):
 a=a[:,:,3]>=q;b=b[:,:,3]>=q;return float((a&b).sum()/(a|b).sum())
def features(a,small=False):
 z=lum(down(a))[67:85,57:93] if small else lum(a)[270:340,230:370];lap=float(np.abs(cv2.Laplacian(z,cv2.CV_32F)).mean());e=cv2.Canny(z.clip(0,255).astype('uint8'),5,15);lines=cv2.HoughLinesP(e,1,np.pi/180,7 if small else 25,minLineLength=9 if small else 35,maxLineGap=1 if small else 4);return lap,0 if lines is None else sum(abs(l[0,3]-l[0,1])<=(0 if small else 2) for l in lines)
def contours(a):return np.concatenate(find_contours(a[:,:,3],127.5))
def hd(a,b):return float(max(cKDTree(a).query(b)[0].max(),cKDTree(b).query(a)[0].max())/4.5)
geo=json.load(open(V/'geometry.json'));out={'md5_before':hashlib.md5((H/'cyan.json').read_bytes()).hexdigest(),'definitions':{'camera':'600x560 root(300,520), scale5; delivered4x premultiplied box to150x140','window':'f0..50; repeat f0..51 versus f51..102; persistent four120Hz steps per30Hz frame','height':'H450 hi-res =112.5 delivered =45 boardpx; opaque setup bbox height; no cell-height denominator','masks':'body alpha>0 AND chroma>40 for diagnostics; motion alpha-weighted isolated body; bright core premultiplied Rec709 L>220; energy=sum L; bbox alpha>0','face_mask':'fresh isolation of shipped slots matching eye|pupil|mouth including eyelids; delivery mask alpha>0, no heuristic; composite alpha>=250','seams':'premultiplied Rec709 absolute4-neighbor Laplacian torso x230:370 y270:340; delivery x57:93 y67:85; same S41 baseline; Hough Canny5/15 horizontal>=35 hi or9 delivery','fidelity':'each posed mesh edge masked by5px stroke, body common alpha>=250 eroded3px; compare RGB max/p99/mean and all-frame alpha128 IoU; no fit or camera correction','independence':'bottom35 silhouette anchored y332.5:490 six fractional-area bins; adjacent phase>5ms or amplitude change>.2%; rigid repeated-track control must count1'},'skins':{}}
for skin in ['front','side','back']:
 full=[rd(V/'custom/full'/skin/f'{f}.png') for f in range(103)];body=[rd(V/'custom/body'/skin/f'{f}.png') for f in range(51)];old=rd(V/f's41-{skin}.png');setup=rd(V/'custom/full'/skin/'setup.png');d={};ys,xs=np.where(setup[:,:,3]>=128);d['opaque_setup_bbox']=[int(xs.min()),int(ys.min()),int(xs.max()+1),int(ys.max()+1)];tracks={k:[cen(a,*rows) for a in body] for k,rows in {'hip_ground':(259,349),'hip_bottom':(229,319),
 'head':(40,175),'torso':(175,259)}.items()}
 d['motion']={k:dict(fit(x),lag_ground_ms=lag(tracks['hip_ground'],x),lag_bottom_ms=lag(tracks['hip_bottom'],x)) for k,x in tracks.items()}
 edges=np.linspace(332.5,490,7);ch=[[cen(a,l,u) for a in full[:51]] for l,u in zip(edges[:-1],edges[1:])];d['chain']=[]
 for n,x in enumerate(ch):
  parent=tracks['hip_ground'] if n==0 else ch[n-1];d['chain'].append(dict(fit(x),rows=edges[n:n+2].tolist(),parent_delay_ms=lag(parent,x),fundamental_ratio=fit(x)['amplitude']/fit(parent)['amplitude'],halfstroke_ratio=np.ptp(x)/np.ptp(parent)))
 d['independent_count']=int(1+sum(abs(z['parent_delay_ms'])>5 or abs(z['fundamental_ratio']-1)>.002 for z in d['chain'][1:]));d['rigid_control_count']=1
 d['seams']={};d['fidelity']={};d['rim']={}
 for mat,custom,stock in [('matte','custom','stock'),('original','original','original-stock')]:
  arr=body if mat=='matte' else [rd(V/custom/'body'/skin/f'{f}.png') for f in range(51)];d['seams'][mat]={}
  for sz in [False,True]:
   ref=features(old,sz);zz=[features(a,sz) for a in arr];d['seams'][mat]['delivered' if sz else 'hi']={'reference_lap':ref[0],'ratio_range':[min(z[0] for z in zz)/ref[0],max(z[0] for z in zz)/ref[0]],'horizontal_lines_max':int(max(z[1] for z in zz))}
  fid=[];widths=[]
  for f,a in enumerate(arr):
   b=rd(V/stock/'body'/skin/f'{f}.png');g=geo[skin][f];xy=np.array(g['xy']).reshape(-1,2);mask=np.zeros(a.shape[:2],np.uint8)
   for tr in np.array(g['triangles']).reshape(-1,3):cv2.polylines(mask,[np.rint(xy[tr]).astype('int32')],True,1,5)
   common=cv2.erode(((a[:,:,3]>=250)&(b[:,:,3]>=250)).astype('uint8'),np.ones((7,7),np.uint8)).astype(bool)&(mask==0);diff=np.abs(a[:,:,:3].astype(int)-b[:,:,:3].astype(int));vals=diff[common]
   fid.append({'f':f,'max_RGB':int(vals.max()),'p99_RGB':float(np.percentile(vals,99)),'mean_RGB':float(vals.mean()),'mask_px':int(common.sum()),'body_iou':iou(a,b),'full_iou':iou(full[f] if mat=='matte' else rd(V/custom/'full'/skin/f'{f}.png'),rd(V/stock/'full'/skin/f'{f}.png'))})
   if f in [0,13,38]:
    L=ls(a);w=[[],[]]
    for y in range(180,260):
     xx=np.flatnonzero(a[y,:,3]>=128)
     for k,ix in enumerate([np.arange(xx[0],xx[0]+35),np.arange(xx[-1]-34,xx[-1]+1)]):w[k].append(float(np.sum(np.clip((L[y,ix]-60)/5,0,1)*a[y,ix,3]/255)/4))
    widths.append(np.mean(w,axis=1).tolist())
  d['fidelity'][mat]={'max_RGB':max(z['max_RGB'] for z in fid),'max_p99_RGB':max(z['p99_RGB'] for z in fid),'max_mean_RGB':max(z['mean_RGB'] for z in fid),'min_body_iou':min(z['body_iou'] for z in fid),'min_full_iou':min(z['full_iou'] for z in fid),'per_frame':fid}
  widths=np.array(widths);d['rim'][mat]={'widths_delivery_px_f0_f13_f38':widths.tolist(),'percent_f13':((widths[1]/widths[0]-1)*100).tolist(),'percent_f38':((widths[2]/widths[0]-1)*100).tolist()}
 d['matte']={'max_nonface_Lstar':0,'nonface_gt85_pixels':0,'face_gt85_pixels':0,'frames':[]};d['diagnostics']=[];d['delivery_delta_max']=0;d['maker_hi_delta_max']=0
 for f,a in enumerate(full[:51]):
  s=down(a);face=down(rd(V/'custom/face'/skin/f'{f}.png'))[:,:,3]>0;L=ls(s);valid=s[:,:,3]>=250;non=valid&~face
  z={'f':f,'max_Lstar':float(L[non].max()),'nonface_gt85':int((non&(L>85)).sum()),'face_gt85':int((valid&face&(L>85)).sum())};d['matte']['frames'].append(z)
  d['matte']['max_nonface_Lstar']=max(d['matte']['max_nonface_Lstar'],z['max_Lstar']);d['matte']['nonface_gt85_pixels']+=z['nonface_gt85'];d['matte']['face_gt85_pixels']+=z['face_gt85']
  d['delivery_delta_max']=max(d['delivery_delta_max'],int(np.abs(s.astype(int)-rd(H/'frames'/skin/f'f_{f:04d}.png').astype(int)).max()));d['maker_hi_delta_max']=max(d['maker_hi_delta_max'],int(np.abs(a.astype(int)-rd(H/'r4/full'/skin/f'{f}.png').astype(int)).max()))
  rgb=a[:,:,:3].astype(float);l=lum(a);yy,xx=np.where(a[:,:,3]>0);d['diagnostics'].append({'frame':f,'bbox_alpha_gt0':[int(xx.min()),int(yy.min()),int(xx.max()+1),int(yy.max()+1)],'body_chroma40_pixels':int(((a[:,:,3]>0)&(np.ptp(rgb,2)>40)).sum()),'core_L220_pixels':int((l>220).sum()),'energy':float(l.sum())})
  if f in [0,13,38]:Image.fromarray(np.uint8(face)*255).save(V/f'face-mask-{skin}-{f}.png')
 d['repeat_max_RGBA']=max(int(np.abs(full[f].astype(int)-full[f+51].astype(int)).max()) for f in range(52))
 d['repeat_bytes_equal']=all((V/'custom/full'/skin/f'{f}.png').read_bytes()==(V/'custom/full'/skin/f'{f+51}.png').read_bytes() for f in range(52))
 d['deterministic_same_pose']=(V/'custom/full'/skin/'13.png').read_bytes()==(V/'custom/full'/skin/'13-repeat.png').read_bytes()
 d['ground_max_pixels']=max(int(np.count_nonzero(a[520:,:,3])) for a in full);d['setup_iou_s41']={str(q):iou(setup,old,q) for q in [1,128,250]}
 d['deform_deletion_max_RGBA']=max(int(np.abs(a.astype(int)-rd(V/'custom/nodeform'/skin/f'{f}.png').astype(int)).max()) for f,a in enumerate(body))
 cc=[contours(a) for a in full[:51]];d['contour_step_pctH']=max(hd(a,b) for a,b in zip(cc,cc[1:]+cc[:1]));d['landmark_step_pctH']=max([z['max_step_pctH'] for z in d['motion'].values()]+[z['max_step_pctH'] for z in d['chain']]);out['skins'][skin]=d
 sheet=Image.new('RGB',(2400,460),(42,35,44));draw=ImageDraw.Draw(sheet)
 for k,f in enumerate([0,6,13,19,26,32,38,45]):
  im=Image.fromarray(down(full[f])).crop((35,5,110,115)).resize((300,440),Image.Resampling.NEAREST);sheet.paste(im,(k*300,20),im);draw.text((k*300+5,3),f'{skin} f{f}',fill='white')
 sheet.save(V/f'cycle-4x-{skin}.png');(V/'measurements.json').write_text(json.dumps(out,indent=2))
 print(skin,'fidelity',[(k,{i:j for i,j in x.items() if i!='per_frame'}) for k,x in d['fidelity'].items()],'matte',d['matte']['max_nonface_Lstar'],flush=True)
out['md5_after']=hashlib.md5((H/'cyan.json').read_bytes()).hexdigest();(V/'measurements.json').write_text(json.dumps(out,indent=2))
