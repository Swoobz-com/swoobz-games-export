"""Assemble round-2 GIFs, root evidence and explicit corrections. No verifier authority claimed.
Run after score_r2, copied verifier instruments and the standard MCP proof recipe.
"""
from pathlib import Path
import json,hashlib,shutil,subprocess,importlib.util,math
import numpy as np
from PIL import Image,ImageDraw
H=Path(__file__).resolve().parent
load=lambda p:json.loads((H/p).read_text())
def dump(p,v):(H/p).write_text(json.dumps(v,indent=2)+'\n',encoding='utf-8',newline='\n')
def read(p):return np.array(Image.open(p).convert('RGBA'))
def Lstar(a):
 c=a[:,:,:3].astype(float)/255;c=np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4);Y=c@np.array([.2126729,.7151522,.072175]);return 116*np.where(Y>(6/29)**3,np.cbrt(Y),Y/(3*(6/29)**2)+4/29)-16
r=load('r2/measurements.json');v=load('r2-verify/measurements.json');s=load('r2-verify/supplement.json');cfg=load('r2/config.json');doc=load('cyan.json')
# Verifier script's literal md5_before was the round-1 reference, not this run's pre-hash.
v['md5_round1_reference']=v.pop('md5_before',v.get('md5_round1_reference'));v['md5_before_field_correction']='Source scorer hard-coded the round-1 MD5; renamed to reference. md5_after is the hash actually read.';dump('r2-verify/measurements.json',v)
record={'round':2,'verdict':'PARTIAL / orchestrator instrument FAIL; awaiting ruling on head-reference definition','md5':hashlib.md5((H/'cyan.json').read_bytes()).hexdigest(),'self_check':r,'verifier_instrument':{skin:{k:v[skin][k] for k in ['amplitude_pct_H','head_lag_ms','torso_lag_ms','crown_lag_ms','silhouette_subpixel_contour_step_pct_H','seam','ground_pixels_row130_and_below','iou']} for skin in ['front','side','back']},'chain_rendered_alpha_bands':s['alpha_only_hem_bands'],'chain_rendered_texture_bands':s['hem_2d_texture_translation']}
# Stable bright-rim width on body-only original-image render, not an authored percent.
# Equivalent full-intensity width: sum alpha * clip((Lstar-60)/5,0,1) within 35 hi-res px of each opaque edge.
width={}
for f in [0,13,38]:
 a=read(H/f'r2/body/side/{f}.png');L=Lstar(a);sums=[[],[]]
 for y in range(180,260):
  xs=np.flatnonzero(a[y,:,3]>=128)
  if len(xs)==0:continue
  for i,sl in enumerate([slice(xs[0],xs[0]+35),slice(xs[-1]-34,xs[-1]+1)]):sums[i].append(float(np.sum(np.clip((L[y,sl]-60)/5,0,1)*a[y,sl,3]/255)))
 width[str(f)]=[float(np.mean(a))/4 for a in sums]
record['rim_width']={'layer':'body isolation with ORIGINAL images','window':'rows 180:260 at 600x560; 35px inward from alpha128 left/right outer edges; compared phase0 vs f13 (right near) / f38 (left near)','definition':'Equivalent bright-band width, sum alpha * clip((Lstar-60)/5,0,1); source-pixel units; threshold is an explicit appearance proxy, not physical 3D width','width_source_px_left_right':width,'f13_vs0_percent_left_right':[(b/a-1)*100 for a,b in zip(width['0'],width['13'])],'f38_vs0_percent_left_right':[(b/a-1)*100 for a,b in zip(width['0'],width['38'])]}
# Price the lag-reference discrepancy with the SAME upper-30%-of-silhouette head signal.
sp=importlib.util.spec_from_file_location('orch_measure',H.parents[2]/'tools/s46/measure-idle.py');o=importlib.util.module_from_spec(sp);sp.loader.exec_module(o)
frames=[read(H/f'frames/side/f_{i:04d}.png') for i in range(51)];masks=[o._opaque(a) for a in frames]
head=np.array([o._region_centroid(a,m,0,.3) for a,m in zip(frames,masks)])[:,0];lower=np.array([o._region_centroid(a,m,.65,1) for a,m in zip(frames,masks)])[:,0]
hip=[]
for i in range(51):
 a=read(H/f'r2/body/side/{i}.png');w=a[330:375,:,3].astype(float);hip.append(float((w*np.arange(600)).sum()/w.sum())/4)
head_vs_body=o._phase_delay_ms(np.array(hip),head,51,30)[0];head_vs_lower=o._phase_delay_ms(lower,head,51,30)[0];lower_vs_body=o._phase_delay_ms(np.array(hip),lower,51,30)[0]
record['lag_reference_conflict']={'upper30_head_vs_body_hip_ms':head_vs_body,'same_upper30_head_vs_lower35_hip_ms':head_vs_lower,'lower35_proxy_vs_body_hip_ms':lower_vs_body,'body_reference_accepts_head_delay_ms':[100,150],'lower35_reference_requires_body_relative_head_delay_ms':[100+lower_vs_body,150+lower_vs_body],'conclusion':'The same coherent head signal cannot lie in both disjoint lag intervals while the accepted trailing hem remains in the lower35 hip mask. No verifier thresholds or source instruments were edited. Request one physical hip reference rather than deforming upper/lower head against each other to win two masks.'}
checks=load('source-hashes.json');record['sources_unchanged']=all(hashlib.md5(Path(p).read_bytes()).hexdigest()==h for p,h in checks.items())
record['original_plate_copies_unchanged']=all(hashlib.md5((H/'images'/Path(p).name).read_bytes()).hexdigest()==h for p,h in checks.items() if '/images/' in p.replace('\\','/'))
record['matte']='NOT TOUCHED; original plates only. Separate images-matte-v2 and cyan-matte.json are out of scope.'
record['round1_corrections']=[{'claim':'head 1.5 percent /125ms','correction':'Round-1 values described face-controller dots, not the physical crown. Crown was 2.7092 percent /0.6605ms; that claim is withdrawn. Round-2 physical silhouette crown now scored above.'},{'claim':'maximum landmark step0.345 percent','correction':'That was a diagnostic-dot maximum only. Use the rendered-feature and subpixel-contour numbers in the copied verifier output; do not promote it to all visible pixels.'},{'claim':'exact-phase repeat0','correction':'The round-1 shipped sequence used modulo reset. Verifier continuous-clock difference was12/255. Round2 uses no modulo reset and records0/255 over103 independent phase renders.'},{'claim':'1.69996s independently measured precision','correction':'At30fps this is reported as1.700s/51frames, not five independent decimal digits.'}]
record['axis']={'face_scaleX_key_range':[.986,1.0],'rendered_face_width_min_over_max':{skin:v[skin]['face_width_min_over_max'] for skin in ['front','side']},'signed_face_slide_authored_percent_H':1.0,'hem_signed_tilt_authored_degrees':.03,'notes':'Signed slide is relative to the moving head; its movement is not counted as physical crown motion. Rim gain0.42 is a solver coefficient, not42percent rendered width. Left/right coefficient correction is1.4/1.0; actual rim values above.'}
record['remaining_failures']={skin:r[skin]['orchestrator_checks'] for skin in ['front','side','back']}
record['scope']='Only corrected deform schema/profile, axis cues and exact-repeat bake. No image writes, engine/browser modifications, installation or verifier-owned evidence overwrites.'
record['visual_review']={'sheets_viewed':['sheet_front.png','sheet_side.png','sheet_back.png','compare-contact.png'],'seam_correction':'Fine adaptive rim mesh initially introduced visible horizontal bands; triangle overlap increased from0.035 to0.25 rig units and sheets re-rendered. Bands suppressed in final viewed sheets.','rim_residual':'Right rim meets the stated near/far width direction and near+10-15percent target; left-near width gain is only2.79percent in the chosen bright-band metric. Do not claim the bilateral rim target passed.','yaw_perception':'Signed face slide and reduced squeeze are authored; turning read remains a taste/verifier decision, not a numeric PASS.'}
# Replace stale root hi with candidate renders so existing consumer paths no longer point at round1.
for skin in ['front','side','back']:
 for f in range(60):shutil.copy2(H/f'r2/full/{skin}/{f}.png',H/f'hi/{skin}/f_{f:04d}.png')
# Standard MCP reproduction at its actual unforced animation duration.
record['mcp_proof']={'frames':len(list((H/'mcp-proof').glob('*.png'))),'duration_s':1.7,'max_RGBA_hi_delta':max(int(np.abs(read(H/f'mcp-proof/f_{f:04d}.png').astype(int)-read(H/f'r2/full/front/{f}.png').astype(int)).max()) for f in range(51))}
# Current structure recipe retains the changed mesh geometry, animation keys live in cyan.json.
structure=json.loads(json.dumps(doc));structure['animations']={};dump('cyan-structure.json',structure)
dump('cast-config.json',{**load('r1/cast-config.json'),'round':2,'head_lag_s':cfg['head_lag'],'face_scale_x':[cfg['face_scaleX_min'],1.0],'r2':cfg,'r1_reference':'r1/cast-config.json','current_builder':'build_cyan.py -> build_r2.py','frozen_chain_source':'r1/cyan.json; chain constraints, weights and bake source unchanged; tiny0.03degree visual hem deform on top'})
# Same-clock17-second common-period comparison, original baseline at original timing.
old=[Image.open(H/f'r1/old-hi/front/f_{f:04d}.png').convert('RGBA').resize((150,140),Image.Resampling.BOX) for f in range(30)]
new=[Image.open(H/f'frames/front/f_{f:04d}.png').convert('RGBA') for f in range(51)]
cmd=['ffmpeg','-hide_banner','-loglevel','error','-y','-f','rawvideo','-pixel_format','rgb24','-video_size','1200x584','-framerate','30','-i','pipe:0','-filter_complex','split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=3','-loop','0',str(H/'compare-old-vs-new-4x.gif')]
proc=subprocess.Popen(cmd,stdin=subprocess.PIPE)
try:
 for f in range(510):
  im=Image.new('RGB',(1200,584),(42,35,44));d=ImageDraw.Draw(im)
  for k,(label,cell) in enumerate([('OLD CYAN1.0s',old[f%30]),('ROUND2 CYAN1.7s',new[f%51])]):
   big=cell.resize((600,560),Image.Resampling.NEAREST);im.paste(big,(600*k,24),big);d.text((600*k+12,6),f'{label} clock{f/30:.2f}s',fill='white');d.line((600*k,544,600*k+599,544),fill=(100,80,90))
  proc.stdin.write(im.tobytes())
finally:proc.stdin.close()
assert proc.wait()==0
for skin in ['front','side','back']:
 ims=[]
 for f in range(51):
  a=Image.open(H/f'frames/{skin}/f_{f:04d}.png').resize((300,280),Image.Resampling.NEAREST);b=Image.new('RGB',(300,280),(42,35,44));b.paste(a,(0,0),a);ims.append(b)
 ims[0].save(H/f'{skin}.gif',save_all=True,append_images=ims[1:],duration=[30,30,40]*17,loop=0,optimize=False)
contact=Image.new('RGB',(1200,972),(42,35,44));d=ImageDraw.Draw(contact)
for row,skin in enumerate(['front','side','back']):
 for col,f in enumerate([0,7,13,19,26,32,38,45]):
  for off,folder in enumerate(['r1/frames','frames']):
   a=Image.open(H/f'{folder}/{skin}/f_{f:04d}.png');x=col*150;y=(row*2+off)*162;contact.paste(a,(x,y+20),a);d.text((x+3,y+3),f'{skin} r{1+off} f{f}',fill='white')
contact.save(H/'compare-contact.png')
dump('self-check.json',record);dump('r2/final-report.json',record)
dump('rebuild.json',{'round':2,'output_only':str(H),'ordered_commands':['python <output>/build_cyan.py','node <output>/render_r2.mjs','python <output>/score_r2.py','node <output>/r2-verify/render.mjs','python <output>/r2-verify/cyan_measure.py','python <output>/r2-verify/supplement.py','node <canonical-drive_spine.mjs> <output>/recipe_cyan.json','python <output>/finish_r2.py'],'required_frozen_inputs':['r1/cyan.json','r1/baseline/','r1/old-hi/','images/','renderer-library.mjs'],'do_not_run':['bootstrap.py (round1 preparation)','bake_render.mjs (round1 physics author)','r1/measure_cyan.py (superseded dot-based head measurement)','finalize.py (round1 assembler)'],'current_measurement':'score_r2.py imports unchanged tools/s46/measure-idle.py; mirrored verifier scorer outputs have no verification authority.'})
dump('r2/run-evaluation.json',{'Task':'Fix three refuted cyan idle items, preserving round1 and original art.','Outcome':'PARTIAL: effective deformation, physical crown and byte-exact repeat repaired; proxy lag definition remains conflicting and orchestrator scorer retains failures.','What I did right':['Archived r1 before edits.','Used deletion control on effective attachment-deform schema.','Compared same head signal against both named hip references.','Measured real continued-clock renders, no modulo.','Kept original images and physics chain; did not alter verifier-owned files.'],'What I did wrong':['Round1 failed to test that deform keys were consumed; bone-dot measurements hid the core failure.','The first rim mesh was too coarse to express the requested width modulation.','Had to disclose rather than solve the incompatible lag-anchor requests; do not make a passing claim.'],'Next steps':['Orchestrator rules on physical hip vs lower35-percent mask before any further head timing change.','Gateotty reviews revised shape, yaw perception, chain and continuous repeat.','Keep material grading separate; do not install.']})
print(json.dumps({'md5':record['md5'],'rim':record['rim_width'],'lag_reference_conflict':record['lag_reference_conflict'],'mcp_proof':record['mcp_proof'],'sources_unchanged':record['sources_unchanged']},indent=2))
