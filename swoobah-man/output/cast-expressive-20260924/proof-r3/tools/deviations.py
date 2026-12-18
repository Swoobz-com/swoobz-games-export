"""PROOF ROUND 3 · deviations from KEY-POSES v4, with the measured reason (writes build/deviations.json; numbers read from build/*.json)."""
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
(B / 'deviations.json').write_text(json.dumps(DEV, indent=1))
print(len(DEV), 'deviations')
