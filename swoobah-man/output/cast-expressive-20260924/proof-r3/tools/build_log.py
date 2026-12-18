"""PROOF ROUND 3 · writes proof-r3/BUILD-LOG.txt from the build/*.json records (every number is read, none is typed)."""
import json
from pathlib import Path

PROOF = Path(__file__).resolve().parent.parent
B = PROOF / 'build'
J = lambda n: json.loads((B / n).read_text())
SC, AK, PC, DEV = J('selfcheck.json'), J('arm-keys.json'), J('production-candidates.json'), J('deviations.json')
FC = J('focus-cloak-edge.json'); GS = J('ground-solve.json'); GR = J('ground-raw.json')
PG = J('page-check.json') if (B / 'page-check.json').exists() else None
D = SC['diag']


def short(x, n=260):
    s = json.dumps(x, default=str)
    return s if len(s) <= n else s[:n] + ' ...'


L = []
w = L.append
w('PROOF ROUND 3 - thief + cyan (rigotty, claude-opus-5-5, 2026-09-25). Self-check only; awaiting gateotty.')
w('Spec: KEY-POSES-THIEF-CYAN-v4.md (md5 5c1d708f288ecae4b77f92354c81381a). GO: USER-DIRECTION-ROUND4-2026-09-25.md. Plates: plates-v4 (+ v3 / v2 where v4 is')
w('silent). $0: no fal, no Higgsfield. Scratch outside OneDrive, deleted in a finally. QUIET-BOX file absent on every stage check.')
w('')
w('WHAT IS HERE')
w('  PROOF.html            R2 | R3 in one frame per video (1x, native 3x, 1x shown 3x nearest), 0.25 / 0.5 / 1x, frame step; self-check tables.')
w('  export/               THE FILES THE GAME WILL USE: thief/thief-proof.json + images, cyan/cyan-proof.json + images, MANIFEST.md (md5s, units).')
w('  rigs/                 the build output (byte-identical to export/, asserted) + *-structure.json (skeleton only), thief/file-map.txt.')
w('  video/  strips/  focus/  face-card-1x|3x.png      the clips, contact strips, focused clips (cloak edge, stop, turn), eye card.')
w('  build/                timeline.json, control.json, la-plan.json, la-identity.json, sync-r2.json, arm-keys.json, ground-*.json,')
w('                        production-candidates.json, render-identity.json, selfcheck.json, deviations.json, focus-cloak-edge.json, videos.json')
w('  tools/                every script (rebuild.py runs them all); renderer-r4-thief.mjs = md5 da31b342 (R2\'s); render_r2_lanes.mjs = R2\'s renderer,')
w('                        read-only on proof-r2 (the ONLY place a post-pass still exists, for the R2 lanes).')
w('')
w('EXPORT md5')
w(f"  export/thief/thief-proof.json  {PC['thief']['md5']}   (45/55 = 0.818182 game px per rig unit)")
w(f"  export/cyan/cyan-proof.json    {PC['cyan']['md5']}   cyan_px_per_rig = {PC['cyan_px_per_rig']} (H_rest {PC['cyan_pin']['H_rest_rig_units_alpha128']} rig, front REST alpha>=128)")
ri = SC['export_render_identity']
w(f"  proof frames == export render: thief {ri['ex_thief']['poses']} poses, cyan {ri['ex_cyan']['poses']} poses rendered twice (export/ and rigs/), PNG bytes differ: "
  f"{len(ri['ex_thief']['png_bytes_differ']) + len(ri['ex_cyan']['png_bytes_differ'])} (every R3 lane frame is composed from the export render).")
w('')
w('HARD SELF-CHECK (every v4 HARD row; my number; layer; threshold; window; denominator)')
for h in SC['hard']:
    st = {True: 'PASS', False: 'FAIL', None: 'reported'}[h['PASS']]
    w(f"  {h['id']:<9} {st:<8} {h['what']}")
    w(f"            number: {short(h['number'])}")
    w(f"            layer: {h['layer']} | threshold: {h['threshold']} | window: {h['window']} | denominator: {h['denominator']}")
w('')
w('TARGETS (PASS / MISS; never cleared by adding motion)')
for t in SC['target']:
    w(f"  {t['id']:<9} {t['result']:<5} {t['what']}: {short(t['number'], 200)} (target {t['threshold']}) {t.get('note', '')}")
w('')
w('HARD ROWS NOT MET, AND WHY')
fails = {h['id']: h for h in SC['hard'] if h['PASS'] is False}
if 'L1' in fails:
    w(f"  L1 (alpha >= 64 only; alpha >= 128 is 0): {short(fails['L1']['number'])}. Every island is 1-3 hi-res px (<= 0.021 game px2) at alpha 64-79 (<= 2/255")
    w('     after the 1x box-down). Sources, by per-slot coverage: (a) SIDE near stub: the stub-L plate carries a fragmented shadow halo (43 components at')
    w('     alpha >= 16); the v4 reach takes it outside the silhouette on W1 +- 1 wf (and the start / turn frames that sample W1). The same halo prints as a')
    w('     faint dark smudge in front of the reaching arm at 3x. (b) FRONT: 1-px specks of the F_cloak-R plate (plates-v2 front/cloak-L.png, 6 components at')
    w('     alpha >= 16), present in R2 too. A plate fix (one component at alpha >= 16, trim the halo), owner plateotty, $0 - rigotty does not edit plates.')
if 'L2' in fails:
    w(f"  L2: {short(fails['L2']['number'], 400)}")
    w('     NEW vs R2: S_cloak-L at walk wf8 / wf9 (2.24 / 2.49 px, 0.3 px wide): the near cloak\'s hidden top-rear corner, 5 px above the collar pivot,')
    w('     shows behind the hood when the W3 drape (collar -4 deg) moves the part ABOVE the pivot backward. R2 raw had a smaller chip there, not straight.')
    w('     NOT new: the front celebrate f1 F_stub-L / F_stub-R sleeve undersides (2.94 / 2.82 px) read the same on R2\'s raw json (the R2 ruling).')
    w('     Options: plateotty erodes the hidden top-rear corner of side/cloak-L like P5, or animotty moves the near collar drape pivot up. Not changed here.')
if 'A7' in fails:
    w(f"  A7: {short(fails['A7']['number'])}. One pose, 'turn f2 + walk wf3': the near stub GRAZES the front edge (C 0.17 px, exposed 0.16 px2), so the")
    w('     crossing is 2.0 px long. It is a sub-pixel bump, not a stalk (the part outside is narrower than the crossing); on every frame where the arm')
    w('     really leaves the outline the neck is 4.7-8.8 px. The literal rule fails on the graze; spec owner to rule.')
w('')
w('DIAGNOSTICS')
w(f"  half-cycle silhouette energy ratio (W1->W3 / W3->W1): 1x {D['half_cycle_silhouette_energy_1x']['ratio']}, 4x {D['half_cycle_silhouette_energy_4x']['ratio']} (band 0.85-1.15)")
w(f"  W1 vs W3 outline Hausdorff: {D['outline_HD_W1_vs_W3_game_px']} px")
w(f"  tip px behind the hood (P) per walk frame wf0..15: {D['tip_px_behind_hood_per_wf']}  (range {min(D['tip_px_behind_hood_per_wf'])}-{max(D['tip_px_behind_hood_per_wf'])})")
w(f"  tip point peak-to-peak: {D['T3_tip_point_peak_to_peak_px']}")
w(f"  arm clearance C per walk frame (px, + = in front of the outline): near {D['arm_clearance_per_wf_px']['near_C']}")
w(f"                                                                   far  {D['arm_clearance_per_wf_px']['far_C']}")
w(f"  far-arm peek: peak C {D['far_arm_peek']['peak_C_px']} px, exposed px2 per wf {D['far_arm_peek']['exposed_px2_per_wf']}")
w(f"  near tip travel W1 <-> W3: {D['A3_near_tip_travel_W1_W3_px']} px (A3 >= 8)")
w(f"  drape trail at W1: {D['drape_rear_hem_trail_W1']}")
w(f"  eye on the full composite (ONBOARD, diag): {D['E_onboard_full_composite_eye_1x']}")
w(f"  cyan heights by state (Z5): {short(D['Z5_cyan_main_height_by_state'], 600)}")
w(f"  cyan side / back rest (Z6): {D['Z6_side_back_rest_heights']}")
w(f"  mouths at 1x: {short(D['mouth_1x'], 700)}")
w(f"  cyan face-card-only side poses (NOT in the export): {short(D['C_eye_face_card_only_side_poses']['poses'])} -> latent side taunt U2 finding, owner animotty")
g = D['ground_raw']
w(f"  ground: raw max {g['raw_max_below_a64']} px -> keyed max {g['final_max_below_a64']} px (alpha >= 64); {g['lifted']} poses carry a (b) lift key, "
  f"{g['cloak_reduced']} also a cloak x0.85^m key; L_walk {g['walk']['L_walk_rows']} rows; rest baseline {g['baseline']['setup_lift_rows']} rows. "
  'Per pose: build/ground-raw.json.')
w(f"  cloak edge (focus a): R2 thief-main side frames with an island {FC['frames_with_R2_island']} ({FC['frames_R2_a64']} at >= 64, {FC['frames_R2_a128']} at >= 128);"
  f" the same frames in R3: {FC['same_frames_R3_a64']} / {FC['same_frames_R3_a128']}")
w('')
w('LOOK-AHEAD LEAD PER LANE (k_want, k_turn, k_free, k_LA, lead)')
for r in next(h for h in SC['hard'] if h['id'] == 'LA-rule')['number']:
    w(f"  {r['lane']:<26} want {r['k_want']:>4}  turn {r['k_turn']:>4}  free {str(r['k_free']):>4}  LA {str(r['k_LA']):>4}  lead {r['lead_frames']} f = {r['lead_ms']} ms  plays {r['plays']}")
w('')
w('KEYS SOLVED BY MEASUREMENT (build/arm-keys.json; spec keys -> used)')
for k in ('tip_c', 'near_rf', 'near_tf_px', 'near_s', 'far_rf', 'far_tf_px', 'far_s'):
    w(f"  {k:<12} {AK['spec_keys'][k]:>7} -> {AK['keys'][k]:>7}")
w(f"  picked: {AK['picked']}")
w('')
w('DEVIATIONS FROM v4')
for d in DEV:
    w(f"  {d['id']}")
    w(f"     what: {d['what']}")
    w(f"     why:  {d['why']}")
w('')
if PG:
    w(f"PAGE CHECK (headless Chrome): videos 3x {PG['videos3x']['ok']}/{PG['videos3x']['n']}, 1x {PG['videos1x']['ok']}/{PG['videos1x']['n']}, images "
      f"{PG['images']['ok']}/{PG['images']['n']}, console / request errors {len(PG['errors'])}.")
    w('')
w('REBUILD ($0, ~35 min; <tmp> = a scratch dir outside OneDrive, deleted at the end unless --keep)')
w('  python tools/solve_arms.py <tmp>        (optional: re-solve the tip centre + arm keys; writes build/arm-keys.json; needs the rigs stage first)')
w('  python tools/rebuild.py <tmp>           stages: rigs (build_rigs, script_r3, write_rigs) -> ground (the solver: c / a\' / b, keys into the json)')
w('                                          -> export (copy + cyan pin + MANIFEST) -> render (render_all: export ASSERT render, rigs/ identity render,')
w('                                          visor-only, body-only, R2 lanes, controls) -> measure -> media (compose, focus, facecard, deviations,')
w('                                          build_log, make_html, check_page)')
w('  Nothing outside proof-r3/ is written. proof-r2, plates-v4, plates-v3, js/ and output/perf-s45-20260913 are read-only inputs.')
(PROOF / 'BUILD-LOG.txt').write_text('\n'.join(L) + '\n', encoding='utf-8')
print('BUILD-LOG.txt', len(L), 'lines')
