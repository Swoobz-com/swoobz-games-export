from pathlib import Path
import json,numpy as np,cv2
from PIL import Image
from scipy.interpolate import CubicSpline
from scipy.optimize import minimize_scalar
V=Path(__file__).resolve().parent;H=V.parent.parent
read=lambda p:np.array(Image.open(p).convert('RGBA'))
def cen(a,l,r):
 w=a[l:r,:,3].astype(float);return float((w*np.arange(600)).sum()/w.sum())
def light(a):return (a[:,:,:3].astype(float)@np.array([.2126,.7152,.0722])*a[:,:,3]/255).astype(np.float32)
r={};bands=[(377+i*18,395+i*18) for i in range(6)]
physical=np.array([[cen(read(V/'physics'/f'cycle-{f}.png'),l,u) for l,u in bands] for f in range(51)])
baked=np.array([[cen(read(V/'hem/front'/f'{f}.png'),l,u) for l,u in bands] for f in range(51)])
spline=CubicSpline(np.arange(52)/30,np.vstack([physical,physical[0]]),bc_type='periodic');t=np.arange(51)/30
loss=lambda dt:float(np.mean(((spline((t+dt)%1.7)-spline((t+dt)%1.7).mean(0))-(baked-baked.mean(0)))**2))
z=minimize_scalar(loss,bounds=(-1/120,1/120),method='bounded');r['physics_bake']={'best_phase_ms':float(z.x*1000),'rms_motion_difference_pctH':float(np.sqrt(z.fun)/4.5),'max_centered_motion_difference_pctH':float(np.max(np.abs((spline((t+z.x)%1.7)-spline((t+z.x)%1.7).mean(0))-(baked-baked.mean(0))))/4.5)}
held=np.array([[cen(read(V/'physics'/f'hold-{f}.png'),l,u) for l,u in bands] for f in range(91)])
r['rendered_free_decay']={'first_half_second_halfstroke_pctH':(np.ptp(held[:16],axis=0)/9).tolist(),'last_half_second_halfstroke_pctH':(np.ptp(held[-16:],axis=0)/9).tolist(),'last_over_first':(np.ptp(held[-16:],axis=0)/np.maximum(np.ptp(held[:16],axis=0),1e-10)).tolist()}
r['seams']={}
for skin in ['front','side','back']:
 old=read(V/f's41-{skin}.png');base=light(old)[270:340,230:370]
 def feature(im):
  lap=float(np.abs(cv2.Laplacian(im,cv2.CV_32F)).mean());edges=cv2.Canny(np.uint8(np.clip(im,0,255)),5,15);lines=cv2.HoughLinesP(edges,1,np.pi/180,threshold=25,minLineLength=35,maxLineGap=4);lines=[] if lines is None else [l[0].tolist() for l in lines if abs(l[0][3]-l[0][1])<=2];return lap,len(lines)
 ref=feature(base);series=[feature(light(read(V/'body'/skin/f'{f}.png'))[270:340,230:370]) for f in range(51)]
 r['seams'][skin]={'roi':'body x230:370 y270:340; S41 setup fixed camera; premultiplied Rec709 absolute Laplacian; Hough horizontal length>=35px','baseline':ref,'laplacian_ratio_range':[min(a[0] for a in series)/ref[0],max(a[0] for a in series)/ref[0]],'horizontal_lines_range':[min(a[1] for a in series),max(a[1] for a in series)]}
body=[read(V/'body/front'/f'{f}.png') for f in range(51)];hip=np.array([cen(a,330,375) for a in body]);r['maker_mask_reproduction']={}
for name,(lo,hi) in {'hip':(330,375),'torso':(230,300),'crown':(60,125)}.items():
 x=np.array([cen(a,lo,hi) for a in body]);s=CubicSpline(np.arange(52),np.r_[x,x[0]],bc_type='periodic');a=hip-hip.mean()
 def loss(dt):
  y=s((np.arange(51)+dt)%51);y-=y.mean();return -float(np.dot(a,y)/np.linalg.norm(a)/np.linalg.norm(y))
 z=minimize_scalar(loss,bounds=(-10,10),method='bounded');r['maker_mask_reproduction'][name]={'halfstroke_pctH':float(np.ptp(x)/9),'cubic_correlation_lag_ms':float(z.x*1000/30)}
(V/'extra.json').write_text(json.dumps(r,indent=2));print(json.dumps(r,indent=2))
