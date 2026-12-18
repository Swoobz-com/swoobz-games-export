"""gateotty: look-ahead OFF -> body identical (v3 §1.2 hard). For each of the 10 thief runs, MY la=False run vs the shipped (la=True) run:
(1) data: root pos, walk index, turn frames identical on every frame;
(2) pixels, body only: my renders with the head slots hidden (hood, hood-tip, visor, visor-clip; the full pose's ground post-pass replayed)
    byte-identical for every frame whose pose differs;
(3') strict: differing px where NO head slot changed the composite in either pose (full vs body-only render) must be 0.
(3) pixels, full: every composite px that differs (|d| > 0) lies inside the union of the head slots' coverage in both poses (my rasterizer,
    texel alpha >= 64), dilated by 2 hi-res px; reported as px outside.
Must-fail control: the same test between two different walk frames of one run (body differs) must report outside px > 0.
usage: python la_ident.py <gv_r2 dir>"""
import json, sys, gzip, re
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
W = Path(sys.argv[1]); OUT = Path(__file__).resolve().parents[1] / 'data'; SS = 12
RUNS = json.loads((W / 'cf' / 'runs.json').read_text())
D = W / 'render' / 'thief-ship'; st = json.loads((D / 'stats.json').read_text()); Wd, Hd = st['W'], st['H']
head_ids = [i for i, n in enumerate(st['slots']) if re.match(r'^[FSB]_(hood|hood-tip|visor|visor-clip)$', n)]
def rgba(key): return np.asarray(Image.open(D / f'{key}.png').convert('RGBA')).astype(np.int16)
def headcov(pid):
    raw = gzip.decompress((D / f'{pid}__bits.gz').read_bytes()); N = Wd * Hd
    b64 = np.frombuffer(raw[4 * N:8 * N], np.uint32).reshape(Hd, Wd)
    m = np.zeros((Hd, Wd), bool)
    for i in head_ids: m |= ((b64 >> np.uint32(i)) & 1) > 0
    return m
def compare(p1, p2):
    A, B = rgba(p1), rgba(p2); d = np.abs(A - B).max(-1) > 0
    hc = ndi.binary_dilation(headcov(p1) | headcov(p2), iterations=2)
    return int(d.sum()), int((d & ~hc).sum())
out = {}
for name, act in RUNS.items():
    if not name.endswith('|act') or name.startswith(('cyan', 'I-12', 'I-13', 'I-14')): continue
    clip = name[:-4]; off = RUNS[f'{clip}|la_off']
    data_bad = [a['k'] for a, b in zip(act, off) if not (a['pos'] == b['pos'] and a['wf'] == b['wf'] and
                [e for e in a['events'] if e[0] == 'turn'] == [e for e in b['events'] if e[0] == 'turn'] and a['view'] == b['view'] and a['flip'] == b['flip'])]
    pairs = sorted({(a['pid'], b['pid']) for a, b in zip(act, off) if a['pid'] != b['pid']})
    body_max = 0; full_out = 0; full_px = 0; strict = 0
    for p1, p2 in pairs:
        b1, b2 = rgba(p1 + '__body'), rgba(p2 + '__body'); body_max = max(body_max, int(np.abs(b1 - b2).max()))
        n, o = compare(p1, p2); full_px = max(full_px, n); full_out = max(full_out, o)
        F1, F2 = rgba(p1), rgba(p2); d = np.abs(F1 - F2).max(-1) > 0
        headpx = (np.abs(F1 - b1).max(-1) > 0) | (np.abs(F2 - b2).max(-1) > 0)   # where a head slot changed the composite in either pose
        strict = max(strict, int((d & ~headpx).sum()))
    out[clip] = {'frames': len(act), 'frames_la_on_differs': sum(a['pid'] != b['pid'] for a, b in zip(act, off)), 'distinct_pairs': len(pairs),
                 'data_mismatch_frames': data_bad, 'body_only_max_abs_diff': body_max, 'full_diff_px_max': full_px, 'full_diff_px_outside_head_max': full_out, 'full_diff_px_where_no_head_drew_max': strict}
    print(clip, out[clip])
# must-fail control: two walk frames of thief-main (different body)
act = RUNS['thief-main|act']; wfp = [r['pid'] for r in act if r['state'].startswith('walk L wf')]
n, o = compare(wfp[0], wfp[3]); out['_control_two_walk_frames'] = {'pids': [wfp[0], wfp[3]], 'diff_px': n, 'outside_head_px': o}
print('control', out['_control_two_walk_frames'])
(OUT / 'la_ident.json').write_text(json.dumps(out, indent=1))
