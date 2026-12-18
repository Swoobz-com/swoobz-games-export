# -*- coding: utf-8 -*-
"""S49 r4 RESUME (rigotty, 2026-09-28): is B-3c (break B front f12-f22: the mitt top >= 2 game px above the visor glow top, TARGET) reachable
inside the v5.1 solve window (B2 r = 158 +- 6)? Measures the B-3c number with the r4 instrument (s49_r4.measure51, isolation renders SS 12)
at B2 r = 152 / 158 / 164, everything else = the r4 state. Writes build/b3c-bound.json. No export / sheet is touched.
  python output/cast-s49-sheets-r4/tools/s49_b3c.py
"""
import sys, os, json, shutil, tempfile
from pathlib import Path
sys.dont_write_bytecode = True
os.environ['PYTHONDONTWRITEBYTECODE'] = '1'
import s49_lib as L
import s49_r4 as R4
import s49_actions as X


def main():
    L.guard()
    R4.restore(write=False)
    tmp = Path(tempfile.mkdtemp(prefix='s49r4b3c_'))
    rep = {'what': 'B-3c mitt top above the visor glow top (game px, + = above) on break B front f12-f22 vs the B2 stub-L r (v5.1 window +-6)', 'trials': {}}
    b2 = X.V51['bB']['B2']
    try:
        for r in (b2 - 6.0, b2, b2 + 6.0):
            X.V51['bB']['B2'] = r
            rows, _, _ = R4.measure51(tmp, f'b3c{int(r)}', ('bB',))
            v = {n: rows[f'bB{n}'].get('mitt_top_above_visor_glow_top_gpx') for n in range(12, 23)}
            rep['trials'][str(r)] = {'per_frame': v, 'min': min(v.values()), 'B-3 depth f12-f22 min': min(rows[f'bB{n}']['L']['depth_gpx'] for n in range(12, 23))}
            print(r, rep['trials'][str(r)], flush=True)
        X.V51['bB']['B2'] = b2
        rep['reachable'] = any(t['min'] >= 2.0 for t in rep['trials'].values())
        L.jw(L.OUT / 'build' / 'b3c-bound.json', rep)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
        print('tmp deleted', not tmp.exists())


if __name__ == '__main__':
    main()
