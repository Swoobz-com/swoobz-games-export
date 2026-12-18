"""P7 (M-R3b): per eaten dot, its luminance through the loop in the PNG and the DECODED full + reduced videos; fade shape, start gaps,
thief distance during the fade (engine emulator), wrap jumps, and a flash-pair count on the dot pixels."""
import json, math, subprocess, sys
import numpy as np
from scipy import ndimage
from vm_common import *
sys.dont_write_bytecode = True
sys.path.insert(0, str(GAME / 'output' / 'cast-s49-sheets-r4' / 'tools'))
import s49_sim as SIM
W, H = 1568, 846
on = load_u8(LIGHT / 'build' / 'board-desktop.png'); off = load_u8(LIGHT / 'build' / 'board-desktop-nomarks.png')
pm = np.abs(on.astype(int) - off.astype(int)).max(-1) > 6
lbl, n = ndimage.label(pm)
cents = ndimage.center_of_mass(pm, lbl, range(1, n + 1))
G = {(c['c'], c['r']): c for c in json.loads((LIGHT / 'build' / 'geometry-desktop.json').read_text())['cells']}
sched = json.loads((WORK / 'build-r3' / 'pellet-schedule-r3.json').read_text())
cells = [tuple(map(int, k.split(','))) for k in sched['eat_frame']]
blob_of = {}
for c in cells:
    g = G[c]; d = [math.hypot(cy - g['y'], cx - g['x']) for cy, cx in cents]
    i = int(np.argmin(d)); blob_of[c] = (i + 1, d[i])
def decode(path):
    p = subprocess.Popen(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-i', str(path), '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
    try:
        while True:
            b = p.stdout.read(W * H * 3)
            if len(b) < W * H * 3: break
            yield np.frombuffer(b, np.uint8).reshape(H, W, 3)
    finally:
        if p.poll() is None: p.kill()
        p.wait()
masks = {c: lbl == blob_of[c][0] for c in cells}
idx = {c: np.nonzero(masks[c]) for c in cells}
series = {src: np.zeros((NF, len(cells)), np.float32) for src in ('png', 'dec_full', 'dec_red')}
k = 0
for Fp, Fd, Rd in zip((load_u8(WORK / 'frames-r3' / 'desktop-full' / ('f%04d.png' % i)) for i in range(NF)),
                      decode(WORK / 'video-r3' / 'desktop-full.mp4'), decode(WORK / 'video-r3' / 'desktop-reduced.mp4')):
    if k % 60 == 0: stop_check()
    for src, img in (('png', Fp), ('dec_full', Fd), ('dec_red', Rd)):
        L, _ = Lstar_u8(img)
        for j, c in enumerate(cells):
            yy, xx = idx[c]; series[src][k, j] = L[yy, xx].max()
    k += 1
# thief positions from the engine emulator (same route as the maker; r1 setup)
setup = json.loads((WORK / 'build' / 'setup.json').read_text())
def expand(route):
    cs = [tuple(route[0])]
    for a, b in zip(route[:-1], route[1:]):
        dc, dr = int(np.sign(b[0] - a[0])), int(np.sign(b[1] - a[1])); c = tuple(a)
        while c != tuple(b):
            c = (c[0] + dc, c[1] + dr); cs.append(c)
    return cs
rc = expand(setup['thief_route'])
TF = SIM.run_thief(SIM.Path({c: (float(c[0]), float(c[1])) for c in rc}, rc), NF, face='D', k_in=0, breaks='schedule')
res = {'n_dots': len(cells), 'max_blob_match_dist_px': round(max(v[1] for v in blob_of.values()), 2)}
out = []
for j, c in enumerate(cells):
    rec = {'cell': list(c)}
    for src in ('png', 'dec_full', 'dec_red'):
        s = series[src][:, j]
        hi, lo = np.quantile(s, .95), np.quantile(s, .05)
        rng = hi - lo
        # the return: first frame (cyclically after the eat) where the dot rises through 10 % and 90 % of its range
        r0 = sched['return_frame']['%d,%d' % c]
        seq = [s[(r0 - 5 + i) % NF] for i in range(40)]
        f10 = next((i for i, v in enumerate(seq) if v >= lo + 0.1 * rng), None); f90 = next((i for i, v in enumerate(seq) if v >= lo + 0.9 * rng), None)
        rise = np.diff(seq[:30])
        rec[src] = {'range_L': round(float(rng), 1), 'fade_10_90_ms': round((f90 - f10) * 1000 / 60) if f10 is not None and f90 is not None else None,
                    'max_drop_during_rise_L': round(float(-rise[rise < 0].min()) if (rise < 0).any() else 0.0, 2),
                    'wrap_jump_L': round(float(abs(s[0] - s[719])), 2)}
    r0 = sched['return_frame']['%d,%d' % c]
    dmin = min(math.hypot(TF[(r0 + i) % NF]['pos'][0] - c[0], TF[(r0 + i) % NF]['pos'][1] - c[1]) for i in range(20))
    rec['thief_min_dist_tiles_during_fade'] = round(dmin, 2)
    out.append(rec)
starts = sorted(sched['return_frame'].values())
gaps = np.diff(starts + [starts[0] + NF]) * 1000 / 60
res['min_start_gap_ms'] = round(float(gaps.min()), 1)
res['max_starts_in_any_1s'] = int(max(sum(1 for s in starts if (s - t) % NF < 60) for t in range(NF)))
for src in ('png', 'dec_full', 'dec_red'):
    fz = [o[src]['fade_10_90_ms'] for o in out if o[src]['fade_10_90_ms'] is not None]
    res[src] = {'fade_10_90_ms_range': [min(fz), max(fz)] if fz else None, 'n_fades_found': len(fz),
                'max_drop_during_rise_L': max(o[src]['max_drop_during_rise_L'] for o in out),
                'dots_wrap_jump_gt10L': sum(o[src]['wrap_jump_L'] > 10 for o in out), 'max_wrap_jump_L': max(o[src]['wrap_jump_L'] for o in out)}
res['thief_min_dist_tiles'] = min(o['thief_min_dist_tiles_during_fade'] for o in out)
# reduced == full on dot pixels (same pellet state)?
res['dec_full_vs_dec_red_dot_series_max_abs_L'] = round(float(np.abs(series['dec_full'] - series['dec_red']).max()), 2)
# flash pairs on any dot: count opposing transitions >= 10 % Y within 1 s (WCAG-style), per dot
Yser = ((series['dec_full'] + 16) / 116) ** 3
fl = 0
for j in range(len(cells)):
    y = Yser[:, j]
    ev = [k for k in range(1, NF) if abs(y[k] - y[k - 1]) >= 0.10 * max(y[k], y[k - 1])]
    fl = max(fl, max((sum(1 for e in ev if 0 <= (e - t) % NF < 60) for t in range(NF)), default=0))
res['max_opposing_steps_per_dot_in_1s'] = fl
res['per_dot'] = out
(HERE / 'p7-pellets.json').write_text(json.dumps(res, indent=1))
print(json.dumps({k: v for k, v in res.items() if k != 'per_dot'}))
