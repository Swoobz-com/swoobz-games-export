from pathlib import Path
import json,hashlib
import numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage as ndi
from scipy.interpolate import CubicSpline
from scipy.optimize import minimize_scalar
from scipy.spatial import cKDTree
from skimage.measure import find_contours
import cv2
V=Path(__file__).resolve().parent; H=V.parent
read=lambda p:np.array(Image.open(p).convert('RGBA'))
def small(a):
 a=a.astype(float); w=a[:,:,3:]/255; av=w.reshape(140,4,150,4,1).mean((1,3)); rgb=(a[:,:,:3]*w).reshape(140,4,150,4,3).mean((1,3))/np.maximum(av,1e-20)
 return np.concatenate([np.rint(rgb),np.rint(av*255)],axis=2).clip(0,255).astype('uint8')
def lum(a):return a[:,:,:3]@np.array([.2126,.7152,.0722])
def lab(a):
 c=a[:,:,:3]/255.; c=np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4);Y=c@np.array([.2126729,.7151522,.072175]);return 116*np.where(Y>(6/29)**3,np.cbrt(Y),Y/(3*(6/29)**2)+4/29)-16
x=np.arange(600)[None,:]
def cen(a,y0,y1,col=True):
 w=a[y0:y1,:,3].astype(float)/255
 if col:w*=np.ptp(a[y0:y1,:,:3].astype(float),axis=2)>40
 return float((w*x).sum()/w.sum())/4
def amp(v):return float(np.ptp(v)/2)
def lag(a,b):
 a=np.asarray(a)-np.mean(a);b=np.asarray(b)-np.mean(b);n=len(a);sp=CubicSpline(np.arange(n+1),np.r_[b,b[0]],bc_type='periodic')
 def score(k):
  q=sp((np.arange(n)+k)%n)
  return -float(a@q/(np.linalg.norm(a)*np.linalg.norm(q)))
 rs=minimize_scalar(score,bounds=(-12,12),method='bounded');return float(rs.x/30*1000),float(-rs.fun)
def contour(a):return np.concatenate(find_contours(a[:,:,3],127.5))
def haus(a,b):return float(max(cKDTree(a).query(b)[0].max(),cKDTree(b).query(a)[0].max()))
def binary_step(a,b,th):
 a=a[:,:,3]>=th;b=b[:,:,3]>=th;ae=a^ndi.binary_erosion(a);be=b^ndi.binary_erosion(b)
 return float(max(ndi.distance_transform_edt(~ae)[be].max(),ndi.distance_transform_edt(~be)[ae].max()))
report={'md5_before':'455f15c0e54bbeb6eb972ef5fbeddbc4','method':{'body':'alpha>0 AND maxRGB-minRGB>40, alpha-weighted centroid','H':'old setup alpha>=128 vertical bbox; alpha>0 bbox also recorded','amplitude':'half peak-to-peak of first 51 PNG samples; full stroke is twice this','hip':'body isolation rows 330:375 (600x560 camera), chroma>40','torso':'body rows 230:300','head':'face isolation alpha centroid; back crown body rows 60:125, chroma>40','hem':'hem isolation six fixed bands spanning y376:490; alpha-weighted chromatic centroid','lag':'periodic cubic interpolation cross-correlation first51, search +/-400ms','matte':'own setup-hidden copy excludes all eye/pupil/eyelid/mouth slots; alpha>=250, rim/highlight included; max over f0:50','step':'max over all 51 adjacent pairs INCLUDING50->0; percent old setup height','energy':'sum Rec709 straight-sRGB luminance * alpha/255; brightcore L>220 on alpha>0'}}
for skin in ['front','side','back']:
 full=[read(V/'full'/skin/f'{f}.png') for f in range(60)];cells=[read(H/'frames'/skin/f'f_{f:04d}.png') for f in range(60)];body=[read(V/'body'/skin/f'{f}.png') for f in range(51)];hem=[read(V/'hem'/skin/f'{f}.png') for f in range(51)];face=[read(V/'face'/skin/f'{f}.png') for f in range(51)]
 old=read(V/f'old-{skin}.png');setup=read(V/'full'/skin/'setup.png'); yy,xx=np.where(old[:,:,3]>=128);ht=(yy.max()-yy.min()+1)/4
 r={'height_px_alpha128':ht,'height_px_alpha1':float(np.ptp(np.where(old[:,:,3]>0)[0])+1)/4,'old_setup_bbox_hi':[int(xx.min()),int(yy.min()),int(xx.max()+1),int(yy.max()+1)]}
 r['camera_reproduction_max_rgba_delta']=max(int(np.abs(full[f].astype(int)-read(H/'hi'/skin/f'f_{f:04d}.png').astype(int)).max()) for f in range(51))
 r['delivery_reproduction_max_rgba_delta']=max(int(np.abs(small(full[f]).astype(int)-cells[f].astype(int)).max()) for f in range(51))
 r['true_continued_cycle_vs_modulo_max_delta']=max(int(np.abs(small(full[f]).astype(int)-cells[f].astype(int)).max()) for f in range(51,60))
 traces={'hip':[cen(a,330,375) for a in body],'torso':[cen(a,230,300) for a in body],'head':[cen(a,0,560,False) for a in face] if skin!='back' else [cen(a,60,125) for a in body], 'crown':[cen(a,60,125) for a in body]}
 for i in range(6):traces[f'hem{i+1}']=[cen(a,376+i*19,376+(i+1)*19) for a in hem]
 r['amplitude_pct_H']={k:amp(v)/ht*100 for k,v in traces.items()};r['head_lag_ms'],r['head_correlation']=lag(traces['hip'],traces['head']);r['torso_lag_ms'],_=lag(traces['hip'],traces['torso']);r['crown_lag_ms'],_=lag(traces['hip'],traces['crown'])
 v=np.array([cen(a,330,375) for a in full]); ac=[np.corrcoef(v[:-k],v[k:])[0,1] for k in range(40,56)];ki=int(np.argmax(ac));k=40+ki;d=0
 if 0<ki<len(ac)-1:d=.5*(ac[ki-1]-ac[ki+1])/(ac[ki-1]-2*ac[ki]+ac[ki+1])
 r['period_autocorrelation_s']=(k+d)/30;r['autocorrelation_peak_lag_frames']=k;r['autocorrelation_overlap_frames']=60-k
 r['landmark_proxy_step_pct_H']={k:float(np.max(np.abs(np.roll(v,-1)-v)))/ht*100 for k,v in traces.items()}
 r['chain']=[];prev='hip'
 for i in range(6):
  key=f'hem{i+1}';delay,c=lag(traces[prev],traces[key]);r['chain'].append({'band':i+1,'delay_parent_ms':delay,'correlation':c,'amplitude_ratio_parent':amp(traces[key])/amp(traces[prev])});prev=key
 cs=[contour(a) for a in full[:51]];r['silhouette_subpixel_contour_step_pct_H']=max(haus(cs[f],cs[(f+1)%51]) for f in range(51))/4/ht*100
 r['silhouette_hi_binary128_step_pct_H']=max(binary_step(full[f],full[(f+1)%51],128) for f in range(51))/4/ht*100
 r['silhouette_delivery_binary_step_pct_H']={str(th):max(binary_step(cells[f],cells[(f+1)%51],th) for f in range(51))/ht*100 for th in [1,128,250]}
 r['seam']={'f0_vs50_rgba_max':int(np.abs(cells[0].astype(int)-cells[50].astype(int)).max()),'f0_vs50_changed_pixels':int(np.any(cells[0]!=cells[50],axis=2).sum()),'50to0_contour_pct_H':haus(cs[50],cs[0])/4/ht*100,'50to0_landmark_max_pct_H':max(abs(v[0]-v[-1])/ht*100 for v in traces.values()),'f0_vs51_rgba_max':int(np.abs(small(full[0]).astype(int)-small(full[51]).astype(int)).max())}
 r['ground_pixels_row130_and_below']=max(int(np.count_nonzero(a[130:,:,3])) for a in cells);r['bottom_row_max']=max(int(np.where(a[:,:,3]>0)[0].max()) for a in cells)
 r['iou']={str(th):float(np.sum((old[:,:,3]>=th)&(setup[:,:,3]>=th))/np.sum((old[:,:,3]>=th)|(setup[:,:,3]>=th))) for th in [1,128,250]}
 mx=[];pp=[];frac=[]
 for f in range(51):
  a=small(read(V/'matte'/skin/f'{f}.png')); m=a[:,:,3]>=250;L=lab(a);mx.append(float(L[m].max()));pp.append(float(np.percentile(L[m],99.9)));frac.append(float(np.mean(L[m]>85)))
 r['matte']={'max_Lstar':max(mx),'max_frame_p999_Lstar':max(pp),'fraction_above85_max':max(frac)}
 if skin!='back':
  widths=[]
  for a in face:
   w=a[:,:,3].astype(float); yy,xx=np.indices(w.shape);cx=(w*xx).sum()/w.sum();widths.append(float(np.sqrt((w*(xx-cx)**2).sum()/w.sum())))
  r['face_width_min_over_max']=min(widths)/max(widths)
 flow=[]
 for f in range(51):
  a=full[f];b=full[(f+1)%51];ga=cv2.cvtColor(a[:,:,:3],cv2.COLOR_RGB2GRAY);gb=cv2.cvtColor(b[:,:,:3],cv2.COLOR_RGB2GRAY)
  mask=ndi.binary_erosion(a[:,:,3]>=250,iterations=6).astype('uint8')*255
  p=cv2.goodFeaturesToTrack(ga,300,.025,8,mask=mask)
  q,ok,e=cv2.calcOpticalFlowPyrLK(ga,gb,p,None,winSize=(21,21),maxLevel=2);back,ok2,e2=cv2.calcOpticalFlowPyrLK(gb,ga,q,None,winSize=(21,21),maxLevel=2)
  valid=(ok[:,0]>0)&(ok2[:,0]>0)&(np.linalg.norm(back[:,0]-p[:,0],axis=1)<.15)
  if valid.any():flow.append(float(np.linalg.norm(q[:,0]-p[:,0],axis=1)[valid].max())/4/ht*100)
 r['tracked_texture_step_pct_H_max']=max(flow)
 r['frame_metrics']=[]
 for f,a in enumerate(cells):
  alpha=a[:,:,3]>0;rgb=a[:,:,:3].astype(float);L=lum(a);ys,xs=np.where(alpha);r['frame_metrics'].append({'frame':f,'bbox_alpha1':[int(xs.min()),int(ys.min()),int(xs.max()+1),int(ys.max()+1)],'body_pixels_chroma40':int((alpha&(np.ptp(rgb,axis=2)>40)).sum()),'brightcore_L220':int((alpha&(L>220)).sum()),'energy_alpha_weighted':float((L*a[:,:,3]/255).sum())})
 r['traces_px']=traces; report[skin]=r
 print(skin,json.dumps({k:v for k,v in r.items() if k not in ['frame_metrics','traces_px']},indent=2),flush=True)
report['md5_after']=hashlib.md5((H/'cyan.json').read_bytes()).hexdigest();(V/'measurements.json').write_text(json.dumps(report,indent=2))
out=Image.new('RGB',(1800,1680),(42,35,44));dr=ImageDraw.Draw(out)
for row,skin in enumerate(['front','side','back']):
 for col,f in enumerate([0,13,26]):
  a=Image.open(H/'frames'/skin/f'f_{f:04d}.png').resize((600,560),Image.Resampling.NEAREST);out.paste(a,(col*600,row*560),a);dr.text((col*600+5,row*560+5),f'{skin} f{f}',fill='white')
out.save(V/'delivery-4x.png')
