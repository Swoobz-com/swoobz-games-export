from pathlib import Path
import json,hashlib,cv2
import numpy as np
from PIL import Image
from scipy.ndimage import binary_erosion
V=Path(__file__).resolve().parent;H=V.parent
read=lambda p:np.array(Image.open(p).convert('RGBA'))
def lab(a):
 c=a[:,:,:3]/255.;c=np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4);y=c@np.array([.2126729,.7151522,.072175]);return 116*np.where(y>(6/29)**3,np.cbrt(y),y/(3*(6/29)**2)+4/29)-16
out={'withdrawals':['Sparse chromatic hem-tip centroid (2.121% step, 1.140 gain) withdrawn: alpha-only bands and 2D template controls show damped monotone flow. Optical-flow maxima 0.57-0.80% withdrawn as physical-landmark measurements: moving occlusions and smooth-rim aperture ambiguity; maxima vary with feature mask. Use isolated eyes/mouth centroids and hem template tracking instead.','Alpha250 internal-hole Hausdorff and IoU are opacity/seam diagnostics, not outer silhouettes.'], 'definitions':{'seams':'600x560 setup; ROI x180:420 y260:350, common alpha>=250, excludes face and edges. Mean absolute CV64 Laplacian(gray) new/old; Hough of abs(Laplacian)>8 with minLineLength30 threshold20 maxLineGap5.','physics':'Alpha-weighted x centroid in six hem bands y377+18i:395+18i; shift half-range in held-driver first0.25s vs final0.25s; source pixels=hi/4.'}}
for skin in ['front','side','back']:
 r={};old=read(V/'old-matte'/skin/'setup.png');L=lab(old);m=old[:,:,3]>=250;r['original_matte_max_Lstar']=float(L[m].max());r['original_matte_p999_Lstar']=float(np.percentile(L[m],99.9))
 now=read(V/'matte'/skin/'setup.png');sl=(slice(260,350),slice(180,420));mask=(old[sl][:,:,3]>=250)&(now[sl][:,:,3]>=250);la=[];lines=[]
 for a in [old,now]:
  g=cv2.cvtColor(a[:,:,:3],cv2.COLOR_RGB2GRAY);lap=np.abs(cv2.Laplacian(g.astype(float),cv2.CV_64F));la.append(float(lap[sl][mask].mean()));e=((lap[sl]>8)&mask).astype('uint8')*255;ls=cv2.HoughLinesP(e,1,np.pi/180,20,minLineLength=30,maxLineGap=5);lines.append(0 if ls is None else len(ls))
 r['seam_laplacian_new_over_old']=la[1]/la[0];r['hough_old_new']=lines
 r['no_deform_control_max_delta']=max(int(np.abs(read(V/'full'/skin/f'{f}.png').astype(int)-read(V/'no-deform'/skin/f'{f}.png').astype(int)).max()) for f in [0,1])
 if skin!='back':
  r['isolated_landmark_steps_pctH']={}
  for group in ['eyes','mouth']:
   ps=[]
   for f in range(51):
    a=read(V/group/skin/f'{f}.png');w=a[:,:,3].astype(float);y,x=np.indices(w.shape);ps.append([(w*x).sum()/w.sum(),(w*y).sum()/w.sum()])
   ps=np.array(ps);r['isolated_landmark_steps_pctH'][group]=float(np.linalg.norm(np.roll(ps,-1,axis=0)-ps,axis=1).max()/450*100)
 r['strip_size']=list(Image.open(H/f'idle-{skin}.png').size);r['frame_count']=len(list((H/'frames'/skin).glob('*.png')));r['strip_cells_equal_first51']=all(np.array_equal(read(H/f'idle-{skin}.png')[:,f*150:(f+1)*150],read(H/'frames'/skin/f'f_{f:04d}.png')) for f in range(51));out[skin]=r
tr=[];delta=[]
for f in range(91):
 a=read(V/'physics-test'/f'hold-{f}.png');vals=[]
 for i in range(6):
  w=a[377+i*18:395+i*18,:,3].astype(float);vals.append(float((w*np.arange(600)).sum()/w.sum())/4)
 tr.append(vals)
tr=np.array(tr);out['physics_held_driver_first_quarter_half_range_px']=(np.ptp(tr[:8],axis=0)/2).tolist();out['physics_held_driver_last_quarter_half_range_px']=(np.ptp(tr[-8:],axis=0)/2).tolist()
# Check independent warmup samples against bake at matching PNG phases, no maker traces.
for f in range(51):
 a=read(V/'physics-test'/f'cycle-{f}.png');b=read(V/'hem/front'/f'{f}.png');ca=[];cb=[]
 for i in range(6):
  for im,dst in [(a,ca),(b,cb)]:
   w=im[377+i*18:395+i*18,:,3].astype(float);dst.append(float((w*np.arange(600)).sum()/w.sum())/4)
 delta.append(np.abs(np.array(ca)-cb))
out['physics_vs_bake_band_centroid_max_source_px']=float(np.array(delta).max())
out['matte_linear_luminance_gain_ceiling'] = ((85+16)/(99.68205943+16))**3
out['md5_after']=hashlib.md5((H/'cyan.json').read_bytes()).hexdigest();(V/'final-checks.json').write_text(json.dumps(out,indent=2));print(json.dumps(out,indent=2))
