"""Round-2 pixel instrument plus unchanged orchestrator scorer API. No report markdown writes.
Uses the verifier's stated fixed-row alpha/chroma measurements and prints both denominators.
"""
from pathlib import Path
import json, importlib.util,sys,math,hashlib
import numpy as np
from PIL import Image,ImageDraw
from scipy.interpolate import CubicSpline
from scipy.optimize import minimize_scalar
H=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('orchestrator_measure',H.parents[2]/'tools/s46/measure-idle.py');orch=importlib.util.module_from_spec(spec);spec.loader.exec_module(orch)
read=lambda p:np.array(Image.open(p).convert('RGBA'))
def down(a):
 a=a.astype(float);w=a[:,:,3:]/255;av=w.reshape(140,4,150,4,1).mean((1,3));rgb=(a[:,:,:3]*w).reshape(140,4,150,4,3).mean((1,3))/np.maximum(av,1e-20)
 return np.concatenate([np.rint(rgb),np.rint(av*255)],axis=2).clip(0,255).astype('uint8')
def lag(a,b):
 a=np.array(a)-np.mean(a);b=np.array(b)-np.mean(b);s=CubicSpline(np.arange(52),np.r_[b,b[0]],bc_type='periodic')
 def loss(k):
  q=s((np.arange(51)+k)%51);return -float(a@q/np.linalg.norm(a)/np.linalg.norm(q))
 z=minimize_scalar(loss,bounds=(-15,15),method='bounded');return float(z.x/30*1000)
def cen(a,y0,y1,col=True):
 w=a[y0:y1,:,3].astype(float)
 if col:w*=np.ptp(a[y0:y1,:,:3].astype(float),axis=2)>40
 return float((w*np.arange(600)).sum()/w.sum())/4
out={}
skins=['side'] if len(sys.argv)>1 else ['front','side','back']
for skin in skins:
 full=[read(H/'r2/full'/skin/f'{f}.png') for f in range(103)];body=[read(H/'r2/body'/skin/f'{f}.png') for f in range(51)]
 hem=[read(H/'r2/hem'/skin/f'{f}.png') for f in range(51)];face=[read(H/'r2/face'/skin/f'{f}.png') for f in range(51)]
 traces={label:[cen(a,l,r) for a in body] for label,l,r in [('hip',330,375),('torso',230,300),('crown',60,125)]}
 for i in range(6):traces[f'hem{i+1}']=[cen(a,377+i*18,395+i*18,False) for a in hem]
 result={'physical_body_bands':{k:{'amplitude_percent_H':float(np.ptp(v)/2/112.5*100),'lag_from_body_hip_ms':lag(traces['hip'],v)} for k,v in traces.items()},'H_setup_source_px':112.5}
 alpha_traces={label:[cen(a,l,r,False) for a in body] for label,l,r in [('hip',330,375),('torso',230,300),('crown',60,125)]}
 result['alpha_body_bands']={k:{'amplitude_percent_H':float(np.ptp(v)/2/112.5*100),'lag_from_alpha_hip_ms':lag(alpha_traces['hip'],v)} for k,v in alpha_traces.items()}
 result['chain']=[]
 for i in range(6):
  prev='hip' if i==0 else f'hem{i}';n=f'hem{i+1}';result['chain'].append({'band':i+1,'parent_delay_ms':lag(traces[prev],traces[n]),'parent_amplitude_ratio':float(np.ptp(traces[n])/np.ptp(traces[prev]))})
 # Actual same-phase renders at t, t+1.7, t+3.4, not cropped/repeated/modulo frames.
 result['continued_clock_exact_repeat_max_RGBA_hi']=max(int(np.abs(full[f].astype(int)-full[f+51].astype(int)).max()) for f in range(52))
 result['continued_clock_exact_repeat_max_RGBA_source']=max(int(np.abs(down(full[f]).astype(int)-down(full[f+51]).astype(int)).max()) for f in range(52))
 result['delete_effective_deform_control_max_RGBA']=max(int(np.abs(body[f].astype(int)-read(H/'r2/no-deform'/skin/f'{f}.png').astype(int)).max()) for f in [0,13,26,38])
 cells=[down(a) for a in full[:60]];folder=H/'frames'/skin;folder.mkdir(exist_ok=True,parents=True)
 for f,a in enumerate(cells):Image.fromarray(a).save(folder/f'f_{f:04d}.png')
 strip=np.concatenate(cells[:51],axis=1);Image.fromarray(strip).save(H/f'idle-{skin}.png')
 result['pixels_ground_or_below_max_alpha1']=max(int(np.count_nonzero(a[130:,:,3])) for a in cells)
 setup=read(H/'r2/full'/skin/'setup.png')[:,:,3]>=128;old=read(H/'r1/baseline'/f'setup-{skin}-hi.png')[:,:,3]>=128
 result['setup_IoU_alpha128']=float(np.sum(old&setup)/np.sum(old|setup))
 widths=[];centers=[]
 for a in face:
  w=a[:,:,3].astype(float);yy,xx=np.indices(w.shape)
  if w.sum()==0:continue
  cx=float((w*xx).sum()/w.sum());widths.append(float(np.sqrt((w*(xx-cx)**2).sum()/w.sum())));centers.append(cx/4)
 if widths:result['face_width_min_max_ratio']=min(widths)/max(widths)
 rec=H/'measure/rec-side.json';args=orch.parser().parse_args([str(H/f'idle-{skin}.png'),'--manifest',str(rec),'--chain-bands','6','--skin',skin])
 rr=orch.measure(args);(H/f'r2/orchestrator-{skin}.json').write_text(json.dumps(rr,indent=2)+'\n',encoding='utf-8',newline='\n')
 result['orchestrator']={k:rr[k] for k in ['figure_height_px','hip_amplitude_percent','head_amplitude_percent','head_lag_ms','chain_segment_count','max_landmark_step_percent','max_silhouette_step_percent','verdict']}
 result['orchestrator_checks']=rr['checks']
 contact=Image.new('RGB',(9*150,6*162),(42,35,44));d=ImageDraw.Draw(contact)
 for f,a in enumerate(cells[:51]):
  im=Image.fromarray(a);x=f%9*150;y=f//9*162;contact.paste(im,(x,y+20),im);d.text((x+5,y+3),f'{skin} r2 f{f:02d}',fill='white')
 contact.save(H/f'sheet_{skin}.png')
 out[skin]=result;print(skin,json.dumps(result,indent=2))
out['md5']=hashlib.md5((H/'cyan.json').read_bytes()).hexdigest()
(H/'r2/measurements.json').write_text(json.dumps(out,indent=2)+'\n',encoding='utf-8',newline='\n')
