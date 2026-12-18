"""Round3 PNG measurements, fixed masks and unchanged orchestrator API. Self-check only."""
from pathlib import Path
import json,sys,importlib.util,hashlib
import numpy as np
import cv2
from PIL import Image,ImageDraw
H=Path(__file__).resolve().parent;V=H/'r4'
read=lambda p:np.asarray(Image.open(p).convert('RGBA'))
def dump(p,v):p.write_text(json.dumps(v,indent=2)+'\n',encoding='utf-8',newline='\n')
def small(a):
 a=a.astype(float);w=a[:,:,3:]/255;av=w.reshape(140,4,150,4,1).mean((1,3));rgb=(a[:,:,:3]*w).reshape(140,4,150,4,3).mean((1,3))/np.maximum(av,1e-20);return np.concatenate([np.rint(rgb),np.rint(av*255)],2).clip(0,255).astype('uint8')
def light(a):return (a[:,:,:3].astype(float)@np.array([.2126,.7152,.0722])*a[:,:,3]/255).astype('float32')
def feature(im):
 lap=float(np.abs(cv2.Laplacian(im,cv2.CV_32F)).mean());e=cv2.Canny(im.clip(0,255).astype('uint8'),5,15);ls=cv2.HoughLinesP(e,1,np.pi/180,25,minLineLength=35,maxLineGap=4)
 lines=[] if ls is None else [l[0].tolist() for l in ls if abs(l[0][3]-l[0][1])<=2];return lap,len(lines)
def fit(x):
 M=np.array([np.ones(51),np.sin(np.arange(51)*2*np.pi/51),np.cos(np.arange(51)*2*np.pi/51)]).T;b=np.linalg.lstsq(M,x,rcond=None)[0];return np.ptp(x)/2,np.arctan2(b[2],b[1])
def phase(p,c):return float((fit(p)[1]-fit(c)[1]+np.pi)%(2*np.pi)-np.pi)*1700/(2*np.pi)
def cen(a,l,u):
 y=np.arange(560);rw=np.clip(np.minimum(y+1,u)-np.maximum(y,l),0,1);w=a[:,:,3].astype(float)*rw[:,None];return float((w*np.arange(600)).sum()/w.sum())
spec=importlib.util.spec_from_file_location('orch',H.parents[2]/'tools/s46/measure-idle.py');o=importlib.util.module_from_spec(spec);spec.loader.exec_module(o)
skins=['side'] if len(sys.argv)>1 else ['front','side','back'];out={}
for skin in skins:
 a=[read(V/'full'/skin/f'{i}.png') for i in range(103)];body=[read(V/'body'/skin/f'{i}.png') for i in range(51)];old=read(V/f's41-{skin}.png');original=[read(V/'images-original/body-side'/f'{i}.png') for i in range(51)]
 r={};ref=feature(light(old)[270:340,230:370]);ref_small=feature(light(small(old))[67:85,57:93])[0]
 for label,src in [('matte',body),('original',original)]:
  fs=[feature(light(im)[270:340,230:370]) for im in src];ls=[feature(light(small(im))[67:85,57:93])[0]/ref_small for im in src]
  r[f'seams_{label}']={'reference_hi_laplacian':ref[0],'reference_hi_lines':ref[1],'hi_laplacian_range':[min(x[0] for x in fs)/ref[0],max(x[0] for x in fs)/ref[0]],'hi_horizontal_line_range':[min(x[1] for x in fs),max(x[1] for x in fs)],'delivered_laplacian_range':[min(ls),max(ls)]}
 r['repeat_max_RGBA']=max(int(np.abs(a[f].astype(int)-a[f+51].astype(int)).max()) for f in range(52))
 bands={'hip':(259,349),'head':(40,175),'torso':(175,259)};tracks={k:[cen(im,l,u) for im in body] for k,(l,u) in bands.items()}
 r['body_motion_ground_anchored']={k:{'amplitude_pctH':float(fit(x)[0]/4.5),'lag_ms':phase(tracks['hip'],x)} for k,x in tracks.items()}
 edges=np.linspace(332.5,490,7);ch=[[cen(im,l,u) for im in a[:51]] for l,u in zip(edges[:-1],edges[1:])];prev=tracks['hip'];r['chain_bottom35']=[]
 for i,x in enumerate(ch):
  r['chain_bottom35'].append({'band':i+1,'rows':list(edges[i:i+2]),'amplitude_pctH':float(fit(x)[0]/4.5),'delay_parent_ms':phase(prev,x),'ratio_parent':float(fit(x)[0]/fit(prev)[0])});prev=x
 for label,src in [('matte',body),('original',original)]:
  widths=[]
  for f in [0,13,38]:
   im=src[f];L=o._srgb_lstar(im[:,:,:3]);ws=[[],[]]
   for y in range(180,260):
    xs=np.flatnonzero(im[y,:,3]>=128)
    if not len(xs):continue
    for j,sl in enumerate([slice(xs[0],xs[0]+35),slice(xs[-1]-34,xs[-1]+1)]):ws[j].append(float(np.sum(np.clip((L[y,sl]-60)/5,0,1)*im[y,sl,3]/255))/4)
   widths.append([float(np.mean(w)) for w in ws])
  r[f'rim_{label}']={'widths_left_right_at0_13_38':widths,'percent13_vs0':((np.array(widths[1])/widths[0]-1)*100).tolist(),'percent38_vs0':((np.array(widths[2])/widths[0]-1)*100).tolist()}
 cells=[small(im) for im in a[:60]];folder=H/'frames'/skin;folder.mkdir(exist_ok=True,parents=True)
 for f,im in enumerate(cells):Image.fromarray(im).save(folder/f'f_{f:04d}.png')
 Image.fromarray(np.concatenate(cells[:51],axis=1)).save(H/f'idle-{skin}.png')
 r['ground_pixels_max']=max(int(np.count_nonzero(im[130:,:,3])) for im in cells)
 oldmask=old[:,:,3]>=128;newmask=read(V/'full'/skin/'setup.png')[:,:,3]>=128;r['setup_IoU']=float(np.sum(oldmask&newmask)/np.sum(oldmask|newmask))
 matte=[small(read(V/'matte'/skin/f'{i}.png')) for i in range(51)];Ls=[o._srgb_lstar(im[:,:,:3])[im[:,:,3]>=250] for im in matte];r['matte_Lstar_max_eyes_excluded']=max(float(l.max()) for l in Ls)
 # Also score the SHIPPED composite, removing every pixel touched by face components.
 exclusion=[small(read(V/'eye-mask'/skin/f'{i}.png'))[:,:,3]>0 for i in range(51)]
 composite_L=[o._srgb_lstar(im[:,:,:3])[(im[:,:,3]>=250)&~exclusion[i]] for i,im in enumerate(cells[:51])]
 r['delivered_composite_matte_Lstar_max_eyes_lids_mouth_excluded']=max(float(z.max()) for z in composite_L)
 exdir=V/'exclusion-source'/skin;exdir.mkdir(exist_ok=True,parents=True)
 for i,ex in enumerate(exclusion):
  ei=np.zeros((140,150,4),dtype='uint8');ei[:,:,:3]=255;ei[:,:,3]=ex.astype('uint8')*255;Image.fromarray(ei).save(exdir/f'{i:04d}.png')
 args=o.parser().parse_args([str(H/f'idle-{skin}.png'),'--manifest',str(H/'measure/rec-side.json'),'--chain-bands','6','--skin',skin]);rr=o.measure(args);dump(V/f'orchestrator-{skin}.json',rr)
 r['orchestrator']={k:rr[k] for k in ['hip_amplitude_percent','head_amplitude_percent','head_lag_ms','chain_segment_count','max_landmark_step_percent','max_silhouette_step_percent','verdict']}
 sheet=Image.new('RGB',(1350,972),(42,35,44));d=ImageDraw.Draw(sheet)
 for f,im in enumerate(cells[:51]):
  c=Image.fromarray(im);x=f%9*150;y=f//9*162;sheet.paste(c,(x,y+20),c);d.text((x+4,y+3),f'{skin} r4 f{f:02d}',fill='white')
 sheet.save(H/f'sheet_{skin}.png');out[skin]=r;print(skin,json.dumps(r,indent=2))
out['md5']=hashlib.md5((H/'cyan.json').read_bytes()).hexdigest();dump(V/'measurements.json',out)
