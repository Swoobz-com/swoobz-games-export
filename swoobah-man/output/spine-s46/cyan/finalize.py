"""Output-local evidence and same-clock GIF assembly. Does not run gateotty.
Run after measure_cyan.py and the standard MCP proof recipe.
"""
from pathlib import Path
import json, math, subprocess, hashlib
import numpy as np
from PIL import Image, ImageDraw
HERE=Path(__file__).resolve().parent
load=lambda p:json.loads((HERE/p).read_text())
def dump(p,v):(HERE/p).write_text(json.dumps(v,indent=2)+'\n',encoding='utf-8',newline='\n')
def Lstar(a):
 rgb=a[:,:,:3].astype(float)/255;c=np.where(rgb<=.04045,rgb/12.92,((rgb+.055)/1.055)**2.4);Y=c@np.array([.2126729,.7151522,.072175]);return 116*np.where(Y>(6/29)**3,np.cbrt(Y),Y/(3*(6/29)**2)+4/29)-16
report=load('self-check.json');cfg=load('cast-config.json');doc=load('cyan.json');bake=load('physics-bake.json')
# Standard server's camera anchor produces the same fixed camera as the adapter.
diffs=[]
for f in range(51):
 a=np.asarray(Image.open(HERE/'mcp-proof'/f'f_{f:04d}.png')).astype(int)
 b=np.asarray(Image.open(HERE/'hi/front'/f'f_{f:04d}.png')).astype(int)
 diffs.append({'frame':f,'max_RGBA_delta':int(np.abs(a-b).max()),'changed_pixels':int(np.any(a!=b,axis=2).sum())})
report['mcp_reproduction']={'window':'front 51 frames, 600x560 RGBA; standard MCP vs output-local adapter','max_RGBA_delta':max(d['max_RGBA_delta'] for d in diffs),'changed_pixels_max_frame':max(d['changed_pixels'] for d in diffs),'unforced_sequence_frame_count':len(list((HERE/'mcp-proof').glob('*.png'))),'summary_duration_s':1.7,'frame_diffs':diffs}
report['original_matte_setup']={}
for skin in ['front','side','back']:
 a=np.asarray(Image.open(HERE/'baseline'/f'matte-{skin}-hi.png'));L=Lstar(a);mask=a[:,:,3]>=250
 report['original_matte_setup'][skin]={'layer':'body + bottom-wave + highlight, eyes/mouth/lids excluded; unchanged original setup at 4x source resolution','Lstar_max':float(L[mask].max()),'pixels_above_Lstar85':int(np.count_nonzero(mask&(L>85))),'opaque_pixels':int(mask.sum())}
report['physics_settling']={'warmup_cycles':20,'solver_dt_s':bake['dt'],'terminal_bake_key_equals_first':True,'max_unclosed_solver_cycle_error_rig':max(abs(v['world_dx']) for v in bake['closure'].values()),'closure_error_policy':'Terminal baked key forced to initial value; residual is under 0.023 percent of 90-rig-unit figure height.'}
report['axis']={'status':'PARTIAL: face compression and edge texture asymmetry authored; not calibrated as a physical yaw angle','face_scaleX_key_range':[min(k['value'] for k in doc['animations']['idle']['bones']['face']['scalex']),max(k['value'] for k in doc['animations']['idle']['bones']['face']['scalex'])],'face_curve':'0.975 + 0.025*cos(2*pi*t/1.7)','rim_curve':'0.4 rig * sin(2*pi*t/1.7) * sin(pi*u) * exp(-10*min(u,1-u)) * q; texture warp, no colour/alpha changes','warm_lava_facing_rim_width_measured':False}
report['delivery_notes']=['Three views; empty default skin is inherited, not a fourth view. No glow/runes/FX: rune-punch check not applicable; source metadata is parts.json, no meta.json supplied.',
 'Physical source cyan-physics.json has active Spine 4.2 constraints. cyan.json carries the measured settled bake and constraints at mix=0 to prevent double simulation.',
 'Source body region converted to deform mesh. Hip-to-torso-to-head lateral motion interpolates vertically. Original hem UVs/triangles retained with depth-chain weights and pinned top seam.',
 '60 diagnostic frames cover 2.0 s at 30fps: evaluate loop phases modulo 51. This avoids float-accumulation differences across exact cycle repeats. They are not a 60fps sequence.',
 'Back head measurement is a diagnostic head-controller proxy (no face is visible in back); top body deform follows that target. Rendered eye/crown feature tracking remains gateotty work.',
 'Setup-vs-old silhouette IoU is a setup-only identity check, not an animated-frame IoU >=.98 claim.',
 'Body material is a declared FAIL, fixed art has Lstar above 85. No plate edits, material clamp, colour keys or scene-light additions.',
 'Source _build.py is preserved verbatim for audit and must not be executed: it contains old output paths. Rebuild only with the output-local entry points listed in rebuild.json.',
 'BUILD-LOG.md not created because the worker developer instructions prohibit report markdown files. Machine-readable measurements and build records are in self-check.json, cast-config.json and physics-bake.json.',
 'No installation, engine edits, browser capture, verifier execution, atlas packing or cast batching. Reference video not used; numerical brief governs.']
# Common clock: LCM(30 old cells,51 new cells)=510 frames=17 seconds. No old-loop seam cheat.
old=[];new=[]
for f in range(30):
 a=Image.open(HERE/'old-hi/front'/f'f_{f:04d}.png').convert('RGBA');old.append(a.resize((150,140),Image.Resampling.BOX))
for f in range(51):new.append(Image.open(HERE/'frames/front'/f'f_{f:04d}.png').convert('RGBA'))
cmd=['ffmpeg','-hide_banner','-loglevel','error','-y','-f','rawvideo','-pixel_format','rgb24','-video_size','1200x584','-framerate','30','-i','pipe:0','-filter_complex','split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=3','-loop','0',str(HERE/'compare-old-vs-new-4x.gif')]
proc=subprocess.Popen(cmd,stdin=subprocess.PIPE)
try:
 for f in range(510):
  im=Image.new('RGB',(1200,584),(42,35,44));draw=ImageDraw.Draw(im)
  for k,(label,cell) in enumerate([('OLD CYAN / 1.0 s loop',old[f%30]),('NEW CYAN / 1.7 s loop',new[f%51])]):
   big=cell.resize((600,560),Image.Resampling.NEAREST);im.paste(big,(k*600,24),big);draw.text((k*600+14,7),f'{label} / clock {f/30:.2f} s',fill='white');draw.line((k*600,544,k*600+599,544),fill=(110,85,90))
  proc.stdin.write(im.tobytes())
finally:proc.stdin.close()
assert proc.wait()==0
for skin in ['front','side','back']:
 frames=[]
 for f in range(51):
  a=Image.open(HERE/'frames'/skin/f'f_{f:04d}.png');im=Image.new('RGB',(300,280),(42,35,44));a=a.resize((300,280),Image.Resampling.NEAREST);im.paste(a,(0,0),a);frames.append(im)
 frames[0].save(HERE/f'{skin}.gif',save_all=True,append_images=frames[1:],duration=[30,30,40]*17,loop=0,optimize=False)
report['comparison_gif']={'size_px':[1200,584],'scale':'4x 150x140 source cell; 10x board pixels','frames':510,'duration_s':17,'same_clock':True,'old_loop_s':1,'new_loop_s':1.7,'centisecond_quantization':'GIF cannot encode exact 33.333ms; 30/40ms durations average 30fps'}
report['visual_review']={'viewed':['sheet_front.png','sheet_side.png','sheet_back.png','compare-contact.png'],'notes':'Identity and clear ground retained; lateral motion is small by the requested amplitude. Glossy baked speculars remain visible. No claim of reference equivalence or approved taste.'}
dump('self-check.json',report)
dump('rebuild.json',{'working_directory_independent':True,'requirements':['python with Pillow, numpy, scipy','node','ffmpeg','installed Spine MCP bundle at path in bootstrap.py'], 'ordered_commands':['python <output>/bootstrap.py','node <output>/bake_render.mjs baseline','python <output>/build_cyan.py','node <output>/bake_render.mjs','python <output>/measure_cyan.py','node C:/Users/Erstr/OneDrive/Bureaublad/asset generation test/vespertine/rig/drive_spine.mjs <output>/recipe_cyan.json','python <output>/finalize.py'],'output':'This folder only; do not run archived source/_build.py'})
dump('run-evaluation.json',{'Task':'Build cyan idle only into a new folder using an existing approved Spine rig.', 'Outcome':'PARTIAL: motion and sheet numbers meet measured targets; fixed art fails matte Lstar and axis/lava-rim equivalence remains unverified.', 'What I did right':['Ran two-frame smoke recipe first.','Used actual official Spine solver with active constraints then baked settled motion.','Proved exporter pixels against standard MCP unforced-duration render.','Preserved source checksums, left engine and browser untouched.','Scored matte on an eyes-excluded isolation and disclosed failure.'], 'What I did wrong':['Read oversized memory pages before narrowing and ran an unnecessarily broad path search.','First landmark markers overlapped; fixed to separate diagnostic rows.','First comparison GIF closed after 1.7s, which cut the old 1s cycle; replaced with the 17s common period.','Could not satisfy matte on immutable approved artwork; should have priced that conflict before authoring.'], 'Next steps':['Gateotty independently re-renders/scorers.','Tim decides material conflict without changing approved art silently.','Judge rim asymmetry and face yaw perceptually; no measured +/-4deg claim.','Install only after S45 approval; then browser/performance work by its owner.']})
print(json.dumps({'mcp':report['mcp_reproduction']['max_RGBA_delta'],'source_setup_matte':report['original_matte_setup']['front'],'decay':report['physics_free_decay'],'md5':report['provenance']['md5_cyan_json']},indent=2))
