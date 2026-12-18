# -*- coding: utf-8 -*-
"""plateotty v5: gateotty's G5-3 instrument (the r3 s49_gv.instrument = proof-r3c/gvtools, run in place read-only) on a scratch export copy,
plus the run PIXELS (the instrument's own selection, re-derived with its exact code) mapped to PLATE texels through probe_v5.
locate(sc, tag, src, pids, skins) -> (rows, D, runs) ; runs = [{pid, slot, class, extent_px, delta_k5, delta_k6, texels:[[x, y], ...]}]"""
import sys
from pathlib import Path
import numpy as np
from scipy import ndimage as ndi
import v5lib as V

sys.path.insert(0, str(V.R3T))
import s49_gv as GV                                         # noqa: E402  (read-only import of the r3 instrument runner)

SS = 12


def run_pixels(D, p, swapped):
    """the instrument's run selection (s49_gv.instrument, verbatim thresholds): outline of a >= 128, COMP-unseen flag 8, minus swapped
    slots, 8-components >= 2 game px long and straight (rms <= 1/12 game px)."""
    a = D.alpha(p); b128, b64, top, fl = D.bits(p); mk = a >= 128
    outl = mk & ~ndi.binary_erosion(mk) & ((fl & 8) > 0)
    sw = [D.sidx[s] for s in swapped if s in D.sidx]
    if sw:
        outl &= ~np.isin(top, sw)
    lb, n = ndi.label(outl, structure=np.ones((3, 3)))
    out = []
    for i in range(1, n + 1):
        ys, xs = np.nonzero(lb == i)
        if len(xs) < 2 * SS:
            continue
        Q = np.stack([xs, ys], 1).astype(float); Q -= Q.mean(0); u, sv, vt = np.linalg.svd(Q, full_matrices=False)
        ext = np.ptp(Q @ vt[0]) / SS; rms = sv[1] / np.sqrt(len(Q)) / SS
        if ext >= 2.0 and rms <= 1.0 / SS:
            t = top[ys, xs]; t = t[t >= 0]; slot = D.slots[int(np.bincount(t).argmax())]
            out.append((ys, xs, round(float(ext), 3), slot))
    return out


def locate(sc, tag, src, pids, skins, probe_dir=None):
    res, D = GV.instrument(sc, tag, src / 'thief-proof.json', src / 'images', pids, skins)
    pd = probe_dir or V.run_probe(sc, f'probe_{tag}', src, pids, skins, sheet=False)
    import json
    tm = json.loads((Path(sc) / f'gv_{tag}' / 'tm_ex.json').read_text())
    runs = []
    for p in pids:
        rr = {(r['slot'], r['extent_px']): r for r in res[p]['runs']}
        for ys, xs, ext, slot in run_pixels(D, p, tm[p]['swapped_excluded']):
            r = rr.get((slot, ext))
            assert r is not None, (p, slot, ext)
            tex = []
            if slot in V.SLOTS:
                q, (tw, th) = V.probe_rec(pd, p, slot)
                pix = set((ys * D.W + xs).tolist())
                sel = np.array([int(v) in pix for v in q[:, 0]]) & (q[:, 3] > 0)
                tex = sorted({(int(np.floor(x)), int(np.floor(y))) for x, y in q[sel, 1:3]})
            runs.append({'pid': p, 'slot': slot, 'class': r['class'], 'extent_px': ext, 'hires_px': int(len(xs)),
                         'delta_k5': r['median_delta_k5'], 'delta_k6': r['median_delta_k6'], 'rim_run': r['rim_run'],
                         'rim_rest': r['rim_rest_of_slot_outline'], 'texels': [list(t) for t in tex]})
    return res, D, runs
