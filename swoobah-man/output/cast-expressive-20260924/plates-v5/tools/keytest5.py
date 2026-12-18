# -*- coding: utf-8 -*-
"""plateotty v5 - EVIDENCE ONLY (scratch json, never shipped): does plates-v5 unlock rigotty's hit key fix for X1?
rigotty's r3 sweep (build/fix.json 'hit_candidates_passing_sheet') found hit stub offsets that close the X1 sheet pocket but add a G5-3 root
cut, so none was taken. Here the same mirrored offsets (s49_actions.hit TWEAK: stub-R t += d, stub-L t_x -= d_x, weight 0.5 at f1 / f15,
1.0 on f2-f14) are written straight into the translate keys of a SCRATCH copy of the r3 json, with the r3 plate and with the v5 plate, and
judged by the same readings as run5 (sheet holes via the r3 bake path; gateotty's instrument for runs / rim / islands / raw holes).
usage: python tools/keytest5.py  -> data/keytest.json"""
import sys, json, shutil, traceback
from pathlib import Path
import numpy as np
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import v5lib as V
import locate5 as LC

CANDS = [(0.0, -0.5, 0.0), (0.0, -1.0, 0.0), (0.0, 0.0, -1.0)]          # (dr, dx, dy) = rigotty's first three sheet-passing hit candidates


def edit(src, hit, dr, dx, dy):
    jp = src / 'thief-proof.json'
    d = json.loads(jp.read_text(encoding='utf-8'))
    for n in range(1, 16):
        k = 0.5 if n in (1, 15) else 1.0
        a = d['animations']['p_' + hit[n]]['bones']
        for part, sg in (('F_stub-R', 1.0), ('F_stub-L', -1.0)):
            t = a[part]['translate'][0]; t['x'] = round(t['x'] + sg * dx * k, 6); t['y'] = round(t['y'] + dy * k, 6)
            r = a[part]['rotate'][0]; r['value'] = round(r['value'] + sg * dr * k, 6)
    jp.write_text(json.dumps(d), encoding='utf-8')


def main():
    V.guard()
    skins, front, raised, lab = V.poses()
    hit = V.record_pids('hit')
    plate = V.V5 / 'thief' / 'images' / 'front' / 'stub-L.png'
    assert plate.exists(), 'run run5.py first'
    sc = V.scratch(); out = {'what': __doc__.splitlines()[0], 'plate_v5_md5': V.md5(plate), 'cases': []}
    try:
        g = V.sheet_geo()
        for cand in [(0.0, 0.0, 0.0)] + CANDS:
            for ptag, swap in (('r3 plate', None), ('v5 plate', {'front/stub-L.png': plate})):
                tag = f"k{abs(hash((cand, ptag))) % 10**8}"
                src = V.make_copy(sc, tag, swap)
                if any(cand):
                    edit(src, hit, *cand)
                cells = V.render_sheet(sc, f'sh_{tag}', src, hit, skins)
                holes = [round(V.cell_gates(cells[p], g['root'])['hole_max_gpx2'], 3) for p in hit]
                res, D, runs = LC.locate(sc, tag, src, hit, skins)
                cuts = [(lab[r['pid']][0], r['slot'], r['extent_px'], r['delta_k5']) for r in runs if r['class'] == 'CUT']
                row = {'key (dr, dx, dy)': cand, 'plate': ptag, 'X1_sheet_max': max(holes), 'X1_per_frame': holes,
                       'raw_hole_max': max(res[p]['hole_max_a128_px2'] for p in hit), 'islands_a64': sum(1 for p in hit if res[p]['islands_a64']),
                       'G5-3_CUT': cuts, 'PASS_X1_and_X3': max(holes) <= 0.5 and not cuts}
                out['cases'].append(row)
                print(json.dumps({k: v for k, v in row.items() if k != 'X1_per_frame'})[:400])
                shutil.rmtree(src, ignore_errors=True)
        V.jw(V.V5 / 'data' / 'keytest.json', out)
        return 0
    finally:
        shutil.rmtree(sc, ignore_errors=True)


if __name__ == '__main__':
    try:
        sys.exit(main())
    except V.Paused as e:
        print('PAUSED:', e); sys.exit(3)
    except Exception:
        traceback.print_exc(); sys.exit(1)
