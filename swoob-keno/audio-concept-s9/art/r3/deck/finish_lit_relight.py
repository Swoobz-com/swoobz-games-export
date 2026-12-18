"""One authorized local finish. Fixed source; no generation or iterative grading."""
from pathlib import Path
import json,hashlib
import numpy as np,cv2
from scipy.ndimage import distance_transform_edt
from scipy.optimize import brentq
from PIL import Image
D=Path(__file__).resolve().parent;W=D/'chest-work';R=D.parent
L=np.array([.2126,.7152,.0722])
a=np.array(Image.open(D/'raft_cell.png').convert('RGBA'))
s=np.array(Image.open(W/'lit-relight-02-candidate.png').convert('RGBA'))
f=np.array(Image.open(W/'raft-face-mask.png'))>0
g=np.array(Image.open(W/'raft-logs-mask.png'))>0
y,x=np.mgrid[:320,:352]
c=f&(x>95)&(x<257)&(y>90)&(y<210)
e=f&((x<80)|(x>272))
hpm=cv2.erode(f.astype('uint8'),np.ones((5,5),np.uint8))>0
il=a[:,:,:3]@L;rgb=s[:,:,:3].astype(float);sl=rgb@L
# Fixed central-band high-pass energy profile, no threshold selected from desired outcome.
def seam_profile(lum):
 hp=lum-cv2.GaussianBlur(lum,(0,0),2)
 profile=np.mean(hp[75:225]**2,axis=0)[150:210]
 cdf=np.cumsum(profile)/profile.sum()
 lo=int(np.searchsorted(cdf,.1))+150;hi=int(np.searchsorted(cdf,.9))+150
 return {'width_px':hi-lo,'x10':lo,'x90':hi,'profile':profile.tolist()}
ip=seam_profile(il);sp=seam_profile(sl)
restore=sp['width_px']<.7*ip['width_px']
face_weight=np.minimum(distance_transform_edt(f)/8,1)
if restore:
 # Relight original seam pixels using the broad illumination ratio on flanking wood.
 # This restores idle geometry and grain, not a hand-painted line.
 shoulders=np.r_[135:155,212:232]
 ratio=sl[:,shoulders].mean(axis=1)/il[:,shoulders].mean(axis=1)
 ratio=cv2.GaussianBlur(ratio[:,None],(1,0),sigmaX=0,sigmaY=8)[:,0]
 band=np.minimum(np.clip((x-156)/12,0,1),np.clip((211-x)/16,0,1))
 mask=band*face_weight
 restored=a[:,:,:3].astype(float)*ratio[:,None,None]
 rgb=rgb*(1-mask[:,:,None])+restored*mask[:,:,None]
# Rotate face hue +3.2 degrees, preserving luma; exact logs and ropes outside face unchanged.
hsv=cv2.cvtColor((rgb/255).astype('float32'),cv2.COLOR_RGB2HSV)
hsv[:,:,0]=(hsv[:,:,0]+3.2*face_weight)%360
rot=cv2.cvtColor(hsv,cv2.COLOR_HSV2RGB).astype(float)*255
rot*=np.divide(rgb@L,rot@L,out=np.ones_like(sl),where=(rot@L)>0)[:,:,None]
# Soft knee above200. Solve one scalar against prescribed fixed centre target215.
base_l=rot@L
def finished(k):
 over=np.maximum(base_l-200,0)
 rolled=base_l-face_weight*(over-k*(-np.expm1(-over/k)))
 return rot*np.divide(rolled,base_l,out=np.ones_like(sl),where=base_l>0)[:,:,None]
k=brentq(lambda q:(finished(q)@L)[c].mean()-215,1,150)
out=np.dstack([np.uint8(np.rint(np.clip(finished(k),0,255))),s[:,:,3]])
# Keep the untouched region byte-exact, including transparent bleed and alpha.
out[~f]=s[~f]
lum=out[:,:,:3]@L
hsv=cv2.cvtColor(out[:,:,:3].astype('float32')/255,cv2.COLOR_RGB2HSV)
def energy(l):return float(np.mean((l-cv2.GaussianBlur(l,(0,0),2))[hpm]**2))
band=(out[:,:,3]>0)&(distance_transform_edt(out[:,:,3]>250)<=3)
excess=np.maximum(out[:,:,1].astype(float)-np.maximum(out[:,:,0],out[:,:,2]),0)
rows={}
def gate(name,value,target,ok):rows[name]={'value':float(value),'target':target,'status':'PASS' if ok else 'FAIL','source':'User original gates + one-local-pass amendment'}
v=lum[c].mean();gate('hot_centre_L',v,'200..220; local aim212..218',212<=v<=218)
v=lum[f].mean();gate('mean_face_L',v,'185..215; local aim195..212',195<=v<=212)
v=hsv[:,:,0][f].mean();gate('face_hue_degrees',v,'44..50; local aim45..48',45<=v<=48)
v=lum[c].mean()-lum[e].mean();gate('centre_to_edge_deltaL',v,'>=25',v>=25)
v=energy(lum)/energy(il);gate('highpass_energy_ratio',v,'>=0.6',v>=.6)
v=abs(lum[g].mean()-il[g].mean());gate('log_deltaL_abs',v,'<=20',v<=20)
v=excess[band].max();gate('alpha_edge_green_excess_max_255',v,'<2',v<2)
v=np.logical_and(out[:,:,3]>127,a[:,:,3]>127).sum()/np.logical_or(out[:,:,3]>127,a[:,:,3]>127).sum();gate('alpha_IoU',v,'>=0.98',v>=.98)
passed=all(v['status']=='PASS' for v in rows.values())
path=W/'lit-relight-02-finished.png';Image.fromarray(out).save(path)
record={'status':'PASS_NUMERICAL_PENDING_INDEPENDENT_REVIEW' if passed else 'FAIL_STOP_AFTER_ONE_LOCAL_PASS','generation_spend_usd':.30,'local_finish_spend_usd':0,'generation_count':2,'local_pass_count':1,'gates':rows,'soft_knee_L':200,'soft_knee_constant':k,'hue_rotation_degrees':3.2,'seam':{'instrument':'80percent energy width (x10..x90) of squared sigma2 highpass averaged over y75:225, x150:210; can reflect edge sharpness, not full anatomical groove width','idle':ip,'candidate':sp,'restored_from_idle':restore,'finished':seam_profile(lum),'mask':'x156..211, plateau168..195, feather12/16px; face edge feather8px','method':'Original idle seam RGB multiplied by low-frequency flanking light ratio, then face-only hue and soft knee'},'outside_face_identical_to_candidate':bool(np.array_equal(out[~f],s[~f])),'logs_identical_to_candidate':bool(np.array_equal(out[g],s[g])),'alpha_identical_to_idle':bool(np.array_equal(out[:,:,3],a[:,:,3])),'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'source':'chest-work/lit-relight-02-candidate.png','candidate':'chest-work/lit-relight-02-finished.png','installed':False,'independent_review':'NOT_RUN'}
if passed:
 Image.fromarray(out).save(D/'raft_cell_lit.png');record['installed']=True
(W/'lit-local-finish-numbers.json').write_text(json.dumps(record,indent=2)+'\n')
print(json.dumps({k:v for k,v in record.items() if k not in ('seam',)},indent=2))
print('Seam width idle / candidate / finished:',ip['width_px'],sp['width_px'],record['seam']['finished']['width_px'])
