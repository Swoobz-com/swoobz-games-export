from pathlib import Path
import numpy as np,json,cv2
from PIL import Image,ImageDraw
from scipy.interpolate import CubicSpline
from scipy.optimize import minimize_scalar
V=Path(__file__).resolve().parent
read=lambda p:np.array(Image.open(p).convert('RGBA'))
def lag(a,b):
 a=np.array(a)-np.mean(a);b=np.array(b)-np.mean(b);s=CubicSpline(np.arange(52),np.r_[b,b[0]],bc_type='periodic')
 def fun(k):
  q=s((np.arange(51)+k)%51);return -a@q/np.linalg.norm(a)/np.linalg.norm(q)
 o=minimize_scalar(fun,bounds=(-12,12),method='bounded');return o.x/30*1000,-o.fun
out={'withdrawals':['Initial chroma40 hem-band6 centroid step 2.121% and amplitude gain1.140 are not material landmarks: sparse chromatic tip coverage moves through a fixed row mask. Do not use them as a rig failure. Alpha250 silhouette distances include internal AA mesh holes; they are not outer silhouette steps.']}
a=[read(V/'hem/front'/f'{f}.png') for f in range(51)];tr=[]
for i in range(6):
 y0=377+i*18;y1=y0+18;v=[]
 for im in a:
  w=im[y0:y1,:,3].astype(float);v.append(float((w*np.arange(600)).sum()/w.sum())/4)
 tr.append(v)
out['alpha_only_hem_bands']=[]
for i,v in enumerate(tr):
 d,c=lag(tr[max(0,i-1)],v);out['alpha_only_hem_bands'].append({'rows':[377+i*18,395+i*18],'amp_pctH':float(np.ptp(v)/2/112.5*100),'delay_parent_ms':d,'ratio_parent':float(np.ptp(v)/np.ptp(tr[max(0,i-1)])),'correlation':c,'max_step_pctH':float(np.abs(np.roll(v,-1)-v).max()/112.5*100)})
ref=a[0];tr2=[];qualities=[]
for i in range(6):
 y=380+i*17; gray=lambda im:cv2.cvtColor((im[:,:,:3]*(im[:,:,3:]/255)).astype('uint8'),cv2.COLOR_RGB2GRAY).astype('float32')
 template=gray(ref)[y:y+12,185:420];v=[];qs=[]
 for im in a:
  scores=cv2.matchTemplate(gray(im)[y-3:y+15,165:440],template,cv2.TM_CCOEFF_NORMED);_,q,_,(xx,yy)=cv2.minMaxLoc(scores);dx=0
  if 0<xx<scores.shape[1]-1:
   l,m,r=scores[yy,xx-1:xx+2];dx=float(.5*(l-r)/(l-2*m+r))
  v.append((xx+dx-20)/4);qs.append(q)
 tr2.append(v);qualities.append(min(qs))
out['hem_2d_texture_translation']=[]
for i,v in enumerate(tr2):
 d,c=lag(tr2[max(0,i-1)],v);out['hem_2d_texture_translation'].append({'rows':[380+i*17,392+i*17],'amp_pctH':float(np.ptp(v)/2/112.5*100),'delay_parent_ms':d,'ratio_parent':float(np.ptp(v)/np.ptp(tr2[max(0,i-1)])),'correlation':c,'min_template_correlation':qualities[i],'max_step_pctH':float(np.abs(np.roll(v,-1)-v).max()/112.5*100)})
for skin in ['front','side','back']:
 records=[]
 for f in range(51):
  a=read(V/'full'/skin/f'{f}.png');b=read(V/'full'/skin/f'{(f+1)%51}.png');ga=cv2.cvtColor(a[:,:,:3],cv2.COLOR_RGB2GRAY);gb=cv2.cvtColor(b[:,:,:3],cv2.COLOR_RGB2GRAY)
  mask=cv2.erode((a[:,:,3]>=250).astype('uint8')*255,np.ones((13,13),'uint8'))
  p=cv2.goodFeaturesToTrack(ga,300,.025,8,mask=mask);q,ok,e=cv2.calcOpticalFlowPyrLK(ga,gb,p,None,winSize=(21,21),maxLevel=2);r,ok2,e2=cv2.calcOpticalFlowPyrLK(gb,ga,q,None,winSize=(21,21),maxLevel=2)
  valid=(ok[:,0]>0)&(ok2[:,0]>0)&(np.linalg.norm(r[:,0]-p[:,0],axis=1)<.15)
  for n in np.where(valid)[0]:records.append({'f':f,'xy':p[n,0].tolist(),'nextxy':q[n,0].tolist(),'step_pctH':float(np.linalg.norm(q[n,0]-p[n,0])/450*100),'fb_error_hi_px':float(np.linalg.norm(r[n,0]-p[n,0]))})
 records.sort(key=lambda x:x['step_pctH'],reverse=True);out[skin+'_texture_top10']=records[:10]
 f=records[0]['f'];im=Image.new('RGB',(1200,560),(42,35,44));dr=ImageDraw.Draw(im)
 for k,z in enumerate([f,(f+1)%51]):
  a=Image.open(V/'full'/skin/f'{z}.png');im.paste(a,(600*k,0),a)
  for rec in records[:5]:
   if rec['f']==f:
    x,y=rec['xy' if k==0 else 'nextxy'];dr.ellipse((x+600*k-12,y-12,x+600*k+12,y+12),outline='red',width=2)
 im.save(V/f'texture-worst-{skin}.png')
(V/'supplement.json').write_text(json.dumps(out,indent=2));print(json.dumps({k:v for k,v in out.items() if 'top10' not in k},indent=2))
