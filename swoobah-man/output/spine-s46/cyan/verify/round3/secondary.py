from pathlib import Path
import json,numpy as np
from PIL import Image
from scipy.interpolate import CubicSpline
from scipy.optimize import minimize_scalar
V=Path(__file__).resolve().parent;H=V.parent.parent
rd=lambda p:np.array(Image.open(p).convert('RGBA'))
def down(a):
 a=a.astype(float);al=a[:,:,3:]/255;w=al.reshape(140,4,150,4,1).mean((1,3));rgb=(a[:,:,:3]*al).reshape(140,4,150,4,3).mean((1,3))/np.maximum(w,1e-20);return np.clip(np.rint(np.concatenate([rgb,w*255],2)),0,255).astype('uint8')
def fit(x):
 t=np.arange(51)*2*np.pi/51;b=np.linalg.lstsq(np.column_stack([np.ones(51),np.sin(t),np.cos(t)]),x,rcond=None)[0];return np.hypot(b[1],b[2]),np.arctan2(b[2],b[1])
def center(a,l,u):
 y=np.arange(a.shape[0]);w=a[:,:,3]*np.clip(np.minimum(y+1,u)-np.maximum(y,l),0,1)[:,None];return float((w*np.arange(a.shape[1])).sum()/w.sum())
r={}
for skin in ['front','side','back']:
 series=[];full=[];body=[]
 for f in range(51):
  a=down(rd(V/'custom/full'/skin/f'{f}.png'));b=down(rd(V/'stock/full'/skin/f'{f}.png'));ma=a[:,:,3]>=128;mb=b[:,:,3]>=128;series.append(float((ma&mb).sum()/(ma|mb).sum()));full.append(a);body.append(down(rd(V/'custom/body'/skin/f'{f}.png')))
 tracks={k:[center(a,l,u) for a in body] for k,(l,u) in {'hip_ground':(259/4,349/4),'hip_bottom':(229/4,319/4),'head':(10,175/4)}.items()};d={'delivered_full_iou_min':min(series),'delivered_full_iou_worst_frame':int(np.argmin(series)),'lag':{}}
 for key in ['hip_ground','hip_bottom']:
  p=np.array(tracks[key]);x=np.array(tracks['head']);s=CubicSpline(np.arange(52),np.r_[x,x[0]],bc_type='periodic');p-=p.mean()
  def loss(dt):
   y=s((np.arange(51)+dt)%51);y-=y.mean();return -float(p@y/np.linalg.norm(p)/np.linalg.norm(y))
  z=minimize_scalar(loss,bounds=(-10,10),method='bounded');d['lag'][key]={'correlation_ms':float(z.x/30*1000),'fundamental_ms':float((fit(p)[1]-fit(x)[1]+np.pi)%(2*np.pi)-np.pi)*1700/(2*np.pi)}
 x=np.array([center(a,332.5/4,358.75/4) for a in full]);repeated=[x.copy() for _ in range(6)];d['rigid_control_count']=int(1+sum(abs((fit(p)[1]-fit(c)[1])*1700/(2*np.pi))>5 or abs(fit(c)[0]/fit(p)[0]-1)>.002 for p,c in zip(repeated[:-1],repeated[1:])))
 r[skin]=d
(V/'secondary.json').write_text(json.dumps(r,indent=2));print(json.dumps(r,indent=2))
