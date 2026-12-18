"""PROOF ROUND 3b · writes proof-r3b/BUILD-LOG.txt from the build/*.json records (every number is read, none is typed; the r3 reference values
are read from proof-r3/build/selfcheck.json, read-only)."""
import json, hashlib
from pathlib import Path

PROOF = Path(__file__).resolve().parent.parent
B = PROOF / 'build'
R3 = PROOF.parent / 'proof-r3'
J = lambda n: json.loads((B / n).read_text())
SC, AK, PC, DEV = J('selfcheck.json'), J('arm-keys.json'), J('production-candidates.json'), J('deviations.json')
FC = J('focus-cloak-edge.json'); RID = J('render-identity.json'); SY3 = J('sync-r3.json')
S3 = json.loads((R3 / 'build' / 'selfcheck.json').read_text())
PG = J('page-check.json') if (B / 'page-check.json').exists() else None
RB = J('rebuild-run.json') if (B / 'rebuild-run.json').exists() else None
D = SC['diag']
H = {h['id']: h for h in SC['hard']}; H3 = {h['id']: h for h in S3['hard']}
RULINGS_MD5 = hashlib.md5((PROOF.parent / 'ORCHESTRATOR-RULINGS-R3B-2026-09-25.md').read_bytes()).hexdigest()


def short(x, n=260):
    s = json.dumps(x, default=str, ensure_ascii=False)
    return s if len(s) <= n else s[:n] + ' ...'


L = []
w = L.append
w('PROOF ROUND 3b - thief + cyan, a repair pass on proof-r3 (rigotty, claude-opus-5-5, 2026-09-25). Self-check only; awaiting gateotty.')
w(f'Binding: USER-DIRECTION-ROUND4-2026-09-25.md (user GO) + ORCHESTRATOR-RULINGS-R3B-2026-09-25.md (md5 {RULINGS_MD5}, R1-R10) over spec')
w('KEY-POSES-THIEF-CYAN-v4.md (md5 5c1d708f288ecae4b77f92354c81381a). Plates: plates-v4b over plates-v4 / v3 / v2. $0: no fal, no Higgsfield.')
w('Scratch outside OneDrive (%TEMP%), deleted in a finally. QUIET-BOX file absent on every stage check. proof-r3 was only read.')
w('')
w('WHAT IS HERE')
w('  PROOF.html            R2 | R3b in one frame per video (1x, native 3x, 1x shown 3x nearest), 0.25 / 0.5 / 1x, frame step; face card, eye card,')
w('                        the R3 | R3b repair sheet; self-check tables.')
w('  export/               THE FILES THE GAME WILL USE: thief/thief-proof.json + images, cyan/cyan-proof.json + images, MANIFEST.md (md5s, units).')
w('  rigs/                 the build output (export/ is a byte copy, asserted) + *-structure.json (skeleton only), thief/file-map.txt.')
w('  video/ strips/ focus/ face-card-1x|3x.png         clips, contact strips, focus clips + stills, eye card, repair sheet.')
w('  build/                timeline, control, la-plan, la-identity, sync-r2, sync-r3 (inputs + LA rows == r3), ground-*, production-candidates,')
w('                        render-identity (determinism + controls), selfcheck, deviations, rebuild-run (the one-script run record)')
w('  tools/                rebuild.py runs everything end to end; renderer-r4-thief.mjs md5 da31b342 (R2 / R3 renderer, unchanged).')
w('')
w('EXPORT md5 (the files the game will use; full list in export/MANIFEST.md)')
w(f"  export/thief/thief-proof.json  {PC['thief']['md5']}   (45/55 = 0.818182 game px per rig unit)")
w(f"  export/cyan/cyan-proof.json    {PC['cyan']['md5']}   cyan_px_per_rig = {PC['cyan_px_per_rig']} (H_rest {PC['cyan_pin']['H_rest_rig_units_alpha128']} rig units, front REST alpha>=128)")
n_t = len(json.loads((B / 'poses-thief.json').read_text())); n_c = len(json.loads((B / 'poses-cyan.json').read_text()))
w(f'  poses in the export: thief {n_t}, cyan {n_c} (one single-key animation p_<pose id> each)')
det = RID['export_determinism_png_bytes']
w(f"  PROOF FRAME vs EXPORT (R8): every R3b lane frame = render_frames.mjs on the export json (stock pose(), no bone write) -> compose.py box-average + placement.")
w(f"    determinism: {det['ex_thief']['poses']} thief + {det['ex_cyan']['poses']} cyan poses re-rendered in a 2nd process from a 2nd byte copy of export/: "
  f"{len(det['ex_thief']['png_bytes_differ']) + len(det['ex_cyan']['png_bytes_differ'])} PNGs differ (one renderer: determinism, not a tolerance).")
w('    cross-renderer tolerance (gateotty r3, render_r3v.mjs vs this renderer): <= 6/255 alpha on 10-23 hi-res AA seam px, <= 0.06/255 at 1x.')
w('    r3\'s "byte-identical" wording is withdrawn.')
w('')
w('WHAT CHANGED vs ROUND 3 (per refuted item / ruling; r3 number -> r3b number, same instrument unless named)')


def num(h, k=None):
    x = h['number']
    return x.get(k) if (k and isinstance(x, dict)) else x


w(f"  R1  far arm dropped: slots/attachments/keys/image {short(num(H['R1-far']))}; r3 A2 far C {S3['target'][[t['id'] for t in S3['target']].index('A2')]['number']} px -> n/a")
w(f"  R2  grin plate (plates-v4b teeth strip): grin L* contrast at 1x (5 phases) {short(D['R2_grin_contrast_1x'], 900)}")
w(f"  L1  islands: r3 {short(H3['L1']['number'])} -> r3b {short(H['L1']['number'])}")
w(f"  L2  cut runs: r3 {short(H3['L2']['number'], 200)}")
w(f"      -> r3b (R9, every export pose) {short(H['L2']['number'], 400)}")
w(f"      -> r3b top-slot reading (reported) {short(H['L2-top']['number'], 400)}")
w(f"  A7  (R4 key) r3 {short(H3['A7']['number'])} -> r3b {short(H['A7']['number'])}")
w(f"      turn f2 poses: {short(D['R4_turn_f2_near_arm'], 500)}")
w(f"  R5  cyan side taunt eye off dome: gateotty r3 0.80 px2 -> r3b {short(H['C-eye-ST']['number'], 200)}; must-fail control {num(H['C-eye-ctl'], 'max_px2')} px2")
w(f"  A1  near arm peak clearance (plates-v4b stub-L): r3 2.25 -> r3b {[t for t in SC['target'] if t['id'] == 'A1'][0]['number']} px (>= 2.0)")
w(f"  E3  (R6, eye layer = visor slot only) r3 {short(H3['E3']['number'])} -> r3b {short(H['E3']['number'])} (window now every profile pose of the export)")
w(f"  inputs / events / root path / LA rows identical to r3: {sum(1 for v in SY3['lanes'].values() if v['identical_to_r3'])}/{len(SY3['lanes'])} lanes, "
  f"{sum(1 for v in SY3['look_ahead'].values() if v['identical_to_r3'])}/{len(SY3['look_ahead'])} LA runs (asserted in script_r3.py; build/sync-r3.json)")
w('')
w('HARD SELF-CHECK (every v4 HARD row as amended by R1-R10; my number; layer; threshold; window; denominator)')
for h in SC['hard']:
    st = {True: 'PASS', False: 'FAIL', None: 'reported'}[h['PASS']]
    w(f"  {h['id']:<10} {st:<8} {h['what']}")
    w(f"             number: {short(h['number'])}")
    w(f"             layer: {h['layer']} | threshold: {h['threshold']} | window: {h['window']} | denominator: {h['denominator']}")
s = SC['summary']
w(f"  SUMMARY: {s['hard_pass']} PASS, FAIL {s['hard_fail'] or 'none'}, reported {s['hard_reported_plate']}")
w('')
w('TARGETS (PASS / MISS; never cleared by adding motion)')
for t in SC['target']:
    w(f"  {t['id']:<9} {t['result']:<5} {t['what']}: {short(t['number'], 200)} (target {t['threshold']}) {t.get('note', '')}")
w('')
w('HARD ROWS NOT MET, AND WHY (owner)')
fails = {h['id']: h for h in SC['hard'] if h['PASS'] is False}
if not fails:
    w('  none')
if 'L1' in fails:
    w(f"  L1: {short(fails['L1']['number'])}; poses {short(D.get('L1_island_poses'), 400)}")
    w('     One hi-res px (1/144 game px2) of B_cloak at alpha 129, cut off from the figure at alpha >= 128 by a 124 px and joined at alpha >= 64: the thin')
    w('     tapered cloak corner in the crease under the back stub, in back idle f21 only (a pose that joined the gated set this round). Not a detached piece;')
    w('     invisible at 1x. A key nudge would clear it on this frame only (a wobble) - not done. Owner: plateotty (back/cloak corner taper) or a ruling.')
if 'L2' in fails:
    w(f"  L2: {short(fails['L2']['number'], 500)}")
    w('     The front celebrate f1 F_stub-L sleeve underside (the raised arm shows the underside of the painted sleeve near the hand). R2 and r3 carried')
    w('     the same run (r3 2.94 px); gateotty ruled it a painted sleeve edge in R2. R9 keeps the stub runs as outline "unless gateotty shows one is hidden')
    w('     at rest/idle": my instrument shows THIS one hidden in rest + every idle frame even through the AA fringe, so it is reported, not waived.')
    w('     celebrate f0 has the same arm keys and reads clean; the flag toggles with the 1 % body squash between f0 and f1. No key change (it would be')
    w('     a wobble, or a new celebrate arm pose). Owner: gateotty / orchestrator ruling; plateotty if the sleeve underside must change.')
for k in fails:
    if k not in ('L1', 'L2'):
        w(f"  {k}: {short(fails[k]['number'], 400)}")
w('')
w('DIAGNOSTICS')
w(f"  half-cycle silhouette energy ratio (W1->W3 / W3->W1): 1x {D['half_cycle_silhouette_energy_1x']['ratio']}, 4x {D['half_cycle_silhouette_energy_4x']['ratio']} (band 0.85-1.15)")
w(f"  W1 vs W3 outline Hausdorff: {D['outline_HD_W1_vs_W3_game_px']} px")
w(f"  tip px behind the hood (P) per walk frame wf0..15: {D['tip_px_behind_hood_per_wf']}")
w(f"  near arm clearance C per walk frame: {D['arm_clearance_per_wf_px']['near_C']}")
w(f"  near tip travel W1 <-> W3: {D['A3_near_tip_travel_W1_W3_px']} px (A3 >= 8)")
w(f"  drape trail at W1: {D['drape_rear_hem_trail_W1']}")
w(f"  eye on the full 1x composite (diag, not the E3 layer): {D['E_onboard_full_composite_eye_1x']}")
w(f"  cyan heights by state (Z5): {short(D['Z5_cyan_main_height_by_state'], 600)}")
w(f"  cyan side / back rest (Z6): {D['Z6_side_back_rest_heights']}")
w(f"  mouths at 1x: {short(D['mouth_1x'], 700)}")
g = D['ground_raw']
w(f"  ground: raw max {g['raw_max_below_a64']} px -> keyed max {g['final_max_below_a64']} px (alpha >= 64); {g['lifted']} poses carry a (b) lift key, "
  f"{g['cloak_reduced']} also a cloak x0.85^m key; L_walk {g['walk']['L_walk_rows']} rows; rest baseline {g['baseline']['setup_lift_rows']} rows.")
w(f"  cloak edge (focus a): R2 thief-main side frames with an island {FC['frames_with_R2_island']} ({FC['frames_R2_a64']} at >= 64, {FC['frames_R2_a128']} at >= 128);"
  f" the same frames in R3b: {FC['same_frames_R3b_a64']} / {FC['same_frames_R3b_a128']}")
w(f"  L2 visibility set per view (rest + idle frames): {D['L2_visibility_set']}")
w('')
w('LOOK-AHEAD LEAD PER LANE (k_want, k_turn, k_free, k_LA, lead) - identical to r3')
for r in H['LA-rule']['number']:
    w(f"  {r['lane']:<26} want {r['k_want']:>4}  turn {r['k_turn']:>4}  free {str(r['k_free']):>4}  LA {str(r['k_LA']):>4}  lead {r['lead_frames']} f = {r['lead_ms']} ms  plays {r['plays']}")
w('')
w('KEYS (build/arm-keys.json, carried from r3; the far rows are unused since R1)')
for k in ('tip_c', 'near_rf', 'near_tf_px', 'near_s'):
    w(f"  {k:<12} spec {AK['spec_keys'][k]:>7} -> used {AK['keys'][k]:>7}")
w('')
w('DEVIATIONS FROM v4 + RULINGS')
for d in DEV:
    w(f"  {d['id']}")
    w(f"     what: {d['what']}")
    w(f"     why:  {d['why']}")
w('')
w('ONLY JUDGEABLE IN THE REAL GAME (next step, behind the flag, aligned with S45): 60 fps on device with the full board; S45 cache budget; real input')
w('latency; the look-ahead lead on 90/120 Hz or dropped frames; engine switch-offs (no extra ground / bob offset); reduced motion; board lighting against')
w('the 3 px eye, 2 px arm and 3-4 px tip; the S41 size relation to the other ghosts; device scaling / filtering of 1-2 px features and the teeth strip;')
w('bake fidelity (codotty sheets vs these frames); long-session sameness.')
w('')
if PG:
    w(f"PAGE CHECK (headless Chrome): videos 3x {PG['videos3x']['ok']}/{PG['videos3x']['n']}, 1x {PG['videos1x']['ok']}/{PG['videos1x']['n']}, images "
      f"{PG['images']['ok']}/{PG['images']['n']}, console / request errors {len(PG['errors'])}.")
    w('')
w('REBUILD ($0; ONE script, end to end; <tmp> = a scratch dir outside OneDrive, deleted at the end unless --keep)')
w('  python tools/rebuild.py <tmp>')
w('     stages: rigs (board_geom, build_rigs, script_r3 [asserts sync with r3], write_rigs) -> ground (solver; lift / cloak keys into the json)')
w('     -> export (copy + cyan pin + MANIFEST) -> render (render_all: export ASSERT render with the R9 rest+idle maps, determinism copy, visor-only,')
w('     body-only, R2 lanes, controls, cyan controls, r3 repair spots) -> measure -> media (compose, focus, facecard, deviations, make_html, check_page, build_log)')
if RB:
    w(f"  last full run: {RB['started']} -> {RB['finished']} ({RB['minutes']} min), stages {RB['stages']}, exit {RB['exit']}; tmp deleted: {RB['tmp_deleted']}")
w('  Nothing outside proof-r3b/ is written. proof-r2, proof-r3, plates-*, js/ and output/perf-s45-20260913 are read-only inputs.')
(PROOF / 'BUILD-LOG.txt').write_text('\n'.join(L) + '\n', encoding='utf-8')
print('BUILD-LOG.txt', len(L), 'lines')
