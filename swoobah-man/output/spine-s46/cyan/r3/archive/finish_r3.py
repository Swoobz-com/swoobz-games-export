"""Finalize R3 deliverables and correction ledger. All writes stay in the cyan rig folder."""
from pathlib import Path
import json,hashlib,shutil,subprocess
import numpy as np
from PIL import Image,ImageDraw
H=Path(__file__).resolve().parent;V=H/'r3'
load=lambda p:json.loads((H/p).read_text(encoding='utf-8'))
def dump(p,v):(H/p).write_text(json.dumps(v,indent=2)+'\n',encoding='utf-8',newline='\n')
def read(p):return np.asarray(Image.open(p).convert('RGBA'))
def small(a):
 a=a.astype(float);w=a[:,:,3:]/255;av=w.reshape(140,4,150,4,1).mean((1,3));rgb=(a[:,:,:3]*w).reshape(140,4,150,4,3).mean((1,3))/np.maximum(av,1e-20);return np.concatenate([np.rint(rgb),np.rint(av*255)],2).clip(0,255).astype('uint8')
r=load('r3/measurements.json');checks=load('r3/check/measurements.json');cfg=load('r3/config.json');doc=load('cyan.json');old=load('cyan-r2.json')
report={'round':3,'authority':'SELF-CHECK ONLY; not a gateotty verdict','status':'Four forwarded repair measurements pass under ruled ground-anchored/subpixel definitions; exact on-disk orchestrator instrument still reports FAIL under different definitions.','md5':hashlib.md5((H/'cyan.json').read_bytes()).hexdigest(),'measurements':r,'render_adapter':load('r3/render-adapter.json'),'raster_controls':load('r3/raster-controls/result.json'),'copied_verifier_provenance':load('r3/check/copy-provenance.json')}
report['copied_verifier']={skin:{'bands':checks['skins'][skin]['bands'],'chain':checks['skins'][skin]['chains']['bottom35_composite'],'contour_step_pctH':checks['skins'][skin]['contour_max_step_pctH'],'face':checks['skins'][skin].get('face'),'exact_repeat_RGBA_max':max(x['max_RGBA'] for x in checks['skins'][skin]['repeat'].values()),'exact_repeat_PNG_bytes_equal':all(x['PNG_bytes_equal'] for x in checks['skins'][skin]['repeat'].values()),'independent_render_vs_maker_max_RGBA':checks['skins'][skin]['maker_render_delta_max'],'ground_px':checks['skins'][skin]['ground_alpha_gt0_max'],'IoU':checks['skins'][skin]['iou']} for skin in ['front','side','back']}
# Publish fixed coordinate conventions, not a geometry-only shorthand.
report['measurement_definitions']={'height':'450px at600x560 =112.5sourcepx =45boardpx; original setup alpha128 bbox','motion':'Body isolation alpha-weighted half-stroke/H, f0..50; hip y259:349 (38..58% H upward from WORLD ground520), head y40:175 (top30%), torso y175:259. Positive lag means follows hip.','chain':'Six alpha-weighted composite bands over visible-bottom35%, y332.5:490, fixed across frame0..50. First compared with body hip, others compared with previous band.','seam':'Premultiplied Rec709 absolute Laplacian; original S41 setup reference; highROI x230:370,y270:340; deliveredROI x57:93,y67:85; max overall51frames. Hough Canny5/15 threshold25 minLength35 maxGap4 absdy<=2 onhighROI.','rim':'Body isolation rows180:260,35highpx inward from each alpha128 edge; sourcewidth=sum alpha*clip((Lstar-60)/5,0,1)/4 averagedrows. Right nearf13; left nearf38; each normalized toitsownf0.','matte':'Maximum CIELAB Lstar on DELIVERED composite alpha>=250 excluding pixels touched by eye/pupil/eyelid/mouth isolation alpha>0, over51frames. Body+hem+highlight isolation measured separately, same max.','repeat':'103 persistent official runtime frames at30fps, four1/120updates/frame;52 pairs f vsf+51; no modulo reset.'}
# Independently confirm approved matte files preserve alpha and untouched source images are intact.
refs=set()
for sk in doc['skins']:
 for ats in sk['attachments'].values():
  for name,a in ats.items():refs.add(a.get('path',name)+'.png')
platechecks={}
for name in sorted(refs):
 a=read(H/'images'/name);b=read(H/'images-matte-v2'/name)
 platechecks[name]={'alpha_equal':bool(np.array_equal(a[:,:,3],b[:,:,3])),'original_md5':hashlib.md5((H/'images'/name).read_bytes()).hexdigest(),'matte_md5':hashlib.md5((H/'images-matte-v2'/name).read_bytes()).hexdigest()}
report['plate_checks']=platechecks;report['source_scope_unchanged']=all(hashlib.md5(Path(p).read_bytes()).hexdigest()==md5 for p,md5 in load('source-hashes.json').items())
# Bone source motion unchanged except the permitted top-coverage split; prove the cancellation.
root=doc['animations']['idle']['bones']['wave-root']['translatex'];h1=doc['animations']['idle']['bones']['hem-1']['translate'];o1=old['animations']['idle']['bones']['hem-1']['translate']
report['chain_provenance']={'mode':'Baked physical response, NOT live damping. Original six active-physics sources/bake and free-decay evidence archived under r1/.','max_first_link_world_x_cancellation_error_rig':max(abs(a['value']+b['x']-c['x']) for a,b,c in zip(root,h1,o1)),'hem2_to6_timelines_unchanged':all(doc['animations']['idle']['bones'][f'hem-{i}']==old['animations']['idle']['bones'][f'hem-{i}'] for i in range(2,7)),'primary_motion_bone_keys_unchanged':all(doc['animations']['idle']['bones'][n]==old['animations']['idle']['bones'][n] for n in old['animations']['idle']['bones'] if not n.startswith('hem-')),'top_coverage':'wave-root takes70percent of first physical link displacement; equal opposite local adjustment onhem1 preserves link1..6 worldmotion. Bottom body deform blends into that root, no geometric seam opening.'}
report['mcp_proof']={'server':'renderer-r3-server.mjs, output-local copy with single-pass body rasterizer','unforced_duration_frames':len(list((V/'mcp-proof').glob('*.png'))),'duration_s':1.7,'max_vs_persistent_side_RGBA':max(int(np.abs(read(V/f'mcp-proof/f_{f:04d}.png').astype(int)-read(V/f'full/side/{f}.png').astype(int)).max()) for f in range(51)),'stock_mcp_warning':'Unmodified MCP preview uses per-triangle anti-aliased clips and still shows shared-edge seams. Runtime skeleton/pose unchanged; source JSON is a standard shared-vertex Spine4.2 mesh. Use renderer-r3 adapter or a true single-pass Spine mesh renderer for seam-free images.'}
# Snapshot the CURRENT orchestrator algorithm so its residuals cannot be mistaken for omitted checks.
instrument=H.parents[2]/'tools/s46/measure-idle.py';text=instrument.read_text(encoding='utf-8')
report['orchestrator_instrument']={'path':str(instrument),'md5':hashlib.md5(instrument.read_bytes()).hexdigest(),'execution':'Unmodified measure(args) API with requested strip+rec-side.json+chain-bands6; no formula changes; JSON outputs r3/orchestrator-<skin>.json. Markdown output suppressed by worker report-file instruction.','observed_source_contract':{'floating_silhouette_anchor':'silhouette_ground_row = float(max(_bbox(mask)[3]' in text,'binary_boundary_points':'_binary_boundary_points' in text,'default_hip_band_38_58':'DEFAULT_HIP_BAND_PERCENT = (38.0, 58.0)' in text},'reported_side':r['side']['orchestrator'],'residual':'On disk the scorer still anchors landmarks to silhouette bottom and uses binary contour pixels. It reports sidehead lag88.67ms and0.884956% binary boundary (one sourcepixel). Copied ground-anchored/subpixel verifier measures102.78ms and0.448509%. Do not silently rewrite thresholds, retime head, or claim this raw CLI/API is green.'}
report['round2_corrections']=[{'claim':'torso stripes suppressed','status':'WITHDRAWN','correction':'Round2 delivered torso Laplacianmax4.040xS41; visible horizontal bands survived. Round3 uses shared vertices with0inflation and true single-pass body sampling; same-art deliveredmax1.0575x isolates the mesh fix from matte grading.'},{'claim':'six attachment-local bands cover bottom35','status':'WITHDRAWN','correction':'Round2 literalbottom35 hadfive independent tracks. Round3 extends top-root response into lowerbody and measures six inthat exactregion.'},{'claim':'left rim target remains partial','status':'REPAIRED','correction':'Left centered stretch, not outward translation, gives12.24%matte near-widening atf38; right11.23%atf13.'}]
# Replace root delivery paths, preserving all archived rounds.
for skin in ['front','side','back']:
 for f in range(60):shutil.copy2(V/f'full/{skin}/{f}.png',H/f'hi/{skin}/f_{f:04d}.png')
 original_side=H/'images-original/side';original_side.mkdir(exist_ok=True,parents=True)
 for f in range(51):Image.fromarray(small(read(V/f'images-original/full-side/{f}.png'))).save(original_side/f'f_{f:04d}.png')
records=load('sheets.json')
for rec in records.values():rec.update(images_dir='images-matte-v2',renderer='renderer-r3 single-pass body mesh',round=3)
dump('sheets.json',records)
structure=json.loads(json.dumps(doc));structure['animations']={};dump('cyan-structure.json',structure)
dump('cast-config.json',{**load('r2/archive/cast-config.json'),'round':3,'r3':cfg,'current_builder':'build_cyan.py ->build_r3.py','current_renderer':'render_r3.mjs ->renderer-r3-library.mjs','images':'images-matte-v2'})
# One reusable same-clock GIF writer; quantization tocentiseconds is aGIF limitation.
def gif(name,left,right,count,leftname,rightname):
 cmd=['ffmpeg','-hide_banner','-loglevel','error','-y','-f','rawvideo','-pixel_format','rgb24','-video_size','1200x584','-framerate','30','-i','pipe:0','-filter_complex','split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=3','-loop','0',str(H/name)]
 proc=subprocess.Popen(cmd,stdin=subprocess.PIPE)
 try:
  for f in range(count):
   im=Image.new('RGB',(1200,584),(42,35,44));draw=ImageDraw.Draw(im)
   for col,(label,cells) in enumerate([(leftname,left),(rightname,right)]):
    a=cells[f%len(cells)].resize((600,560),Image.Resampling.NEAREST);im.paste(a,(col*600,24),a);draw.text((col*600+10,6),f'{label} clock{f/30:.2f}s',fill='white');draw.line((col*600,544,col*600+599,544),fill=(100,80,90))
   proc.stdin.write(im.tobytes())
 finally:proc.stdin.close()
 assert proc.wait()==0
new={s:[Image.open(H/f'frames/{s}/f_{f:04d}.png').convert('RGBA') for f in range(51)] for s in ['front','side','back']}
oldcells=[Image.open(H/f'r1/old-hi/front/f_{f:04d}.png').convert('RGBA').resize((150,140),Image.Resampling.BOX) for f in range(30)]
orig=[Image.open(H/f'images-original/side/f_{f:04d}.png').convert('RGBA') for f in range(51)]
gif('compare-old-vs-new-4x.gif',oldcells,new['front'],510,'OLD S41 1.0s','R3 MATTE 1.7s')
gif('compare-original-vs-matte-side-4x.gif',orig,new['side'],51,'R3 ORIGINAL IMAGES','R3 APPROVED MATTE')
for skin,cells in new.items():
 fs=[]
 for a in cells:
  a=a.resize((300,280),Image.Resampling.NEAREST);im=Image.new('RGB',(300,280),(42,35,44));im.paste(a,(0,0),a);fs.append(im)
 fs[0].save(H/f'{skin}.gif',save_all=True,append_images=fs[1:],duration=[30,30,40]*17,loop=0,optimize=False)
contact=Image.new('RGB',(1200,972),(42,35,44));draw=ImageDraw.Draw(contact)
for row,skin in enumerate(['front','side','back']):
 for col,f in enumerate([0,7,13,19,26,32,38,45]):
  for off,a in enumerate([Image.open(H/f'r2/archive/frames/{skin}/f_{f:04d}.png'),new[skin][f]]):
   x=col*150;y=(row*2+off)*162;contact.paste(a,(x,y+20),a);draw.text((x+3,y+3),f'{skin} r{2+off} f{f}',fill='white')
contact.save(H/'compare-contact.png')
report['visual_review']={'files_viewed':['sheet_front.png','sheet_side.png','sheet_back.png','compare-contact.png'],'note':'Viewed final three complete51-cell sheets and r2/r3 comparison. The conspicuous horizontal torso stripes are absent in these delivered-size views; approved matte sheen replaces white hot spots. Numerical seam and alpha controls remain necessary; visual review is not gateotty approval.'}
dump('r3/final-report.json',report);dump('self-check.json',report)
dump('rebuild.json',{'round':3,'output_only':str(H),'commands':['python <output>/prepare_renderer_r3.py','python <output>/build_cyan.py','python <output>/prepare_checks_r3.py','node <output>/test_renderer_r3.mjs','node <output>/render_r3.mjs','python <output>/measure_cyan.py','node <output>/r3/check/render.mjs','python <output>/r3/check/cyan_r2_measure.py','SPINE_MCP_PATH=<output>/renderer-r3-server.mjs node <canonical-drive_spine.mjs> <output>/recipe_cyan.json','python <output>/finish_r3.py'],'do_not_run':['round1 orround2 build/render/finish entrypoints without their archived context'],'frozen_inputs':['cyan-r2.json','images/','images-matte-v2/','source/cyan.json','renderer-library.mjs','r1/old-hi/','r2/archive/frames/'],'measurement_policy':'Run unchanged current orchestrator; report explicit on-disk anchor/contour mismatch if present.'})
dump('r3/run-evaluation.json',{'Task':'Fix four refuted cyanidle items only.','Outcome':'PARTIAL pendinggateotty: seam/rim/chain/matte self-checks pass; exact on-disk orchestrator still FAILs dueanchor/binaryboundary definitions.','What I did right':['Archived r2andcheckedMD5beforetouchingcandidate.','Measuredseamswithsameoriginalartbeforematte.','Provedsingle-passalpha128uniformanddiagonal-invariant; stockclip adversecontrolalpha112.','PreservedofficialSpineposingandbakedlinkworldmotion; extendedtopcoveragewithoutseamopening.','Confirmedmattealphaidentityandscoredactualdeliveredcompositewithfaceexclusion.'],'What I did wrong':['Round2lookingaloneunderestimatedmeshstripes.','Initialleftwarptranslatedbrightbandoutofthewidthwindow; a centeredstretchwasneeded.','InitialsharedverticesstillusedpertriangleAAandfailed;rendererprimitivewastherootcause.','On-diskorchestratorcontractdoesnotmatchforwardedruling;cannotclaimgreen.'],'Next steps':['Gateottyindependentlychecksnewshared-meshrasterizerandfixedcoordinateinstruments.','Orchestratorreconcilesfloating-bottomvsworld-groundandbinaryvssubpixeldefinitionswithoutretimingpassingmotion.','InstallnothinguntilapprovalandS45green.']})
print(json.dumps({'md5':report['md5'],'rims_matte':r['side']['rim_matte'],'seams_original':r['side']['seams_original'],'mcp':report['mcp_proof'],'source_unchanged':report['source_scope_unchanged'],'all_plate_alpha_equal':all(x['alpha_equal'] for x in platechecks.values())},indent=2))
