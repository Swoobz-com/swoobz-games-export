"""Publish producer evidence; no game code or CSS changes."""
from pathlib import Path
import json,hashlib
from datetime import datetime,timezone
D=Path(__file__).resolve().parent;W=D/'chest-work';R=D.parent
N=json.loads((W/'numbers.json').read_text());J=json.loads((W/'jev-delivery-result.json').read_text())
protected=json.loads((W/'protected-hashes.json').read_text())
assert all(hashlib.sha256((R/f).read_bytes()).hexdigest()==h for f,h in protected.items())
N['protected_boats_hash_unchanged']=len(protected)
N['visual_readability_88px']={'status':'PRODUCER_OBSERVED_DISTINGUISHABLE','file':'deck/chest-88px-proof.png','observations':'Closed rounded lid, mid diagonal raised lid and coins, open upright dark lid and coin heap visibly differ. Common base remains fixed. This is a producer look, not independent approval.','jev_observation_noul':J['readable_from_observation']['noul'],'independent_gate':'NOT_RUN'}
N['overall']='PARTIAL: asset-specific numerical gates pass; generic raft rest-headroom FAIL; independent art and DOM numeral verification missing.'
N['residuals']=['Raft rest brightest168.28 exceeds generic148 headroom. Explicit d14 face brightness preserved, not silently darkened.','Lit raft and detached coins are bright effect states, not rest-body headroom candidates.','Generated closed/mid/open angle labels are nominal45/105deg, not geometrically measured angles from3D.','Chest body is216px wide (61.36pct), within60-70pct range but smaller than approximate240px request to preserve15pct lid margin.','S defined as HSV0-255; needs same-instrument confirmation by artotty if original review used HSL.','Frozen live top row still intersects background galleon hulls; backdrop/layout left unchanged.','Static Pillow composition is not a live DOM screenshot. Codotty must verify numeral-outline contrast in browser.','Independent d14 material/light/cohesion judgement not run.']
N['jev_delivery']=J
(W/'numbers.json').write_text(json.dumps(N,indent=2)+'\n')
manifest_path=R/'manifest.json';M=json.loads(manifest_path.read_text())
M['chest_revision_20260920_preflight']['status']='SUPERSEDED_BY_NUMERAL_TREATMENT_AMENDMENT_AND_COMPLETED_GENERATION'
M['chest_revision_20260920_preflight']['superseded_by']='d14_chest_raft_revision_20260921'
M['d14_pick_sprites_20260920']['raft_metadata_superseded_by']='d14_chest_raft_revision_20260921; previous sprite hashes describe archived chest-work/previous-raft_cell*.png, NOT current files; boat metadata unchanged.'
M['d14_chest_raft_revision_20260921']={'timestamp_utc':datetime.now(timezone.utc).isoformat(),'status':N['overall'],'spend_usd_this_revision':.45,'generation_count':3,'hard_cap_usd':.75,'pricing':'USD0.15/image verified by fal get_pricing before generation','model':'fal-ai/nano-banana-pro/edit','resolution':'2K','anchor':'art/directions/d14.jpg','numeral_amendment':'FaceL135-145 unchanged; no numeral/backing baked. Plank-vs#2A1408>=3. DOM cream treatment owned by codotty.','assets':N['assets'],'numbers':'deck/chest-work/numbers.json','meta':'deck/meta.json','composite':'deck/composite-proof-chest.png','montage':'deck/qa_montage_chest.png','display_scale_proof':'deck/chest-88px-proof.png','generation_log':'deck/chest-work/PACK-LOG.json','residuals':N['residuals'],'protected_boats_hash_unchanged':len(protected),'historical_spend':'Older cumulative spend not overwritten or inferred.'}
manifest_path.write_text(json.dumps(M,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
rows=''.join('<tr><td>'+key+'</td><td>'+format(v['value'],'.3f')+' '+v['unit']+'</td><td>'+v['target']+'</td><td>'+v['status']+'</td></tr>' for key,v in N['metrics'].items())
headrows=''.join('<tr><td>'+name+'</td><td>'+format(v['brightest_channel_mean_opaque'],'.2f')+'</td><td>'+format(v['S_mean_opaque'],'.3f')+'</td><td>'+v['rest_headroom_status']+'</td></tr>' for name,v in N['assets'].items() if v['brightest_channel_mean_opaque'] is not None)
block='''
<!-- CHEST-RAFT-DELIVERY-20260921 START -->
<section id="chest-raft-delivery-20260921">
<h2>Nieuw: lichte vlotten en drie kiststanden</h2>
<p><b>$0,45 besteed / $0,75 limiet. Drie generaties, negen PNG-lagen. PARTIAL: assets gemeten; onafhankelijke artkeuring en DOM-cijfercontrole ontbreken.</b> Het vlot blijft licht. Cijfers en hun donkere contour komen uit de DOM, niet uit de sprite. De eerste kistsheet miste de draagringen; een gerichte correctie heeft die teruggebracht.</p>
<div class="hero"><a href="../deck/composite-proof-chest.png"><img src="../deck/composite-proof-chest.png" alt="Links drie bootpicks en twee gesloten kisten, rechts dezelfde kisten open met munten"></a></div>
<p class="cap">Twee panelen van 1440 x 900 op de bevroren live-rects: rij 1 idle, boten op 10/12/14, hits op 26/28. Statische Pillow-compositie, GEEN live DOM-capture. De bovenste rij raakt nog de bestaande grote schepen; achtergrond en layout zijn niet aangepast.</p>
<figure><img src="../deck/chest-88px-proof.png" width="720" height="170" alt="Native88px cellen met idle boot gesloten halfopen open en muntburst"><figcaption>Native 88px-proef, door maker bekeken: dekselstanden zijn visueel verschillend. Dit is geen onafhankelijke goedkeuring.</figcaption></figure>
<div class="hero"><a href="../deck/qa_montage_chest.png"><img src="../deck/qa_montage_chest.png" alt="Alle lagen op checkerboard met d14 referentie en gedeelde kistbody"></a></div>
<h3>Metingen op geleverde bestanden</h3>
<p>L = BT.709 luma 0-255; S = HSV 0-255; hue in graden. Groenrest aan alle negen alfakanten: maximaal <b>0/255, PASS</b>. Gedeelde body: reassemblagefout 0,000%. Crème tegen #2A1408 is analytisch14,113:1; echte DOM-pixels moeten nog worden gemeten.</p>
<div class="tw"><table><thead><tr><th>Meting</th><th>Waarde</th><th>Doel</th><th>Resultaat</th></tr></thead><tbody>'''+rows+'''</tbody></table></div>
<h3>Headroom apart gehouden</h3>
<p>De lichte raft faalt de generieke rust-bodygate (maxkanaal gemiddeld hoogstens148). De expliciete d14-helderheid is behouden. Lit en losse munten zijn effectlagen; hun waarden staan er eerlijk bij, niet als rust-body-PASS.</p>
<table><thead><tr><th>Laag</th><th>Gemiddeld maxkanaal</th><th>S 0-1</th><th>Generieke rustgate</th></tr></thead><tbody>'''+headrows+'''</tbody></table>
<p>Bodybreedte216px, binnen60-70% van352; kleiner dan de geschatte240px om ook15% dekselmarge te houden. Geen numeralen, water of schaduw in de kisten ingebakken. Schaduwen en lichtkrans zijn losse lagen. Nominale dekselhoeken komen uit de prompt, niet uit een geometrisch3D-meetmodel.</p>
<p>Jev: partial_producer_evidence1,00 (confidence1,00). Noul op de tekstuele leesbaarheidswaarneming0,57; Jev heeft de beelden niet zelfstandig beoordeeld.</p>
<p><a href="../deck/chest-work/numbers.json">Alle waarden en restpunten</a> | <a href="../deck/meta.json">Offsets en ankers</a> | <a href="../deck/chest-work/PACK-LOG.json">Prompts, seeds, URLs en kosten</a> | <a href="../deck/cut_chest_raft.py">Herhaalbare cutter</a></p>
</section>
<!-- CHEST-RAFT-DELIVERY-20260921 END -->
'''
f=R/'preview/index.html';html=f.read_text(encoding='utf-8')
for start,end in [('<!-- CHEST-PREFLIGHT-20260920 START -->','<!-- CHEST-PREFLIGHT-20260920 END -->'),('<!-- CHEST-RAFT-DELIVERY-20260921 START -->','<!-- CHEST-RAFT-DELIVERY-20260921 END -->')]:
 if start in html:
  a,b=html.split(start,1);_,c=b.split(end,1);html=a+c
html=html.replace('</header>','</header>\n'+block,1);f.write_text(html,encoding='utf-8')
reflection={'Task':'Regenerate d14 raft and registered three-state chest with independent coins/shadows under USD0.75.','Outcome':'PARTIAL: nine sprites, requested asset numerical gates and viewed proofs delivered. Generic raft headroom fails; independent art and DOM checks absent.','What I did right':['Stopped before spending on initial contradictory same-region contrast gate; resumed after explicit treatment amendment.','Verified USD0.15 quote; used three generations USD0.45, one focused ring correction.','One shared chest body gave pairwiseIoU1.0 and zero reassembly error.','Protected all boat files by hashes.','Viewed final montage, native88px states and live-rect static composition.'],'What I did wrong':['Initial broad contrast-impossibility wording omitted same-region qualification.','Repeated long Bash heredoc failed; Write fallback was needed.','First cut misregistered body polygon and clipped shadows; instrumented corrections fixed them.','Initial bodyIoU calculation was coverage, not trueIoU; replaced with pairwise intersection/union on full sidewall region.','Numeric luma/contrast success does not settle artistic d14 match; no independent judge available.'],'Next steps':['Artotty independently judges d14 match with same L/S instruments.','Codotty uses meta offsets, common body contact anchor and separate coin/shadow layers, then tests actual outlined DOM numerals.','Judge explicit raft headroom exception rather than darkening back to rejected pit.','Do not resume record_preflight.py: it is historical and would revert preview status.'],'durable_lessons':['Bright planks plus cream text need a separate outline-region contrast gate.','A bodycoverage statistic is notIoU; save full bodyregion and compare silhouette intersection/union.','Allocate shared animation canvases from union of all lid extents, then centre footprint using metadata; do not crop open pose to closed bbox.'],'memory_scope':'JSON reflection in allowed output folder; no markdown report/global writes under latest scope restrictions.'}
(W/'run-self-evaluation.json').write_text(json.dumps(reflection,indent=2)+'\n')
print('Published',len(N['assets']),'assets;',len(protected),'boat hashes unchanged.')
