"""gateotty: 'no hidden or cut edge on the outline' (spec v2 §0.1 tears). The raw flag (outline px whose top texel is a soft plate edge that was
hidden at rest) also fires on a far cloak's or a raised stub's painted edge, so a CUT is scored as a STRAIGHT run: a connected flagged outline
component (8-connectivity, hi-res) whose points fit a line with RMS <= 1 hi-res px (0.083 game px) over >= 2 game px of extent.
Must-fail control: cyan poses with bottom-wave + body-skirt hidden (the body's internal flat bottom cut becomes the outline).
usage: python cut_edges.py <gv_r2 dir>"""
import json, sys, gzip
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
W = Path(sys.argv[1]); OUT = Path(__file__).resolve().parents[1] / 'data'
SS = 12
def straight_runs(D, key, Wd, Hd, excl_ids=()):
    a = np.asarray(Image.open(D / f'{key}.png').convert('RGBA'))[..., 3] >= 128
    raw = gzip.decompress((D / f'{key}__bits.gz').read_bytes()); N = Wd * Hd
    idb = np.frombuffer(raw[8 * N:], np.uint8).reshape(Hd, Wd, 3)
    top = idb[..., 0].astype(int) - 1
    fl = a & ~ndi.binary_erosion(a) & (idb[..., 2] > 127)
    if len(excl_ids): fl &= ~np.isin(top, list(excl_ids))
    lab, n = ndi.label(fl, structure=np.ones((3, 3)))
    best = 0.0; runs = []
    for i in range(1, n + 1):
        ys, xs = np.nonzero(lab == i)
        if len(xs) < 2 * SS: continue
        P = np.stack([xs, ys], 1).astype(float); P -= P.mean(0)
        u, s, vt = np.linalg.svd(P, full_matrices=False)
        ext = np.ptp(P @ vt[0]) / SS; rms = s[1] / np.sqrt(len(P)) / SS
        if ext >= 2.0 and rms <= 1.0 / SS:
            runs.append((round(ext, 2), round(rms, 3), int(np.bincount(top[lab == i][top[lab == i] >= 0]).argmax()))); best = max(best, ext)
    return best, runs
res = {}
RUNS = json.loads((W / 'cf' / 'runs.json').read_text())
for rig in ('thief', 'cyan'):
    poses = json.loads((W / 'cf' / f'poses-{rig}-ext.json').read_text())
    for part in ('ship', 'ext', 'ctl'):
        D = W / 'render' / f'{rig}-{part}'
        if not D.exists(): continue
        st = json.loads((D / 'stats.json').read_text()); sidx = {n: i for i, n in enumerate(st['slots'])}
        for key in st['rec']:
            if key.endswith('__body'): continue
            pid = key.split('__')[0]
            ex = [sidx[s] for s in ((poses.get(pid) or {}).get('att') or {}) if s in sidx]
            best, runs = straight_runs(D, key, st['W'], st['H'], ex)
            res[f'{rig}:{key}'] = {'straight_cut_max_game_px': best, 'runs': [(e, r, st['slots'][s]) for e, r, s in runs]}
shown = {}
for n, fr in RUNS.items():
    if n.endswith('|act'):
        rig = 'cyan' if n.startswith(('cyan', 'I-12', 'I-13', 'I-14')) else 'thief'
        for r in fr: shown.setdefault(f"{rig}:{r['pid']}", f"{n[:-4]} k{r['k']} {r['state']}")
REST = json.loads((W / 'cf' / 'rest.json').read_text())
out = {'control_must_fail': {k: v for k, v in res.items() if k.endswith('__ctl')},
       'rest_validation': {f'{rig} {v}': res[f'{rig}:{pid}'] for rig, vv in REST.items() for v, pid in vv.items()},
       'shown_offenders': {shown[k]: v for k, v in res.items() if k in shown and v['straight_cut_max_game_px'] > 0},
       'shown_max': {rig: max([res[k]['straight_cut_max_game_px'] for k in shown if k.startswith(rig)]) for rig in ('thief', 'cyan')}}
(OUT / 'cut_edges.json').write_text(json.dumps(out, indent=1))
print(json.dumps(out['control_must_fail'])); print(json.dumps(out['rest_validation'])); print(out['shown_max'])
for k, v in out['shown_offenders'].items(): print(k, v)
