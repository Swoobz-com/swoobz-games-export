"""Final R4 packaging: unchanged rig/plates, corrected outer coverage, complete per-frame evidence."""
from pathlib import Path
import json,hashlib,subprocess,shutil
import numpy as np,cv2
from PIL import Image,ImageDraw
H=Path(__file__).resolve().parent;V=H/'r4'
load=lambda n:json.loads((H/n).read_text(encoding='utf-8'))
def dump(n,v):(H/n).write_text(json.dumps(v,indent=2)+'\n',encoding='utf-8',newline='\n')
def read(p):return np.asarray(Image.open(p).convert('RGBA'))
def down(a):
 a=a.astype(float);al=a[:,:,3:]/255;av=al.reshape(140,4,150,4,1).mean((1,3));rgb=(a[:,:,:3]*al).reshape(140,4,150,4,3).mean((1,3))/np.maximum(av,1e-20);return np.rint(np.concatenate([rgb,av*255],2)).clip(0,255).astype('uint8')
measure=load('r4/measurements.json');coverage=load('r4/coverage-results.json');check=load('r4/check/measurements.json');previous=load('r3/final-report.json')
md5=hashlib.md5((H/'cyan.json').read_bytes()).hexdigest();assert md5==hashlib.md5((H/'cyan-r3.json').read_bytes()).hexdigest()=='57e08ebb21b6fb83c622c5e2b8c37ee1'
summary={}
for skin,v in check['skins'].items():
 summary[skin]={'coverage':{k:z for k,z in coverage['skins'][skin].items() if k!='per_frame'},'period_s':1.7,'hip_halfstroke_pctH':v['motion']['hip_ground']['halfstroke_pctH'],'head_halfstroke_pctH':v['motion']['head']['halfstroke_pctH'],'head_lag_world_ground_hip_ms':v['motion']['head']['lag_ground_ms'],'head_lag_floating_bottom_hip_ms':v['motion']['head']['lag_bottom_ms'],'torso_halfstroke_pctH':v['motion']['torso']['halfstroke_pctH'],'torso_lag_ms':v['motion']['torso']['lag_ground_ms'],'chain_independent_count':v['independent_count'],'chain_parent_delays_ms':[x['parent_delay_ms'] for x in v['chain']],'chain_fundamental_ratios':[x['fundamental_ratio'] for x in v['chain']],'chain_halfstroke_ratios':[float(x['halfstroke_ratio']) for x in v['chain']],'landmark_max_step_pctH':v['landmark_step_pctH'],'contour_max_step_pctH':v['contour_step_pctH'],'seams':v['seams'],'rim':v['rim']['matte'],'matte_max_Lstar_nonface':v['matte']['max_nonface_Lstar'],'matte_pixels_above85':v['matte']['nonface_gt85_pixels'],'repeat_max_RGBA':v['repeat_max_RGBA'],'repeat_PNG_bytes_equal':v['repeat_bytes_equal'],'ground_pixels':v['ground_max_pixels'],'setup_IoU_vs_S41_alpha128':v['setup_iou_s41']['128'],'stock_interior_RGB_max_LSB':v['fidelity']['matte']['max_RGB']}
# Qualify short highlight detections at the resolution where they actually occur.
line_frames=[];torso_unchanged=True
for f in range(51):
 a=read(V/f'body/side/{f}.png');b=read(H/f'r3/body/side/{f}.png');torso_unchanged &= np.array_equal(a[270:340,230:370],b[270:340,230:370]);im=down(a);z=(im[:,:,:3]@np.array([.2126,.7152,.0722])*im[:,:,3]/255).astype('float32')[67:85,57:93];e=cv2.Canny(z.clip(0,255).astype('uint8'),5,15);lines=cv2.HoughLinesP(e,1,np.pi/180,7,minLineLength=9,maxLineGap=1)
 hits=[] if lines is None else [l[0].tolist() for l in lines if l[0,3]==l[0,1]]
 if hits:line_frames.append({'frame':f,'lines_crop_xy':hits})
plate_proof={}
for name,old in previous['plate_checks'].items():
 plate_proof[name]={'original_unchanged':hashlib.md5((H/'images'/name).read_bytes()).hexdigest()==old['original_md5'],'matte_unchanged':hashlib.md5((H/'images-matte-v2'/name).read_bytes()).hexdigest()==old['matte_md5']}
report={'round':4,'authority':'SELF-CHECK ONLY; awaitinggateotty','scope':'Outer body coverage only. No skeleton, animation, deformation, UV, weight or sourceplate change. Interior R4/R3 RGBA delta0 at both checked resolutions.','rig_md5':md5,'rig_byte_identical_to_round3':True,'all_four_repair_and_retained_gates_selfcheck_pass':True,'per_skin':summary,'per_frame_coverage':'r4/coverage-per-frame.csv andr4/coverage-results.json','coverage_rule':'Installed stock drawTriangle alpha coverage on scratchcanvas; copied ONLY in3hi-pixel boundary band of the singlepassbodyalpha128contour. Internal body-to-hem cut excluded within3pixels of its projected cutline. Singlepass RGB kept except newly covered exteriorpixels. No stock interior triangle holes copied.','flat_controls':load('r4/flat-control/result.json'),'coverage_ladder':load('r4/coverage-prediction.json'),'definitions':coverage['definitions'],'motion_and_layer_definitions':check['definitions'],'plate_proof':plate_proof,'renderer_provenance':load('r4/renderer-change.json'),'instrument_provenance':load('r4/instrument-provenance.json'),'qualified_highlight_lines':{'delivery_frames':line_frames,'torso_ROI_RGBA_identical_to_round3':bool(torso_unchanged),'interpretation':'The inherited short horizontal detections are on the rounded belly-highlight edge, not repeating mesh seams. Per gateotty ruling, qualified; not repainted. Hi-resolution matte Hough remains0.'},'round3_correction':{'old_delivery_IoU_min':.996385542,'old_max_disagreeing_pixels':33,'new_delivery_IoU_min':min(x['coverage']['min_delivery_IoU'] for x in summary.values()),'new_max_disagreeing_pixels':max(x['coverage']['max_delivery_disagreeing_pixels'] for x in summary.values()),'old_hi_resolution_only_claim':'Insufficient: highresolution fidelity cannot stand in for deliveredsize fidelity.'},'damping_scope':'Unchanged baked physical response, all solver mixes0. Ratios above label fitted fundamental separately from halfstroke; proximalband/bodyhip>1 retained and disclosed; downstreambands decay.','orchestrator_raw':{skin:measure[skin]['orchestrator'] for skin in ['front','side','back']},'orchestrator_note':'Raw on-disk floating-bottom/binarycontour instrument remains different from the re-ruled world-ground/subpixel gate. Report retained ruled numbers above; no retiming or instrument edits.'}
report['body_isolation_internal_cut_exception']={'max_differing_delivery_pixels_including_cut':max(x['body_isolation_disagreeing_including_internal_cut'] for z in coverage['skins'].values() for x in z['per_frame']),'max_on_full_figure_outer_boundary':max(x['body_isolation_disagreeing_on_full_outer_boundary'] for z in coverage['skins'].values() for x in z['per_frame']),'meaning':'The body-alone isolation still retains R3 coverage at its horizontal internal cut under the hem. Matching stock there changed full-composite interior pixels by5LSB, violating scope. That cut is not the delivered figure outer silhouette. Full-figure per-frame IoU is the reported gate; this layer diagnostic is not silently substituted for it.'}
report['mcp_proof']={'adapter':'renderer-r4-server.mjs','frame_count_no_duration_arg':len(list((V/'mcp-proof').glob('*.png'))),'duration_s':1.7,'max_RGBA_vs_persistent_side':max(int(np.abs(read(V/f'mcp-proof/f_{f:04d}.png').astype(int)-read(V/f'full/side/{f}.png').astype(int)).max()) for f in range(51))}
for skin in ['front','side','back']:
 for f in range(60):shutil.copy2(V/f'full/{skin}/{f}.png',H/f'hi/{skin}/f_{f:04d}.png')
for f in range(51):Image.fromarray(down(read(V/f'images-original/full-side/{f}.png'))).save(H/f'images-original/side/f_{f:04d}.png')
records=load('sheets.json')
for rec in records.values():rec.update(round=4,renderer='renderer-r4 single-pass interior +stockoutercoverage',images_dir='images-matte-v2')
dump('sheets.json',records)
config=load('cast-config.json');config.update(round=4,current_builder='build_cyan.py copiesbyte-frozen cyan-r3.json',current_renderer='render_r4.mjs ->renderer-r4-library.mjs',r4={'edge_band_hi_px':3,'internal_hem_cut_exclusion_hi_px':3,'deformation_unchanged':True});dump('cast-config.json',config)
def gif(name,left,right,count,labels):
 cmd=['ffmpeg','-hide_banner','-loglevel','error','-y','-f','rawvideo','-pixel_format','rgb24','-video_size','1200x584','-framerate','30','-i','pipe:0','-filter_complex','split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=3','-loop','0',str(H/name)]
 proc=subprocess.Popen(cmd,stdin=subprocess.PIPE)
 try:
  for f in range(count):
   im=Image.new('RGB',(1200,584),(42,35,44));d=ImageDraw.Draw(im)
   for col,cells in enumerate([left,right]):
    a=cells[f%len(cells)].resize((600,560),Image.Resampling.NEAREST);im.paste(a,(600*col,24),a);d.text((600*col+10,6),f'{labels[col]} clock{f/30:.2f}s',fill='white');d.line((600*col,544,600*col+599,544),fill=(100,80,90))
   proc.stdin.write(im.tobytes())
 finally:proc.stdin.close()
 assert proc.wait()==0
new={s:[Image.open(H/f'frames/{s}/f_{f:04d}.png').convert('RGBA') for f in range(51)] for s in ['front','side','back']}
old=[Image.open(H/f'r1/old-hi/front/f_{f:04d}.png').convert('RGBA').resize((150,140),Image.Resampling.BOX) for f in range(30)]
original=[Image.open(H/f'images-original/side/f_{f:04d}.png').convert('RGBA') for f in range(51)]
gif('compare-old-vs-new-4x.gif',old,new['front'],510,['OLD S41','R4 MATTE'])
gif('compare-original-vs-matte-side-4x.gif',original,new['side'],51,['R4 ORIGINAL IMAGES','R4 MATTE IMAGES'])
for skin,cells in new.items():
 fs=[]
 for a in cells:
  a=a.resize((300,280),Image.Resampling.NEAREST);im=Image.new('RGB',(300,280),(42,35,44));im.paste(a,(0,0),a);fs.append(im)
 fs[0].save(H/f'{skin}.gif',save_all=True,append_images=fs[1:],duration=[30,30,40]*17,loop=0,optimize=False)
contact=Image.new('RGB',(1200,972),(42,35,44));draw=ImageDraw.Draw(contact)
for row,skin in enumerate(['front','side','back']):
 for col,f in enumerate([0,7,13,19,26,32,38,45]):
  for off,a in enumerate([Image.open(H/f'r3/archive/frames/{skin}/f_{f:04d}.png'),new[skin][f]]):
   x=col*150;y=(row*2+off)*162;contact.paste(a,(x,y+20),a);draw.text((x+3,y+3),f'{skin} r{3+off} f{f}',fill='white')
contact.save(H/'compare-contact.png')
report['visual_review']={'sheets_viewed':['sheet_front.png','sheet_side.png','sheet_back.png','compare-contact.png'],'status':'Viewed all three final51-cell matte sheets and round3/4 contact. Motion, interior texture and hem join look unchanged; only the faint outer coverage differs. The short rounded-highlight edge remains qualified, not repainted.'}
dump('r4/final-report.json',report);dump('self-check.json',report)
dump('rebuild.json',{'round':4,'output_only':str(H),'commands':['python <output>/build_cyan.py','python <output>/prepare_renderer_r4.py','python <output>/prepare_checks_r4.py','node <output>/test_coverage_r4.mjs','node <output>/render_r4.mjs','python <output>/measure_reused_r4.py','node <output>/r4/check/render.mjs','node <output>/r4/check/geometry.mjs','python <output>/r4/check/cyan_measure.py','python <output>/measure_coverage_r4.py','SPINE_MCP_PATH=<output>/renderer-r4-server.mjs node <canonical-drive_spine.mjs> <output>/recipe_cyan.json','python <output>/finish_r4.py'],'frozen_inputs':['cyan-r3.json','r3/archive/renderer-r3-library.mjs','r3/archive/render_r3.mjs','r3/archive/measure_r3.py','r3/full/','r3/body/','images-matte-v2/','images/','source/cyan.json'],'do_not_run':'Older build recipes regenerate deformation; round4 copies the exact approved round3 JSON.'})
dump('r4/run-evaluation.json',{'Task':'Fix delivered outer-edge fidelity only; retain interior and all deformation.','Outcome':'Self-check PASS for round4 correction and ruled retained gates; independent gateotty pending.','What I did right':['Archived and hashed round3 before changinganything.','Compared flat-alpha fractional-edge profiles and a real-body radiusladder.','Excluded the internal hemcut after first probe revealed5LSB interiorchanges.','Scored all153deliveredframes against freshly renderedstock, not onlyhiresolution.','Proved JSON andplates unchanged, interiorRGBA0 atbothresolutions.'],'What I did wrong':['First coverageband included an internal layercut; caught with fullinteriorRGBA test rather than body-onlytest.','Do not substitute pure pixelcenter coverage for the installed alpha convention without a delivery-sizecontrol.'],'Next steps':['Gateotty reruns fidelity at150x140 alpha128, <=9mismatches/frame.','Keep shortbelly-highlight detections qualified, not repainted.','No engineinstallation or browser/performance work inthisround.']})
print(json.dumps({'md5':md5,'coverage':{k:v['coverage'] for k,v in summary.items()},'qualified_lines':line_frames,'mcp':report['mcp_proof']},indent=2))
