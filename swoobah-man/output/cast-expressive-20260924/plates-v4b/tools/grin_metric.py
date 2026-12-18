"""plates-v4b grin contrast at 1x: mouth render vs the SAME pose with the mouth slot hidden (rv.mjs hideRe), box-down 12 over 5 sub-px phases,
straight RGB over the lane board. Per phase: footprint = 1x px whose colour changes (> 1/255); dL = L*(with) - L*(without);
read_px = footprint px with |dL| >= 15; mean |dL| over the footprint; dark px (dL <= -15); light px (dL >= +15); read bbox w x h.
Also L_span_in_mouth (max - min L* over the footprint: the feature's own contrast), max/min L* minus the ring mean, and mouth-vs-body: mean L* of the footprint vs mean L* of a 2-px ring around it (the body the mouth sits on).
usage: python grin_metric.py <render dir> <key> [<key> ...] -> json"""
import sys, json
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
sys.path.insert(0, str(Path(__file__).parent))
from boardlib import on_board, srgb_to_L
D = Path(sys.argv[1]); res = {}
PH = [(0, 0), (6, 0), (0, 6), (6, 6), (3, 9)]
for key in sys.argv[2:]:
    a = np.asarray(Image.open(D / f'{key}.png').convert('RGBA')); b = np.asarray(Image.open(D / f'{key}_nm.png').convert('RGBA'))
    rows = []
    for ph in PH:
        wa, wb = on_board(a, ph=ph), on_board(b, ph=ph)
        fp = np.abs(wa - wb).max(-1) > 1.0
        La, Lb = srgb_to_L(wa), srgb_to_L(wb); dL = La - Lb
        ring = ndi.binary_dilation(fp, iterations=2) & ~fp
        rd = fp & (np.abs(dL) >= 15); ys, xs = np.nonzero(rd)
        rows.append({'footprint_px': int(fp.sum()), 'read_px': int(rd.sum()), 'dark_px': int((fp & (dL <= -15)).sum()), 'light_px': int((fp & (dL >= 15)).sum()),
                     'mean_abs_dL': round(float(np.abs(dL[fp]).mean()), 2), 'max_abs_dL': round(float(np.abs(dL[fp]).max()), 2),
                     'bbox_wh': [int(np.ptp(xs) + 1), int(np.ptp(ys) + 1)] if len(xs) else [0, 0],
                     'mouth_L': round(float(La[fp].mean()), 2), 'ring_L': round(float(La[ring].mean()), 2),
                     'L_span_in_mouth': round(float(La[fp].max() - La[fp].min()), 2), 'max_minus_ring_L': round(float(La[fp].max() - La[ring].mean()), 2), 'min_minus_ring_L': round(float(La[fp].min() - La[ring].mean()), 2)})
    agg = {k: [min(r[k] for r in rows), max(r[k] for r in rows)] for k in ('footprint_px', 'read_px', 'dark_px', 'light_px', 'mean_abs_dL', 'max_abs_dL', 'L_span_in_mouth', 'max_minus_ring_L', 'min_minus_ring_L')}
    agg['bbox_wh_min'] = [min(r['bbox_wh'][0] for r in rows), min(r['bbox_wh'][1] for r in rows)]
    agg['mouth_vs_ring_dL_mean'] = round(float(np.mean([r['mouth_L'] - r['ring_L'] for r in rows])), 2)
    res[key] = {'phases': rows, 'min_max': agg}
print(json.dumps({k: v['min_max'] for k, v in res.items()}, indent=0))
if len(sys.argv) > 2: Path(D / 'grin_metric.json').write_text(json.dumps(res, indent=1))
