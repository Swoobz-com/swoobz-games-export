"""PROOF ROUND 3c · deviations = r3b list (R3b-D3 marked superseded) + the R3c entries.
PROOF ROUND 3b · deviations (r3's still-valid entries + the R3b ones) from KEY-POSES v4, with the measured reason (writes build/deviations.json; numbers read from build/*.json)."""
import json
from pathlib import Path

B = Path(__file__).resolve().parent.parent / 'build'
AK = json.loads((B / 'arm-keys.json').read_text())
GB = json.loads((B / 'ground-baseline.json').read_text())
GW = json.loads((B / 'ground-walk.json').read_text())
c = AK['candidates']
DEV = [
    {'id': 'R3-D1 tip flick centre -2 deg (keys -7 / +3 instead of -5 / +5)',
     'what': 'The +-5 flick, its lag (3 wf) and its eases are kept; the flick is centred 2 deg lower on the plate axis (tip_c = -2, inside the +5 envelope).',
     'why': f"Measured in the real leaned walk (body +4, hood 6.5 / 4.0): at the spec keys the tip protrudes P max {c['tip+0']['P_max']} px (HARD B1 <= 5.0) "
            f"and exposes {c['tip+0']['tip_exposed_max']} px2 (B2 <= 10). plateotty's sweep had no body lean. At -2: P max {c['tip-2']['P_max']}, "
            f"mean {c['tip-2']['P_mean']} (T1 3.0-4.0), min {c['tip-2']['P_min']} (T2 >= 2.5), exposed {c['tip-2']['tip_exposed_max']}. -1 still gave "
            f"{c['tip-1']['P_max']} (no margin). build/arm-keys.json holds every candidate."},
    {'id': 'R3-D2 near arm W1 rf -45 -> -47.5 (tf 2.8 px and stretch 1.15 as the spec)',
     'what': 'The near stub reaches 2.5 deg further on step 1, inside A10 (rf >= -50).',
     'why': f"At the spec keys A1 = {c['near-45.0_2.8']['A1_near_peak_C_W1pm2']} px (< 2.0). -47.5 / 2.8 gives {c['near-47.5_2.8']['A1_near_peak_C_W1pm2']} px "
            "with A5-A8 holding on all 16 frames. P7 (a longer plate) is not needed."},
    {'id': 'R3-D3 stop X2 side hood-tip +6 -> +4',
     'what': 'The v3 stop key X2 carries the tip at +4 deg instead of +6 (the envelope asked <= +5; +5 was tried first).',
     'why': 'The stop hood is at rf +9 (outside plateotty\'s 0 / 4 / 6.5 sweep): with +5 the stop f4 tip exposed 10.01 px2 > the HARD B2 bound 10. +4 keeps B2 at 9.84.'},
    {'id': 'R3-D4 far arm W3 rf -40 -> -45, tf 2.4 -> 2.6 px (stretch 1.10 as the spec) = the most visible legal keys; A2 still a MISS',
     'what': f"Far-arm peak clearance {c['far-45.0_2.6']['A2_far_peak_C_W3pm2']} px (target 1.0-2.0), exposed {c['far-45.0_2.6']['far_exposed_max']} px2.",
     'why': "Solved inside A10 by measurement (plateotty caveat 2). tf 2.8 at -45 reached 0.58 px but failed A9 on some frame (component count, attach or window). "
            "The far arm needs more reach than A10 allows or a plate change; not forced (spec: metrics are diagnostics). The judge may prefer near-arm-only (C-3)."},
    {'id': 'R3-D5 rest baseline (c) not written',
     'what': 'No uniform setup lift; every idle pose carries its own (b) lift key instead.',
     'why': f"The raw idle f0 sinks {GB['rest_idle_f0_rows_below_before']} rows (F / S / B, 1/12 px) at alpha >= 64: {GB['rows_needed_for_every_rest']} rows "
            "would be needed, above (c)'s 3-row (0.25 px) cap, and a uniform lift would float the side rest (1 row). (c) is conditional in the spec."},
    {'id': 'R3-D6 L_walk = 0',
     'what': 'The constant lean lift of the side walk is zero rows.',
     'why': f"With the drape no hem corner digs: the raw 16 walk frames read {GW['raw_rows_below_per_wf']} rows below the ground (<= 4 rows = 0.333 px is rule G). "
            "The body still rises 0.33 px at passing (the v3 W2 / W4 key), equal in both halves."},
    {'id': 'R3-D7 drape = WORLD-horizontal shear',
     'what': 'The cloak / hem angle t is realised as cloak world = Sh(tan t) . body, decomposed into Spine rotate + scale + shearY (write_rigs.py).',
     'why': 'The spec formula (shearY t, scaleY 1/cos t in the parent frame) is horizontal in the BODY frame; the side body leans +4 deg, so hem vertices would '
            'move 0.07 x the trail vertically. The world form keeps every hem vertex at its world y exactly (the spec\'s |dy| <= 0.1).'},
    {'id': 'R3-D8 far stub zeroed in the start / turn overlays and every non-walk side clip',
     'what': 'S_stub-R = rf 0 / tf 0 outside the side walk (and it settles to 0 in the stop (c) mix).',
     'why': 'v1\'s tables carried side stub-R values (idle +20, spin +30, start +15 ...) for a bone that had no slot until v4; v4 §1.2 keeps the far stub hidden there (A9).'},
    {'id': 'R3-D9 face-card-only cyan side poses are not in the export',
     'what': 'The cyan SIDE perk o / perk grin / taunt U2 face-card poses render from a scratch copy of the export doc (+ these 3 animations).',
     'why': 'No game timeline produces a side perk (the perk is a front idle insert). Their eye leaves the dome (0.8-3.1 px2; two are R2\'s own face-card pose ids): '
            'reported as a latent finding for the side taunt U2 (in no proof lane), owner animotty; the taunt is unchanged in v4.'},
    {'id': 'R3-D10 E1 / E3 instrument',
     'what': 'E3 (HARD) and E1 (TARGET) use plateotty\'s gate method: the visor-only render, 1x box-down at 5 phases, premultiplied-luminance core; the '
             'full-composite cyan-glow component (plateotty\'s ONBOARD reading) is reported as a diagnostic.',
     'why': 'On the full composite the eye and the smile end merge at some phases (a 20 px component), which is not the eye.'},
    {'id': 'R3-D11 cyan I-12 / I-13 / I-14 not re-rendered',
     'what': 'The page plays proof-r2\'s own videos for them.',
     'why': 'Spec §3: every R3 pose id equals R2\'s and the cyan unit is unchanged (0.5 game px per rig unit), so the R3 lane is the R2 lane.'},
    {'id': 'R3-D12 k_turn of a cancelled look-ahead',
     'what': 'For I-15 (cancelled: the lane goes straight) k_turn = the frame the root reaches the junction cell.',
     'why': 'The spec defines k_turn by the turn clip; a cancelled want has no turn, the junction cell bounds the look-ahead the same way.'},
]
RETIRED = {'R3-D4': 'far arm keys: retired by ruling R1 (far arm dropped)', 'R3-D8': 'far stub zeroed: retired by R1 (no far stub)',
           'R3-D9': 'face-card-only cyan side poses: replaced (the side grin shown is the reachable side taunt, in the export)',
           'R3-D11': 'I-12 / I-13 reuse R2 files; I-14 is re-rendered (it shows the grin, whose plate changed)'}
DEV = [d for d in DEV if d['id'].split(' ')[0] not in RETIRED]
SC = json.loads((B / 'selfcheck.json').read_text()) if (B / 'selfcheck.json').exists() else {'diag': {}}
RS = json.loads((B / 'rest-pids.json').read_text())
DEV += [
    {'id': 'R3b-D1 far arm dropped (ruling R1)',
     'what': 'No S_stub-R slot, attachment, image or key in the export; the S_stub-R bone stays, slotless and unkeyed, exactly as v3 / R2. A2, A9 and the far A10 rows are retired.',
     'why': 'R1: the far arm was invisible at 1x and 3x (judge k114-k124; gateotty A2 0.33 px); near-arm-only restores the v3 design (v2 M6).'},
    {'id': 'R3b-D2 R5 eye offset 0.4 -> 0.7 rig units',
     'what': 'The cyan side taunt U2 / U2e face (eye) moves 0.7 rig units inward (face x 2.0 -> 1.3), front and back unchanged.',
     'why': 'Solved by measurement against the HARD rule (eye off the dome = 0) over all 38 side taunt frames: 0.4 -> 0.146 px2, 0.5 -> 0.062, 0.6 -> 0.007, '
            '0.7 -> 0. The ruling named the knob (~0.4) and the target (0); the target wins. Mouth stays inside the dome (M-d 0).'},
    {'id': 'R3b-D3 R4 as a key: side turn Q2 near-stub key rf -4 -> -3 (SUPERSEDED by R3c-D2: its A7 figure 3.08 was refuted by gateotty r3b)',
     'what': 'The Q2 key of the turn overlay (turn f3) of the side near stub eases 1 deg; the f2 sample moves from -2.44 to -1.56 deg, f3 -4 -> -3, f4 -1 -> -0.75.',
     'why': 'R4 asks to ease the turn-f2 arm key ~1 deg so A7 passes; f2 is sampled between the f0 and f3 keys, so the f3 key is the one that sets it. '
            'The rule A7 is unchanged; it now reads one crossing run >= 3.08 px on every side pose of the export.'},
    {'id': 'R3b-D4 the export gains the full idle cycles and the cyan side taunt',
     'what': f"thief: every idle frame f0-f26 in F / S / B (poses the game plays; {sum(len(v) for v in RS['thief_idle_all'].values())} frames, deduplicated by pose id); "
             f"cyan: every side taunt frame f0-f37 ({len(RS['cyan_side_taunt'])}).",
     'why': 'R3 gates every pose the game can play; R9 defines a cut edge against rest AND idle, so the idle cycle must be in the gated file; the side taunt is '
            'reachable (gateotty N2) and is the subject of R5.'},
    {'id': 'R3b-D5 R9 visibility construction',
     'what': 'A texel counts as SEEN in rest / idle when it is the top slot at alpha >= 26 OR its alpha x the remaining transmittance of the layers above >= 26/255 '
             '(so a collar texel under the soft AA fringe of the hood is seen), dilated 3 texels, union over rest + 27 idle frames per view. The top-slot-only reading '
             '(gateotty r3) is reported next to it as L2-top.',
     'why': 'R9 says hidden = hidden in rest AND idle. The back-stop B_cloak runs sit under the AA fringe of the hood at rest (plateotty: median remaining '
            'transmittance 119/255): visible, i.e. painted outline under R9. Key variants tried on the back stop (c) (collar hard / half, hood soft, hood squash '
            '1.02 / 1.04, hood drop x0.5 / x0.7, collar clamp 0.75 / 1.0) only moved the top-slot flag between frames: a wobble, so no key was changed.'},
    {'id': 'R3b-D6 R10 items judged under R9, no key change',
     'what': 'F_cloak-R (front LA-R wf11) and S_cloak-R (turn f1 + walk wf1, I-5 k58-59 / I-15 k49) read 0 runs under R9: their edge texels show in the idle cycle '
             '(plateotty: eroding them changed 28 / 7 idle frames). B_cloak: see R3b-D5.',
     'why': 'R10: judge under R9 first; fix with a key only if hidden. None of the three is hidden in rest + idle.'},
    {'id': 'R3b-D7 proof-vs-export identity (R8)',
     'what': 'The rigs/ copy render is replaced by a determinism check (every 7th export pose re-rendered in a second process from a second byte copy of export/: '
             '0 PNG differ). The cross-renderer tolerance (gateotty r3): <= 6/255 alpha on AA seam px at 12x, <= 0.06/255 at 1x.',
     'why': 'R8 withdrew "byte-identical": two copies of the same bytes through one renderer prove determinism, not identity with another renderer.'},
    {'id': 'R3b-D8 face card',
     'what': 'calm smile | R2 grin | R3b grin per view. Front = perk f18; side = taunt U2 f27 (the side grin the game can reach). R2 grin tiles = the export doc with '
             'plates-v3 grin plates and the R2 keys (s 1.00; side eye without R5), rendered in scratch.',
     'why': 'The user asked for R2 next to R3b; the perk is a front-view idle insert, so a side perk grin is not a game state.'},
]
QS = json.loads((B / 'q2-sweep.json').read_text()) if (B / 'q2-sweep.json').exists() else {'runs': {}}
import anim_r3 as _R
_sw = '; '.join(f"rf {r['Q2_rf_deg']:+.2f}: A7 {'PASS' if r['A7_all_side']['PASS'] else 'FAIL'} (" + ', '.join(
    f"{k.split(' (')[0]} C {v['C_near']} neck {v['A7_neck_v1']} base {v['A7_base_v4']}" for k, v in r['turn'].items() if k.startswith(('turn f1', 'turn f2', 'turn f3')) and v['C_near'] > 0) + ')'
    for e, r in sorted(QS['runs'].items(), key=lambda kv: float(kv[0])))
DEV += [
    {'id': 'R3c-D1 plates-v4c front/stub-L wired (ruling R11)',
     'what': 'The front sleeve plate carries the painted light rim on its underside (plateotty, 102 texels RGB only); alpha, size, pivot, attachment and every key unchanged.',
     'why': 'gateotty r3b ruling (b): the celebrate f1 sleeve underside is hidden at rest + idle and lacked the rim; R11 classes a hidden edge with the rim as painted outline.'},
    {'id': f"R3c-D2 R12 key: side turn Q2 near-stub key rf -3 -> {-4 + _R.TURN_Q2_NEAR_EASE:+.1f}",
     'what': 'The one key of the turn overlay that sets the near arm at turn f1-f4 eases further back (brief: ~-1 deg); the f0 key, the timing and every other channel are unchanged. '
             'Shipped -0.5, not -1: at -1 turn f3 keeps a 1 hi-res px sliver (the thin-stalk case A7 targets). At -0.5 turn f2 and f3 read no exposure, but turn f1 + walk wf1 '
             'fails A7 literally (a wide crossing, main run 5.75 px, whose upper tip thins to a 1-hi-res-px sliver along the cloak edge and touches it in two more short places, 0.58 / 0.33 px). NO single value of this key passes A7 on every side pose (sweep below): '
             'reported for an orchestrator ruling, not tuned further. Jev (build/jev-q2-answer.json): MINUS_0_5 0.72 (conf 0.58), needs a ruling 0.86.',
     'why': 'R12: A7 by gateotty method (exposed part grown by 1 hi-res px; base of the exposed part) must pass at turn f2 AND f3. Sweep on gateotty own tools: ' + _sw},
    {'id': 'R3c-D3 cyan copied from r3b',
     'what': 'export/cyan and rigs/cyan are byte copies of proof-r3b/export/cyan (md5-asserted); the rebuild also regenerates cyan and records whether it matched.',
     'why': 'The brief: the cyan rig must stay byte-identical to r3b.'},
    {'id': 'R3c-D4 instruments per the rulings',
     'what': 'A7 = gateotty method (both neck and base >= 3.0 on every side pose with an exposed near stub; my r3b construction kept as a diagnostic); L2 = R9 COMP reading + R11 '
             'rim contrast (median edge-minus-inside, k 5, within 10 of the rest of that slot outline = painted outline); L1 passes under gateotty r3b ruling (a) with the literal numbers shown.',
     'why': 'ADDENDUM 2 (R11, R12) and gateotty r3b rulings (a), (c).'},
]
(B / 'deviations.json').write_text(json.dumps(DEV, indent=1))
print(len(DEV), 'deviations')
