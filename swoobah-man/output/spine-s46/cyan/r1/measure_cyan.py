"""Self-check only, not gateotty. PNG landmarks, layer-isolated CIELAB and alpha masks.
Run after bake_render.mjs. Also assembles strips and same-clock comparison from rendered cells.
"""
from pathlib import Path
import json, hashlib, math
import numpy as np
from PIL import Image, ImageDraw
from scipy.optimize import minimize_scalar
from scipy.ndimage import binary_erosion, distance_transform_edt
HERE=Path(__file__).resolve().parent
load=lambda n:json.loads((HERE/n).read_text(encoding='utf-8'))
def dump(n,v): (HERE/n).write_text(json.dumps(v,indent=2)+'\n',encoding='utf-8',newline='\n')
def array(p):return np.asarray(Image.open(p).convert('RGBA'))
def down(a):
 a=a.astype(float);alpha=a[:,:,3:4]/255;pm=a[:,:,:3]*alpha
 av=alpha.reshape(140,4,150,4,1).mean((1,3));rgb=pm.reshape(140,4,150,4,3).mean((1,3))/np.maximum(av,1e-10)
 return Image.fromarray(np.concatenate([np.clip(np.rint(rgb),0,255),np.rint(av*255)],axis=2).astype('uint8'))
def labL(rgb):
 c=rgb.astype(float)/255;l=np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4);Y=l@np.array([.2126729,.7151522,.0721750]);return 116*np.where(Y>(6/29)**3,np.cbrt(Y),Y/(3*(6/29)**2)+4/29)-16
cfg=load('cast-config.json');D=cfg['period_s'];fps=30;colours=load('diagnostic-colours.json');names=list(colours);base=load('baseline.json');t=np.arange(60)/fps
records={};result={};allcells={};oldcells={}
def fit(v,period=D):
 X=np.column_stack([np.ones(len(v)),np.sin(2*np.pi*t[:len(v)]/period),np.cos(2*np.pi*t[:len(v)]/period)])
 c=np.linalg.lstsq(X,v,rcond=None)[0]; pred=X@c
 return {'amplitude':float(np.hypot(c[1],c[2])),'phase':float(np.arctan2(c[2],c[1])),'rms_px':float(np.sqrt(np.mean((v-pred)**2))),'r2':float(1-np.sum((v-pred)**2)/max(1e-12,np.sum((v-v.mean())**2)))}
def residual(period,v):return fit(v,period)['rms_px']
for skin in ['front','side','back']:
 out=HERE/'frames'/skin;out.mkdir(parents=True,exist_ok=True)
 H=base[skin]['height_px'];cells=[];olds=[];points={n:[] for n in names};lmax=[];p999=[];loc=[];fullmax=[];ground=[];masks=[]
 for f in range(60):
  name=f'f_{f:04d}.png';a=array(HERE/'hi'/skin/name);im=down(a);im.save(out/name);cells.append(im)
  olds.append(down(array(HERE/'old-hi'/skin/name)))
  diag=array(HERE/'diagnostics'/skin/name)
  for i,(n,c) in enumerate(colours.items()):
   colour=np.array([int(c[z:z+2],16) for z in [1,3,5]])
   mask=np.all(diag[:,:,:3]==colour,axis=2);wt=diag[:,:,3].astype(float)*mask;yy,xx=np.indices(wt.shape)
   assert wt.sum()>0,(skin,f,n)
   points[n].append([float((wt*xx).sum()/wt.sum()/4),float(((wt*yy).sum()/wt.sum()-(30+i*65))/4)])
  matte=np.asarray(down(array(HERE/'matte-hi'/skin/name)));mm=matte[:,:,3]>=250;L=labL(matte[:,:,:3]);masked=np.where(mm,L,-1)
  lmax.append(float(masked.max()));p999.append(float(np.percentile(L[mm],99.9)));loc.append(list(map(int,np.unravel_index(masked.argmax(),masked.shape))))
  aa=np.asarray(im);opaque=aa[:,:,3]>=250;fullmax.append(float(labL(aa[:,:,:3])[opaque].max()));ground.append(int(np.count_nonzero(aa[130:,:,3])))
  masks.append(a[:,:,3]>=128)
 nmask=array(HERE/'baseline'/f'new-setup-{skin}-hi.png')[:,:,3]>=128;omask=array(HERE/'baseline'/f'setup-{skin}-hi.png')[:,:,3]>=128
 iou=float(np.sum(nmask&omask)/np.sum(nmask|omask))
 pts={n:np.array(p) for n,p in points.items()};fits={n:fit(p[:,0]) for n,p in pts.items()}
 period=float(minimize_scalar(residual,args=(pts['hover'][:,0],),bounds=(1.45,1.95),method='bounded').x)
 hip=fits['hover'];head=fits['face'];lag=((hip['phase']-head['phase']+np.pi)%(2*np.pi)-np.pi)*D*1000/(2*np.pi)
 chain=[];prev='hover'
 for n in names[2:]:
  p,q=fits[prev],fits[n];delay=((p['phase']-q['phase']+np.pi)%(2*np.pi)-np.pi)*D*1000/(2*np.pi)
  chain.append({'bone':n,'phase_delay_parent_ms':float(delay),'amplitude_ratio_parent':q['amplitude']/p['amplitude'],'amplitude_source_px':q['amplitude'],'fit_r2':q['r2']});prev=n
 # Include frame 50 -> 0 as an ordinary adjacent 30fps step; PNG diagnostics carry subpixel AA centroids.
 steps={n:float(np.linalg.norm(np.roll(v[:51],-1,axis=0)-v[:51],axis=1).max()/H*100) for n,v in pts.items()}
 boundary_step=0
 for f in range(51):
  m,n=masks[f],masks[(f+1)%51];bm=m&~binary_erosion(m);bn=n&~binary_erosion(n)
  d=max(distance_transform_edt(~bn)[bm].max(),distance_transform_edt(~bm)[bn].max())/4/H*100
  boundary_step=max(boundary_step,float(d))
 seqrepeat=max(int(np.abs(np.asarray(cells[f]).astype(int)-np.asarray(cells[f+51]).astype(int)).max()) for f in range(9))
 result[skin]={'window':'60 PNGs at 30 fps (2.0s); amplitudes fit over all 60; step/window closure over 51-cell loop',
  'height_source_px_setup_alpha128':H,'height_board_px':H/2.5,'declared_period_s':D,'measured_period_s_png_hip':period,
  'hip_amplitude_pct_H_fit':hip['amplitude']/H*100,'head_amplitude_pct_H_fit':head['amplitude']/H*100,
  'hip_amplitude_pct_H_peak_half_range':float(np.ptp(pts['hover'][:51,0])/2/H*100),
  'head_amplitude_pct_H_peak_half_range':float(np.ptp(pts['face'][:51,0])/2/H*100),'head_lag_ms_positive_follows':float(lag),
  'head_fit_r2':head['r2'],'head_fit_rms_source_px':head['rms_px'],'chain_count':len(chain),'chain':chain,
  'max_landmark_step_pct_H':max(steps.values()),'landmark_steps_pct_H':steps,'max_binary_boundary_step_pct_H':boundary_step,
  'matte_Lstar_max_eyes_excluded_highlight_and_rim_included':max(lmax),'matte_Lstar_p99_9_max_frame':max(p999),
  'matte_max_location_frame_y_x':[int(np.argmax(lmax)),*loc[int(np.argmax(lmax))]],'full_opaque_Lstar_max':max(fullmax),
  'pixels_at_or_below_ground_row130_max_alpha1':max(ground),'setup_silhouette_IoU_vs_old':iou,
  'repeat_after51_max_RGBA_delta_255':seqrepeat}
 result[skin]['self_check_pass']=bool(abs(period-D)<.01 and abs(result[skin]['hip_amplitude_pct_H_fit']-2.7)<.1 and abs(result[skin]['head_amplitude_pct_H_fit']-1.5)<.1 and 100<=lag<=150 and max(steps.values())<.5 and max(lmax)<85 and max(ground)==0 and iou>=.98 and all(c['phase_delay_parent_ms']>0 and c['amplitude_ratio_parent']<1 for c in chain))
 sheet=Image.new('RGBA',(7650,140))
 for f,c in enumerate(cells[:51]):sheet.paste(c,(150*f,0))
 sheet.save(HERE/f'idle-{skin}.png');allcells[skin]=cells;oldcells[skin]=olds
 records[f'idle-{skin}']={'file':f'idle-{skin}.png','anim':'idle','skin':skin,'cells':51,'sheet_fps':30,'loop':True,'loop_seconds':D,'scale':2.5,'cell_px':[150,140],'root_in_cell_px':[75,130],'cell':[60,56],'root_in_cell':[30,52],'ground_row_px':130,'ground_line_row':52,'measurement_sequence_frames':60,'measurement_sequence_fps':30}
 # All 51 shipped cells, manageable 9-column contact sheet.
 contact=Image.new('RGB',(9*150,6*162),(42,35,44));draw=ImageDraw.Draw(contact)
 for f,c in enumerate(cells[:51]):
  x=(f%9)*150;y=(f//9)*162;contact.paste(c,(x,y+20),c);draw.text((x+5,y+3),f'{skin} f{f:02d}',fill='white')
 contact.save(HERE/f'sheet_{skin}.png')
# Compare clocks at 30fps, old 1.0s period and new 1.7s, same source cell and root.
# GIF duration cents alternate 30/30/40ms: exact 30fps average, not a false 33ms claim.
frames=[]
for f in range(51):
 im=Image.new('RGB',(1200,584),(42,35,44));draw=ImageDraw.Draw(im)
 for k,(label,cell) in enumerate([('OLD CYAN 1.0 s',oldcells['front'][f]),('NEW CYAN 1.7 s',allcells['front'][f])]):
  big=cell.resize((600,560),Image.Resampling.NEAREST);im.paste(big,(k*600,24),big);draw.text((k*600+14,7),label,fill='white');draw.line((k*600,544,k*600+599,544),fill=(110,85,90))
 frames.append(im)
frames[0].save(HERE/'compare-old-vs-new-4x.gif',save_all=True,append_images=frames[1:],duration=[30,30,40]*17,loop=0,optimize=False)
# Comparison sheet at eight phases, all views in paired rows.
compare=Image.new('RGB',(8*150,6*162),(42,35,44));dr=ImageDraw.Draw(compare)
for row,skin in enumerate(['front','side','back']):
 for j,f in enumerate([0,7,13,19,26,32,38,45]):
  for off,c in enumerate([oldcells[skin][f],allcells[skin][f]]):
   x=j*150;y=(row*2+off)*162;compare.paste(c,(x,y+20),c);dr.text((x+3,y+3),f'{skin} {"new" if off else "old"} {f}',fill='white')
compare.save(HERE/'compare-contact.png')
sourcehash=load('source-hashes.json');unchanged={p:hashlib.md5(Path(p).read_bytes()).hexdigest()==h for p,h in sourcehash.items()}
result['provenance']={'md5_cyan_json':hashlib.md5((HERE/'cyan.json').read_bytes()).hexdigest(),'last_writer':'bake_render.mjs physics bake; no save after render','source_files_unchanged':all(unchanged.values()),'source_file_checks':unchanged,'note':'Self-check only; diagnostic PNG IDs are separated into rows with fixed y offsets to prevent landmark occlusion. Matte isolation excludes eye, pupil, eyelid and mouth slots; includes original body, hem, highlight and all baked rims.'}
decay=load('physics-free-decay.json');env=np.abs(np.array([d['offsets'] for d in decay]));tt=np.array([d['time'] for d in decay]);result['physics_free_decay']={'first_0p25s_peak_abs_offset_rig':env[tt<=.25].max(axis=0).tolist(),'last_0p25s_peak_abs_offset_rig':env[tt>=2.75].max(axis=0).tolist()}
dump('sheets.json',records);dump('self-check.json',result)
for skin in ['front','side','back']:print(skin,json.dumps(result[skin],indent=1))
print('MD5',result['provenance']['md5_cyan_json'],'source unchanged',all(unchanged.values()))
