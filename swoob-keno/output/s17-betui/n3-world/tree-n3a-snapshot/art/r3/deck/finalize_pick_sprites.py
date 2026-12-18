"""Attach provenance, Jev text-consistency check, sprite metadata and preview section.
Only art/r3 is writable. No server or live game modification.
"""
from pathlib import Path
import json, os, hashlib, requests, html
from PIL import Image
import numpy as np
R=Path(__file__).resolve().parents[1];D=R/'deck';W=D/'pick-sprite-work';B=R/'boats'
n=json.loads((D/'pick-sprite-numbers.json').read_text());gen=json.loads((W/'generation-inputs.json').read_text())
n['raft']['visual_observations']={'logs':4,'rope_bindings':2,'baked_numerals_or_text':0,'front_bevel_visible':True,'foreshortened_top_visible':True,'overhead_square':False,'opaque_bbox_aspect_height_over_width':252/352,'front_end_depth_fraction_hand_marked_approx':.17,'exact_d14_camera_match':'NOT VERIFIED: front ends look thicker and face more upright than d14. Three-quarter class observed, not independent art approval.','fixed_light':'Top-right specified identically in prompts; no per-cell transforms. Exact image lighting not independently verified.'}
n['boat']['skull']={'source_main_skull_bbox_xyxy':[178,167,228,235],'source_main_skull_connected_pixels':2145,'deployment_scale':.25,'deployment_skull_bbox_px':[12.5,17.0],'producer_look':'Viewed complete boat-actual-scale.png at native pixels. White skull and eye sockets readable; tiny pennant skull not required.','visible_pass_producer':True}
n['boat']['visual_observations']={'baked_water_foam_reflection_or_glow':0,'baked_ground_shadow':0,'main_black_sail':1,'tiny_black_pennant':1,'light_direction_independent_verification':'not run'}
n['headroom_scope']='Idle raft and warm boat TIMBER are rest-state bodies. Black cloth/white skull are reserved achromatic materials. Lit raft is a terminal selected-state colour replacement, not a rest-state additive source; its 193.67 brightest-channel mean FAILS the rest-body headroom gate. Full boat S0.441 also fails if that gate is incorrectly applied to reserved black/white cloth instead of timber; values retained, not hidden.'
# Compare immutable tier assets against the pre-existing independent hash ledger.
keep=json.loads((R/'backdrop/revision-20260919/d14/keep-hashes.json').read_text())
protected={k:hashlib.sha256((R/k).read_bytes()).hexdigest()==v for k,v in keep.items() if k.startswith('boats/')}
n['protected_tier_assets']=protected
# Headless image proof, not a live DOM screenshot. Keep this distinction explicit.
n['composite']['render_method']='Pillow static sprite placement at frozen live-rects; numerals emulate separate DOM text, 22px Arial Bold #F3E6C8. NOT a browser screenshot or integrated game.'
n['composite']['limitations']=['Existing 6-row background grid does not register to 5-row live grid. Cannot hide old rafts while keeping transparent sprites and exact cell geometry.','Upper live row also crosses galleon hulls; existing backdrop is not a clean board plate.','Inherited mirrored48px top/bottom is diagnostic mapping only.','Boats extend above their clickable cells; a live integration must allow visible overflow without changing click targets.','Exact d14 camera/material/light needs independent art review.']
n['status']='PARTIAL: requested sprites and proof delivered; old-raft occlusion fails and exact camera match remains unverified.'
for e in gen['entries']:
 if e['raw_file']=='boat-raw.png':e['shipped_spill_pct']=n['styles']['boat']['green_spill_pct_alpha_gt0']
 elif e['raw_file']=='raft-raw.png':e['shipped_spill_pct']=n['styles']['raft_idle']['green_spill_pct_alpha_gt0']
 else:e['shipped_spill_pct']=None
n['generation_ledger']='deck/pick-sprite-work/generation-inputs.json'
# TypeSafe judges supplied text consistency, not images; quantitative gates remain arithmetic.
req={'model':'jev-latest','state':{'task':'Deliver d14 raft and pick boat sprites; reuse at exact frozen8x5 cells over native d14 proof; report any failure honestly.','observations':n['composite']['limitations'],'numbers':{'sliver_proxy_pixels':n['composite']['between_cell_sliver_pixels_proxy'],'numeral_contrast_min_idle':n['raft']['idle_numeral_contrast_min'],'numeral_contrast_min_lit':n['raft']['lit_numeral_contrast_min'],'lit_idle_boundary_min':n['raft']['idle_lit_boundary_contrast_min'],'silhouette_iou':1,'green_edge_mean':0,'sail_L':n['boat']['sail_cloth_L_mean']},'camera_observation':n['raft']['visual_observations']['exact_d14_camera_match'],'producer_skull_observation':n['boat']['skull']['producer_look']},'questions':{'report_partial':{'type':'noul','instructions':'Given these supplied observations, should the overall delivery be labelled PARTIAL rather than PASS, because occluding the baked old raft grid failed and exact camera matching remains unverified?'},'not_independent_visual_qa':{'type':'noul','instructions':'Does this evidence lack an independent visual judge of exact d14 art/camera/light match, even though producer measurements and visual observations are available?'}}}
k=os.getenv('TYPESAFE_API_KEY')
if not k:k=json.loads((Path.home()/'.claude/settings.json').read_text())['env']['TYPESAFE_API_KEY']
r=requests.post('https://api.typesafe.ai/v1/systemone',headers={'Authorization':'Bearer '+k},json=req,timeout=90)
print('Jev HTTP',r.status_code);r.raise_for_status();answer=r.json()
(W/'jev-delivery.json').write_text(json.dumps({'request':req,'response':answer,'scope':'Text-consistency only. Not independent visual approval. Noul has no separate confidence.'},indent=2),encoding='utf-8')
n['jev']=answer;n['montage_viewed_by_producer']=True
(W/'generation-inputs.json').write_text(json.dumps(gen,indent=2),encoding='utf-8')
(D/'pick-sprite-numbers.json').write_text(json.dumps(n,indent=2),encoding='utf-8')
meta={'canvas_convention':'RGBA PNG; offsets are top-left relative to canvas centre; body anchor separately stated. No rotation per cell.','sprites':{}}
for name,stats in n['styles'].items():
 w,h=stats['size'];meta['sprites'][name]={'file':stats['file'],'size':[w,h],'top_left_offset_from_canvas_center':[-w/2,-h/2],'alpha_bbox':stats['alpha_bbox_xyxy'],'draw_scale':.25,'blend':'normal','alpha_bleed':'nearest clean RGB under zero alpha (contact shadow RGB=0)'}
meta['sprites']['raft_idle']['numeral_center_source_px']=[176,123.48]
meta['sprites']['raft_lit']['numeral_center_source_px']=[176,123.48]
meta['sprites']['boat']['contact_anchor_source_px']=[220,381]
meta['sprites']['shadow']['contact_anchor_source_px']=[220,381]
(D/'pick-sprite-meta.json').write_text(json.dumps(meta,indent=2),encoding='utf-8')
# Insert a new top block without changing existing CSS or historical sections.
block='''\n<!-- PICK-SPRITES-20260920 START -->
<section id="d14-pick-sprites-20260920">
<h2>Nieuw: losse vlotjes en kiesbootje</h2>
<p><b>20 september 2026 · $0,45 / $0,60 · PARTIAL.</b> Drie generaties: één bootje, twee vlotpogingen. De diagonale eerste poging is afgekeurd. Lichtstand en schaduw zijn lokaal gemaakt ($0). Dit is een statische plaatsingsproef op de gemeten celposities, geen ingebouwde spelversie.</p>
<figure class="hero"><a href="../deck/composite-proof.png"><img src="../deck/composite-proof.png" alt="40 losse vlotjes op d14; gekozen nummers 6,18,27 met boot; oude vlotten blijven zichtbaar"></a></figure>
<p class="cap">8 × 5 · 88,5 × 88 px · 10 px tussenruimte · nummers 6, 18 en 27 gekozen · één sprite zonder spiegelen of draaien.</p>
<figure class="hero"><img src="../deck/qa_montage.png" alt="d14 referenties, gegenereerde bronnen, gekeyde sprites en bootje op echte weergaveschaal"></figure>
<p class="cap">Vlot 352 × 252; boot/schaduw 432 × 488. Schedel op werkelijke schaal bekeken: circa 12,5 × 17 px; ogen en schedel leesbaar.</p>
<figure class="hero"><img src="../deck/sliver-proof.png" alt="Oude vlotpixels gemarkeerd; geel tussen cellen, magenta binnen celvakken"></figure>
<p class="cap">FAIL achtergronddekking: {slivers:,} oude-vlotkleurpixels tussen cellen; {left:,} totaal zichtbaar. Geel = tussen cellen, magenta = overig. Kleurproxy, geen exacte semantische segmentatie; meetkader 1440 × 900.</p>
<div class="tw"><table><thead><tr><th>Meting op geleverd bestand</th><th>Waarde</th><th>Poort</th></tr></thead><tbody>
<tr><td>Crème #F3E6C8 tegenover cijferzone</td><td>{idle:.2f}:1 idle / {lit:.2f}:1 lit, minimum</td><td>PASS ≥ 4,5:1</td></tr>
<tr><td>Idle/lit-grens buiten donkere cijferzone</td><td>{boundary:.3f}:1 minimum; {bmean:.3f}:1 gemiddeld</td><td>PASS ≥ 3:1</td></tr>
<tr><td>Silhouet idle/lit</td><td>IoU 1,000; alpha byte-identiek</td><td>PASS ≥ 0,98</td></tr>
<tr><td>Groenoverschot op alpharand</td><td>0,000 / 255; 0,000% spill, alle sprites</td><td>PASS &lt; 2 / 255</td></tr>
<tr><td>Zwart zeildoek, zonder witte schedel</td><td>{sail:.2f} / 255 BT.709-luma</td><td>PASS &lt; 60</td></tr>
<tr><td>Hullbreedte op cel</td><td>circa 70 px / 88,5 px = 79,1%</td><td>PASS 70–80%</td></tr>
<tr><td>Idle-vlot headroom (max-kanaalgemiddelde / S)</td><td>101,75 / 0,765</td><td>PASS ≤148 en S≥0,45</td></tr>
<tr><td>Boothout headroom, zwart/wit zeil uitgesloten</td><td>138,39 / 0,717</td><td>PASS ≤148 en S≥0,45</td></tr>
<tr><td>Lit-vlot als rustplaat</td><td>193,67 / 0,670</td><td>FAIL rust-headroom; alleen als geselecteerde eindkleur gebruiken</td></tr>
<tr><td>Camera</td><td>4 logs, 2 touwen, zichtbare voorkant; H/W 0,716</td><td>PASS driekwartklasse; exacte d14-match ONBEVESTIGD</td></tr>
<tr><td>Gebakken tekst / water / glow in bron-sprites</td><td>0 gezien; schaduw apart</td><td>PASS makerobservatie, geen onafhankelijke art-goedkeuring</td></tr>
</tbody></table></div>
<p>De meegeleverde achtergrond heeft zes rijen ingebakken vlotten; de live geometrie heeft vijf. Transparante sprites op vaste posities kunnen dat niet verbergen. De bovenste rij raakt bovendien de grote scheepsrompen. De nieuwe vlotjes hebben dikkere kopse kanten dan d14. Het donkere cijfervlak blijft bij de lichtstand bewust donker. Exacte camera, licht en samenhang vragen nog een onafhankelijke artbeoordeling.</p>
<p class="cap">De bestaande t1/t2/t3-boten en boats/measure.json zijn hash-identiek. Geen spel-JS, CSS of framework aangepast; geen devserver gestart. Meetdata: <a href="../deck/pick-sprite-numbers.json">JSON</a>; <a href="../deck/pick-sprite-meta.json">plaatsingsmetadata</a>; <a href="../deck/pick-sprite-work/generation-inputs.json">generatielog</a>.</p>
</section>
<!-- PICK-SPRITES-20260920 END -->\n'''.format(slivers=n['composite']['between_cell_sliver_pixels_proxy'],left=n['composite']['old_raft_pixels_left_visible_proxy'],idle=n['raft']['idle_numeral_contrast_min'],lit=n['raft']['lit_numeral_contrast_min'],boundary=n['raft']['idle_lit_boundary_contrast_min'],bmean=n['raft']['idle_lit_boundary_contrast_mean'],sail=n['boat']['sail_cloth_L_mean'])
f=R/'preview/index.html';s=f.read_text(encoding='utf-8')
start='<!-- PICK-SPRITES-20260920 START -->';end='<!-- PICK-SPRITES-20260920 END -->'
if start in s:
 a=s.index(start);z=s.index(end,a)+len(end);s=s[:a]+s[z:]
s=s.replace('</header>','</header>\n'+block,1);f.write_text(s,encoding='utf-8')
# Preserve the historical manifest. Per-run spend is authoritative; previous top-level total
# omits a separately documented $0.21 inpaint attempt, so do not invent reconciliation.
f=R/'manifest.json';m=json.loads(f.read_text());prior=m.get('spend_usd');entry={'date':'2026-09-20','status':n['status'],'spend_usd_this_run':.45,'cap_usd':.60,'previous_manifest_spend_unreconciled':prior,'prior_manifest_cumulative_warning':'Prior manifest2.85 excludes a separately documented0.21 inpaint attempt. This section only asserts0.45 for this run; no historical total overwritten.','sprites':n['styles'],'numbers':n,'meta':'deck/pick-sprite-meta.json','composite':'deck/composite-proof.png','montage':'deck/qa_montage.png','sliver_diagnostic':'deck/sliver-proof.png','preview':'preview/index.html#d14-pick-sprites-20260920','recipe':['deck/cut_pick_sprites.py','deck/build_pick_proof.py'],'generation_ledger':'deck/pick-sprite-work/generation-inputs.json'}
m['d14_pick_sprites_20260920']=entry;f.write_text(json.dumps(m,indent=2),encoding='utf-8')
selfeval={'Task':'Deliver d14-derived keyed raft idle/lit, pick boat/shadow and exact-rect composite under $0.60.','Outcome (PASS/FAIL/PARTIAL)':'PARTIAL: sprites delivered, numeric sprite gates pass; existing six-row background is not hidden; exact d14 camera not independently approved.','What I did right':['Confirmed live0.15 pricing, used named model only, stopped at0.45.','Viewed sources and generations; second raft changed camera wording only.','Kept numeral reserve readable, same alpha on lit, measured shipped edge spill and cloth separately from skull.','Showed failed board occlusion instead of silently editing backdrop. Protected tier hashes all match.'],'What I did wrong':['Initial broad context reads exceeded output limit; narrowed later.','A long Bash heredoc failed; used Write only after shell failure.','First local lit blend flattened grain; replaced it with luminance-preserving grade after viewing montage.','The second raft still has thicker front ends than d14; exact-match claim would be unjustified.','Scope instructions conflict with global markdown self-report requirements; retained self-evaluation in allowed output folder as JSON.'],'Next steps':['Obtain clean water background at the frozen board rectangle, preserving d14 identity.','Independent art judge compares front-bevel depth, light direction and saturation to d14.','Implement CSS background and boat attachment in a separately authorised coding task; use normal blend, allow visual overflow, keep hit targets unchanged.'],'Durable lessons for parent to merge':['A transparency-only sprite cannot occlude a differently spaced baked background grid: evaluate alignment before spending on sprites.','Linear-luminance state grading can meet boundary contrast while preserving texture; RGB blend toward one solid colour destroys material detail.','Measure black sail cloth separately from skull and wood; full-object saturation fails by design for reserved black-white emblems.'],'global_memory_updated':False,'reason':'Only art/r3 may be written; no report .md allowed. Parent must merge durable lessons globally.'}
(W/'run-self-evaluation.json').write_text(json.dumps(selfeval,indent=2),encoding='utf-8')
print(json.dumps({'status':n['status'],'jev':answer,'protected':protected,'files':[{ 'path':str(p),'bytes':p.stat().st_size,'size':list(Image.open(p).size) if p.suffix=='.png' else None} for p in [D/'raft_cell.png',D/'raft_cell_lit.png',B/'pick_boat.png',B/'pick_boat_shadow.png',D/'composite-proof.png',D/'qa_montage.png',D/'sliver-proof.png',D/'pick-sprite-numbers.json',D/'pick-sprite-meta.json',R/'preview/index.html',R/'manifest.json']]},indent=2))
