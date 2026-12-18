"""Provenance of the re-rendered v1 lanes: decode the SAME frame from the proof-v1 MP4 and the round-2 MP4 (1x) and compare the v1 lane
panel pixel by pixel (both are H.264 at crf 14, so a small residual is codec noise; a wrong pose or offset shows as a large one).
usage: python provenance_v1.py <scratch>
"""
import json, subprocess, sys, shutil
from pathlib import Path
import numpy as np
from PIL import Image

PROOF = Path(__file__).resolve().parent.parent
V1 = PROOF.parent / 'proof-v1'
TMP = Path(sys.argv[1])
FF = shutil.which('ffmpeg')
GAP, BAR_T = 4, 16


def frame(mp4, k):
    out = TMP / f'prov_{mp4.stem}_{k}.png'
    subprocess.run([FF, '-y', '-loglevel', 'error', '-i', str(mp4), '-vf', f'select=eq(n\\,{k})', '-vframes', '1', str(out)], check=True)
    a = np.asarray(Image.open(out).convert('RGB')).astype(np.int16)
    out.unlink()
    return a


def panel(a, ncol, ci, ph):
    W = a.shape[1]
    pw = (W - (ncol + 1) * GAP) // ncol
    x = GAP + ci * (pw + GAP)
    return a[BAR_T:BAR_T + ph, x:x + pw]


res = {}
for name, v1col, v1n, r2col, r2n, ks in (('thief-main', 1, 3, 0, 3, (40, 100, 145, 205, 290)), ('cyan-main', 0, 2, 0, 3, (40, 150, 260, 360))):
    diffs = []
    for k in ks:
        a1 = frame(V1 / 'video' / f'{name}-1x.mp4', k)
        a2 = frame(PROOF / 'video' / f'{name}-1x.mp4', k)
        ph = min(a1.shape[0], a2.shape[0]) - BAR_T - 26 - 2 * GAP          # the panel only (label bars excluded)
        p1, p2 = panel(a1, v1n, v1col, ph), panel(a2, r2n, r2col, ph)
        h, w = min(p1.shape[0], p2.shape[0]), min(p1.shape[1], p2.shape[1])
        d = np.abs(p1[:h, :w] - p2[:h, :w])
        diffs.append({'k': k, 'mean_abs_0_255': round(float(d.mean()), 3), 'p99': float(np.percentile(d, 99)), 'max': int(d.max()),
                      'px_over_40': int((d.max(axis=2) > 40).sum())})
    res[name] = diffs
(PROOF / 'build' / 'provenance-v1.json').write_text(json.dumps(res, indent=1))
print(json.dumps(res, indent=1))
