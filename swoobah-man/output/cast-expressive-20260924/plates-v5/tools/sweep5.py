# -*- coding: utf-8 -*-
"""plateotty v5: rim GAIN sweep. Paints front/stub-L in scratch at each g (the shipped safe map data/safe_stub-L.npy and the run texels of
data/runs_before.json, both written by run5.py) and reads every target pose with gateotty's instrument: per-run rim delta (k5 / k6) vs the
rest of the stub outline. Nothing is shipped from here. usage: python tools/sweep5.py 0.5 0.7 0.9  -> data/gain_sweep.json (merged)"""
import sys, json, shutil, traceback
from pathlib import Path
import numpy as np
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import v5lib as V
import locate5 as LC
import paint5 as PT
import run5 as R


def main(gs):
    V.guard()
    skins, front, raised, lab = V.poses()
    rec, target, shared, protected = R.sets(skins, front)
    safe = np.load(V.V5 / 'data' / 'safe_stub-L.npy')
    runs0 = V.jr(V.V5 / 'data' / 'runs_before.json')
    tex = sorted({tuple(t) for r in runs0 if r['class'] == 'CUT' and r['slot'] == 'F_stub-L' for t in r['texels']})
    outp = V.V5 / 'data' / 'gain_sweep.json'
    out = V.jr(outp) if outp.exists() else {}
    sc = V.scratch()
    try:
        for g in gs:
            png = sc / f'stub-L_g{g}.png'
            plog = PT.paint(V.EXPORT / 'images' / 'front' / 'stub-L.png', safe, tex, g, png)
            src = V.make_copy(sc, f'g{g}', {'front/stub-L.png': png})
            res, D, runs = LC.locate(sc, f'g{g}'.replace('.', '_'), src, target, skins)
            rows = [(lab[r['pid']][0], r['delta_k5'], r['delta_k6']) for r in runs if r['slot'] == 'F_stub-L' and
                    any(tuple(t) in set(tex) for t in r['texels'])]
            d5 = [x[1] for x in rows if x[1] is not None]; d6 = [x[2] for x in rows if x[2] is not None]
            out[str(g)] = {'painted_texels': plog['rgb_changed_texels'], 'runs': rows, 'CUT_all_slots': [(lab[r['pid']][0], r['slot'], r['delta_k5']) for r in runs if r['class'] == 'CUT'],
                           'd5_min': min(d5), 'd5_max': max(d5), 'd6_min': min(d6), 'd6_max': max(d6),
                           'd5_within_pm10': sum(1 for v in d5 if abs(v) <= 10), 'n': len(d5)}
            print(g, {k: v for k, v in out[str(g)].items() if k not in ('runs',)})
            shutil.rmtree(src, ignore_errors=True)
        V.jw(outp, out)
        return 0
    finally:
        shutil.rmtree(sc, ignore_errors=True)


if __name__ == '__main__':
    try:
        sys.exit(main([float(x) for x in sys.argv[1:]]))
    except V.Paused as e:
        print('PAUSED:', e); sys.exit(3)
    except Exception:
        traceback.print_exc(); sys.exit(1)
