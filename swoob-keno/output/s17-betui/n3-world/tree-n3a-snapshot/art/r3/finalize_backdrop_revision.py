"""Update only backdrop manifest entries, append generation history, make viewed montage."""
from pathlib import Path
import sys,json,hashlib,shutil
sys.dont_write_bytecode=True
import numpy as np
from PIL import Image,ImageDraw,ImageFont
R=Path(__file__).resolve().parent;V=R/'backdrop/revision-20260919'
sys.path.insert(0,str(R))
import backdrop_revision_prompts as P
N=json.loads((V/'numbers.json').read_text());T=json.loads((V/'transforms.json').read_text())
G=json.loads((V/'live-geometry.json').read_text())
J=json.loads((V/'jev-final-answer.json').read_text())
KEEP=json.loads((V/'keep-hashes.json').read_text())
CHANGED=[p for p,h in KEEP.items() if hashlib.sha256((R/p).read_bytes()).hexdigest()!=h]
assert not CHANGED,CHANGED

def entry(p):
 im=Image.open(p);return {'file':str(p.relative_to(R)).replace('\\','/'),'size':im.size,'mode':im.mode,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()}

# Re-measure raw candidates on the actual target windows, before any corrections.
for gen in P.GENERATIONS:
 key='phone' if gen['id'].startswith('phone') else 'desktop';tr=T[key]
 im=Image.open(V/gen['file']).convert('RGB');w,h=im.size;vw,vh=tr['view'];s=max(vw/w,vh/h);ww,hh=vw/s,vh/s
 ox,oy=(w-ww)/2,(h-hh)/2
 im=im.transform(tuple(tr['view']),Image.Transform.EXTENT,(ox,oy,ox+ww,oy+hh),Image.Resampling.BICUBIC)
 a=np.array(im).astype(float);l=a@np.array([.2126,.7152,.0722]);x,y,z,t=tr['raft_view'];b=l[y:t,x:z];outside=np.ones(l.shape,bool);outside[y:t,x:z]=False
 gen['raw_default_cover_measurement']={'layer':'ungraded generated backdrop','window_view':[x,y,z,t],'mean_L':float(b.mean()),'max_L':float(b.max()),'std_L':float(b.std()),'outer_mean_L':float(l[outside].mean()),'all_raft_numbers_pass':bool(80<=b.mean()<=115 and b.max()<=160 and b.std()<=28)}
 gen['shipped_measurement_file']='numbers.json';gen['returned_seed']='not returned by fal; requested seed recorded'
(V/'generation-ledger.json').write_text(json.dumps(P.GENERATIONS,indent=2))

# The old manifest is retained in full. KEEP-class sections remain JSON-identical.
m=json.loads((R/'manifest.json').read_text())
m['date']='2026-09-19';m['spend_usd']=2.40;m['generations']=13
m['backdrop']=[{**entry(R/'backdrop'/f'{k}.png'),'key':k,**T[k],'gate_status':'PARTIAL','native_source_dir':'backdrop/revision-20260919'} for k in ['desktop','phone']]
m['assembled']=[{**entry(V/(k+'-live-composite.png')),'state':'idle','layer_order':'new backdrop below fresh live cells/chrome; page ground removed only; no boats or old gun base'} for k in ['desktop','phone']]
m['composite_gates']={k:{'backdrop_only':N[k],'independent_art_gate':'NOT RUN'} for k in N}
for k in ['desktop','phone']:
 m['frames'][k]['band']=T[k]['raft_view'];m['frames'][k]['band_definition']='amended raft rectangle, NOT former one-cell water dilation';m['frames'][k]['live_css_board']=G[k]['board'];m['frames'][k]['live_dpr']=G[k]['dpr']
m['backdrop_revision_20260919']={
 'status':'PARTIAL','scope':'ONLY two backdrop plates, their processing/evidence and pack manifest/montage/log; no game-file changes',
 'style_lock_verbatim':P.STYLE_LOCK,'generations_this_round':3,'cost_this_round_usd':.90,'prior_r3_cost_usd':1.50,'cumulative_r3_cost_usd':2.40,'remaining_under_8_cap_usd':5.60,
 'pricing_evidence':'backdrop/revision-20260919/pricing-evidence.json','generation_ledger':'backdrop/revision-20260919/generation-ledger.json',
 'aspect_resolution':'Native 16:9/9:16 requests returned 5504x3072/3072x5504. Canonical shipped files deliberately follow the explicit pre-crop-to-VIEW instruction: 2880x1800 and 1623x3603. They are NOT native aspect ratios. Source masters retained, no invented upscale.',
 'geometry':'geom.detected_cells used with freshly detected screenshot pitch; fresh DOM measured additionally. Desktop raft follows fresh DOM half-cell dilation. Phone preserves explicit 5.7%-71.4%,92.6%-wide envelope, NOT the mistaken phone row pitch.',
 'procedural_registration':'Beyond crop and RGB grading: generated timber and bastions cut and recomposed; old generated locations repaired in same backdrop. See transforms.json and cut_backdrop_revision.py. No KEEP gun/deck sprites used or changed.',
 'native_aspect_requirement':'DEVIATION on canonical files because explicit view-crop requirement conflicts; native sources retained',
 'residuals':[
  'Desktop top cannons satisfy central column but header transmits only ~14% of their bbox; not solved by backdrop art alone.',
  'Live board panel still darkens/obscures deck gutters. Separate transparent-board preview is a proposal, not game integration.',
  'Cell-to-timber WCAG contrast fails 4.5:1. Actual unpicked number-to-cell contrast is 8.998:1 in both captures. These are not interchangeable gates.',
  'Phone Quick/Clear and bet/money labels sit across the gun deck; surrounding chrome needs a separate design decision.',
  'Desktop repaired water has smoother caustics in former cannon locations; cannon islands read detached. Phone margins are quiet/smoothed, though whole-plate variation passes.',
  'Saved KEEP gun cuts/base images still refer to the OLD rejected backdrops. They remain byte-identical but cannot be recombined with these new plates at their old offsets. This round does not approve rig compatibility.',
  'No independent Claude art judgement or selected/drawn/force-win-state review ran.'
 ],
 'keep_hash_check':{'files':len(KEEP),'changed':CHANGED,'evidence':'backdrop/revision-20260919/keep-hashes.json'},
 'jev':{'intake':json.loads((V/'jev-intake-answer.json').read_text()),'final_observation_classification':J,'note':'Noul has probability, no separate confidence. Final questions classify supplied producer observations, not image evidence; not independent QA.'},
 'previous_manifest':'backdrop/revision-20260919/previous-manifest.json','previous_montage':'backdrop/revision-20260919/previous-qa_montage.png',
 'reproduce':['node art/r3/capture_backdrop_revision.mjs','python art/r3/cut_backdrop_revision.py','python art/r3/finalize_backdrop_revision.py']}
(R/'manifest.json').write_text(json.dumps(m,indent=2),encoding='utf-8')

# Generation log: append history only, never rewrite old entries.
marker='## Backdrop-only revision 2026-09-19'
log=(R/'PACK-LOG.md').read_text(encoding='utf-8')
if marker not in log:
 blocks=['\n\n'+marker+'\n','Three 4K generations on fal-ai/nano-banana-pro, $0.30 each (public pricing: 4K doubles $0.15 standard). Desktop 2/$0.60; phone 1/$0.30. This round $0.90; cumulative r3 $2.40; remaining $5.60. No substitution or quota error.\n',
 'Native masters retained at 5504x3072 and 3072x5504. Canonical plates use actual view aspect at 2880x1800 and 1623x3603, explicitly resolving the contradictory native-ratio and pre-crop instructions in favour of the latter.\n',
 'Scope exception disclosed: crop/zoom/exposure alone did not register the generated rectangles. After the recorded crop search, timber and bastions were cut from THIS round sources and recomposed; obsolete generated locations were repaired. No accepted gun/deck/boat/life/FX asset was changed. See transforms.json and cut_backdrop_revision.py for every repair and coordinate.\n']
 for gen in P.GENERATIONS:
  blocks+=['\n### '+gen['id']+'\n',f"Model `{gen['model']}`; request `{gen['request_id']}`; seed requested `{gen['input']['seed']}`, returned seed unavailable; 4K; $0.30.\n",gen['verdict']+'\n','Raw DEFAULT-cover target-window numbers (ungraded backdrop layer): '+json.dumps(gen['raw_default_cover_measurement'])+'\n','Exact submitted five-block prompt:\n\n```text\n'+gen['input']['prompt']+'\n```\n']
 blocks+=['\n### Final shipped measurements (NOT the raw candidate measurements)\n']
 for k in N:
  n=N[k];t=T[k]
  blocks += [f"\n{k}: view {t['view']}; raft view {t['raft_view']}; shipped {t['shipped']}; shipped raft window {t['raft_shipped']}.\n",f"Crop offset {t['offset']}; window {t['source_crop'][2:]}; zoom 1.0; source-to-shipped scale {t['source_to_shipped_scale']}; RGB multiply raft {t['rgb_multiply_raft']:.9f}, outer {t['rgb_multiply_outer']:.9f}; local hue-preserving highlight shoulder affected {t['highlight_shoulder_pixels']} pixels.\n",'Backdrop raft L: '+json.dumps(n['raft'])+'; outer L: '+json.dumps(n['outer'])+'; whole L: '+json.dumps(n['whole'])+'\n','Gate results: '+json.dumps(n['gates'])+'\n','Cell-to-timber WCAG: '+json.dumps(n['cell_vs_raft_wcag'])+'\n','Separate live NUMBER-to-cell: '+json.dumps(n['live_number_to_cell_contrast'])+'\n','Cannon windows and alpha transmission: '+json.dumps(n['guns'])+'\n','Plank frequency witness: '+json.dumps(n['plank_frequency'])+'\n']
 blocks+=['\nNo painted flame seen; broad planks, no fine strand noise seen. These are producer observations, not an independent art approval. TypeSafe Noul classification of supplied observations: '+json.dumps(J)+'; no separate confidence field exists for Noul. Intake Noul honest_partial=0.92.\n',
 f'\nKEEP hash check: {len(KEEP)} files, zero changes. Live chrome captured using intercepted read-only browser requests, no dev server and no game-file writes. Transparent-board proposal is separately labelled; actual panel opacity is retained in the primary composite.\n',
 '\nOutcome PARTIAL. Remaining issues: upper desktop guns behind header; literal cell-to-timber 4.5:1 fails; canonical view ratios differ from native requested ratios; phone controls cross gun deck; smoothed water repairs and detached cannon islands; old KEEP gun/base reassembly no longer matches these backdrop sources. No independent Claude gate ran.\n']
 with (R/'PACK-LOG.md').open('a',encoding='utf-8') as f:f.write(''.join(blocks))

# Montage uses final files and fresh live UI. Conditional preview cannot be mistaken for shipped state.
W=2800;H=3220;out=Image.new('RGB',(W,H),(19,23,30));d=ImageDraw.Draw(out)
fontpath='C:/Windows/Fonts/arial.ttf'
f=ImageFont.truetype(fontpath,24);small=ImageFont.truetype(fontpath,20);title=ImageFont.truetype(fontpath,38)
def text(x,y,s,fill=(228,233,238),font=f): d.text((x,y),s,font=font,fill=fill)
def tile(p,x,y,w,h):
 im=Image.open(p).convert('RGB');im.thumbnail((w,h),Image.Resampling.LANCZOS);out.paste(im,(x+(w-im.width)//2,y));return im.size
text(28,16,'SWOOB KENO | backdrop-only revision | 2026-09-19 | PARTIAL',font=title)
text(28,66,'3 generations / $0.90 this round / $2.40 cumulative. KEEP classes unchanged. No game files changed.')
text(28,104,'Canonical files are VIEW-cropped. Native 16:9 / 9:16 masters retained. Fresh live DOM chrome, not threshold-keyed screenshots.',font=small)
cols=[(20,'PLATE ONLY'),(950,'LIVE CHROME | existing opacity'),(1880,'PROPOSAL ONLY | board panel transparent')]
for x,label in cols:text(x,152,label,fill=(111,220,212))
for i,(x,_) in enumerate(cols):
 p=R/'backdrop/desktop.png' if i==0 else V/('desktop-'+('live-composite.png' if i==1 else 'transparent-board-composite.png'))
 tile(p,x,194,900,565)
text(20,770,'DESKTOP: raft mean 108.96 / max 157.90 / std 15.73 | outer mean 130.00')
text(20,808,'Four guns inside x380-1060. TOP TWO STILL BEHIND HEADER (~14% transmitted); bottom pair visible.',fill=(255,190,120))
text(20,846,'Raft (417,84)-(1003,431) in 1440x900. Six broad planks; no strand noise. No painted flame.',font=small)
for i,(x,_) in enumerate(cols):
 p=R/'backdrop/phone.png' if i==0 else V/('phone-'+('live-composite.png' if i==1 else 'transparent-board-composite.png'))
 tile(p,x,910,900,1860)
text(20,2800,'PHONE: raft mean 109.20 / max 158.00 / std 20.19 | outer mean 129.97 | whole-plate std 36.97')
text(20,2838,'Both full cannon bboxes are within y1798-2169 of 2402 (>71.4%); controls still cross the gun deck.',fill=(255,190,120))
text(20,2890,'CONTRAST: timber vs cell FAIL (means 3.30:1 desktop / 3.37:1 phone). NUMBER vs cell PASS (worst 9.00:1).')
text(20,2928,'Do not exchange those gates. Literal 4.5:1 timber/cell requirement remains unresolved.',fill=(255,190,120))
text(20,2980,'Residuals: smoothed repair water, detached cannon islands, dark board-panel gutters; phone UI/art overlap.')
text(20,3018,'Existing gun cuts/base still belong to the OLD backdrops; kept unchanged, NOT approved for new-plate reassembly.')
text(20,3056,'Independent Claude art gate not run. This is a producer delivery with measured failures, not release approval.')
text(20,3114,'Evidence: numbers.json / transforms.json / live-geometry.json / generation-ledger.json / keep-hashes.json',font=small)
out.save(R/'qa_montage.png');prev=out.copy();prev.thumbnail((1800,2200));prev.save(V/'montage-preview.png')

# Self-evaluation stays in the authorised output tree; no global memory/report writes.
(V/'run-self-evaluation.json').write_text(json.dumps({'Task':'Replace only rejected SWOOB KENO desktop/phone backdrop plates','Outcome':'PARTIAL: luma/material gates met, contrast and top-gun visibility unresolved','What I did right':['Preserved and hashed KEEP classes','Searched crop/exposure before reroll','Captured fresh live DOM alpha instead of reusing threshold-keyed mock','Reported contrast categories separately','Logged every source, cut, repair and cost'],'What I did wrong':['Initial reads were too broad and produced truncated output','First prompts did not secure precise layout; second desktop still missed','Proposed one-dimensional retarget initially, but actual implementation needed explicit cut/recompose and repairs','First alpha capture missed .ground; measured alpha and fixed capture before using it','A temporary contrast formula allowed values below 1; corrected before final ledger'],'Next steps':['Independent Claude look required','Decide whether 4.5:1 applies to number/face or literal face/wood','Resolve top-header visibility and phone control collisions in separately authorised UI work','Preserved gun sprites need explicit new-background compatibility plan','Future precise plates should use a rendered geometry guide or component placement from the outset'],'Durable lessons for parent to merge':['Native aspect and final view-crop cannot both describe one canonical file; record masters and actual view outputs separately','A full-width header can obscure cannons even after moving them inside the side-panel column','Contrast requires linearised sRGB; encoded luma differences do not prove 4.5:1','Fresh browser alpha exposes translucent chrome more honestly than screenshot luma keying']},indent=2))
profile=V/'browser-profile'
if profile.exists():
 try: shutil.rmtree(profile)
 except OSError as e: (V/'temporary-profile-cleanup.json').write_text(json.dumps({'status':'incomplete cleanup; no permission changes attempted','error':str(e),'browser':'closed by awaited browser.close()'},indent=2))
print(json.dumps({'keep_files_verified':len(KEEP),'keep_changes':CHANGED,'jev':J,'manifest':str(R/'manifest.json'),'montage':str(R/'qa_montage.png'),'cost_this_round':.90,'cumulative':2.40},indent=2))
