# -*- coding: utf-8 -*-
"""S49 r3 - D4 (orchestrator 2026-09-26): the L2 cut edge on the NEW r2 cell look_f_l front wf4 (pose 6d483fad14cf; F_cloak-L straight run
2.83 game px at x +11.8..13, y -26.9..-24.3 from the root, rim median 76 vs 22). Fix: the SMALLEST key change on that cell only.

Constraint: the look-ahead may change HEAD bones only (proof-r3c script_r3.la_identity: with the LA off, every non-head bone is identical),
so the key is a head key: the LA-F-L hood translate x (la_apply: -1.0) or rotation (la_apply: +2.0), on the wf4 cell only.
Sweep (one channel at a time, smallest first): hood dx in +0.1 steps up to +1.0 (back toward the centre), hood dr in -0.25 steps to -2.0;
each candidate is a pose in a scratch copy of the r2 thief export, judged by gateotty's instrument (s49_gv.instrument). The chosen key is
the smallest |change| (dx in rig units vs dr in deg compared by the hood-edge displacement at the run: dx moves the edge 1:1, dr moves it
r * pi/180 with r = the run's distance from the hood pivot) whose cell has 0 hidden straight runs, 0 islands, ground ok, and no new run.
-> build/d4.json (+ proof/d4-before-after-12x.png)
"""
import json, math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
import s49_lib as L
import s49_label as LB
import s49_actions as X
import s49_gv as GV
import write_rigs as W

OLD = '6d483fad14cf'


def cand_pid(dx, dr):
    X.D4.update(hood_dx=dx, hood_dr=dr)
    ch, att = X.la_cell(4, 'F', 'LA-F-L')
    pid = LB.S.tpose('F', ch, (), att, 'walk', LB.S.walk_gen('F', 4, 'LA-F-L'))
    X.D4.update(hood_dx=0.0, hood_dr=0.0)
    return pid


def solve(tmp):
    tmp = Path(tmp)
    assert cand_pid(0.0, 0.0) == OLD, 'the D4 zero candidate is not the r2 pose'
    cands = [('dx', round(0.1 * i, 2)) for i in range(1, 11)] + [('dr', round(-0.25 * i, 2)) for i in range(1, 9)]
    pids = {}
    for kind, v in cands:
        pids[(kind, v)] = cand_pid(v if kind == 'dx' else 0.0, v if kind == 'dr' else 0.0)
    doc = json.loads((L.SRC_EXPORT / 'thief' / 'thief-proof.json').read_text(encoding='utf-8'))
    slot_index = {s['name']: i for i, s in enumerate(doc['slots'])}
    for p in set(pids.values()):
        doc['animations']['p_' + p] = W.anim_entry(LB.S.STORE.poses['thief'][p], 'thief', slot_index, 0.0, 0)
    jp = tmp / 'd4_doc.json'
    jp.write_text(json.dumps(doc), encoding='utf-8')
    judge = [OLD] + sorted(set(pids.values()))
    res, D = GV.instrument(tmp, 'd4', jp, L.SRC_EXPORT / 'thief' / 'images', judge, {p: 'front' for p in judge})
    old = res[OLD]
    old_run = old['runs'][0] if old['runs'] else None
    # hood pivot -> run distance (for comparing dx and dr on one scale: the edge displacement at the run, game px)
    hb = D.rec[OLD]['bones']['F_hood']                            # [worldX, worldY, a, b, c, d, ...] (render_r3bv.mjs)
    px, py = D.to_img(hb[0], hb[1])
    bb = old_run['run_bbox_game_px_from_root'] if old_run else None
    if px is not None and bb:
        rx = (bb[0] + bb[2]) / 2 * 12 + 70 * 12; ry = (bb[1] + bb[3]) / 2 * 12 + 108 * 12
        arm = math.hypot(rx - px, ry - py) / 12.0                  # game px
    else:
        arm = 12.0
    g2r = 55.0 / 45.0
    rows = []
    for (kind, v), p in pids.items():
        r = res[p]
        disp = abs(v) / g2r if kind == 'dx' else abs(math.radians(v)) * arm        # game px of hood-edge travel at the run
        clean = (not r['runs']) and r['islands_a64'] == 0 and r['islands_a128'] == 0 and r['ground_a64_px'] <= 0.40 and r['hole_max_a128_px2'] <= 0.5
        rows.append({'kind': kind, 'value': v, 'pid': p, 'edge_travel_gpx': round(disp, 3), 'runs': r['runs'], 'islands': [r['islands_a64'], r['islands_a128']],
                     'ground_a64_px': r['ground_a64_px'], 'clean': clean})
    ok = sorted([r for r in rows if r['clean']], key=lambda r: (r['edge_travel_gpx'], r['kind']))
    assert ok, 'no D4 candidate removes the run: plateotty procedural rim ($0) is the next step'
    best = ok[0]
    X.D4.update(hood_dx=best['value'] if best['kind'] == 'dx' else 0.0, hood_dr=best['value'] if best['kind'] == 'dr' else 0.0)
    rep = {'what': 'D4: smallest head key on look_f_l front wf4 that removes the hidden straight F_cloak-L run (gateotty instrument)',
           'before': {'pid': OLD, 'runs': old['runs'], 'islands': [old['islands_a64'], old['islands_a128']], 'ground_a64_px': old['ground_a64_px']},
           'hood_pivot_to_run_gpx': round(arm, 2), 'sweep': sorted(rows, key=lambda r: (r['kind'], abs(r['value']))),
           'chosen': {k: best[k] for k in ('kind', 'value', 'pid', 'edge_travel_gpx')},
           'key': {'F_hood translate x': f"{-1.0 + (best['value'] if best['kind'] == 'dx' else 0.0):+.2f} (la_apply -1.00)",
                   'F_hood rotate': f"{2.0 + (best['value'] if best['kind'] == 'dr' else 0.0):+.2f} deg over the walk (la_apply +2.00)"},
           'scope': 'the look_f_l front wf4 cell only; every other LA-F-L cell (and every r2 pose) keeps its r2 key'}
    L.jw(L.OUT / 'build' / 'd4.json', rep)
    before_after(D, OLD, best['pid'], old_run)
    print('D4', rep['chosen'], 'before runs', len(old['runs']))
    return rep


def before_after(D, old, new, run):
    """12x composites of the cell (before | after) around the run, on a dark plate; the run marked magenta on 'before'."""
    ims = []
    for p in (old, new):
        a = D.rgba(p).astype(np.float32) / 255.0
        bg = np.array([0.16, 0.15, 0.24], np.float32)
        flat = a[..., :3] * a[..., 3:4] + bg * (1 - a[..., 3:4])
        if run and p == old:
            b = run['run_bbox_game_px_from_root']
            x0, y0, x1, y1 = [int(round(v * 12)) for v in (b[0] + 70, b[1] + 108, b[2] + 70, b[3] + 108)]
            flat[y0:y1 + 1, x1 + 3:x1 + 6] = [1.0, 0.0, 1.0]
        cx, cy = 70 * 12 + 12 * 12, 108 * 12 - 25 * 12
        crop = flat[cy - 150:cy + 150, cx - 150:cx + 150]
        ims.append(Image.fromarray((np.clip(crop, 0, 1) * 255 + 0.5).astype(np.uint8)))
    W_, H_ = ims[0].size
    can = Image.new('RGB', (2 * W_ + 12, H_ + 22), (18, 14, 18))
    can.paste(ims[0], (0, 22)); can.paste(ims[1], (W_ + 12, 22))
    d = ImageDraw.Draw(can)
    d.text((4, 4), f'BEFORE r2 {old} (run marked)', fill=(235, 235, 235)); d.text((W_ + 16, 4), f'AFTER r3 {new}', fill=(235, 235, 235))
    out = L.OUT / 'proof' / 'd4-before-after-12x.png'
    out.parent.mkdir(parents=True, exist_ok=True)
    can.save(out)
