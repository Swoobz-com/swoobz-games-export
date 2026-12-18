"""Rendered-pixel metrics for MOTION-SPEC-CHEST V2/V3/V8/V11/V12/V13."""
from pathlib import Path
from PIL import Image
import json
import numpy as np
import sys

ROOT = Path(__file__).resolve().parent
PROBE = ROOT / (sys.argv[1] if len(sys.argv) > 1 else 'output/chest-probe')
CONTRAST = ROOT / (sys.argv[2] if len(sys.argv) > 2 else 'output/chest-contrast')

def rgba(path): return np.asarray(Image.open(path).convert('RGBA'), dtype=np.int16)
def mad(a, b):
    h, w = min(a.shape[0], b.shape[0]), min(a.shape[1], b.shape[1])
    return float(np.abs(a[:h, :w, :3] - b[:h, :w, :3]).mean())
def changed(a, b, threshold=2):
    h, w = min(a.shape[0], b.shape[0]), min(a.shape[1], b.shape[1])
    return int((np.abs(a[:h, :w, :3] - b[:h, :w, :3]).max(axis=2) > threshold).sum())
def rel(values):
    values = np.asarray(values, dtype=np.float64) / 255
    values = np.where(values <= .04045, values / 12.92, ((values + .055) / 1.055) ** 2.4)
    return .2126 * values[..., 0] + .7152 * values[..., 1] + .0722 * values[..., 2]
def contrast(a, b):
    x, y = float(rel(a)), float(rel(b))
    return (max(x, y) + .05) / (min(x, y) + .05)

out = {}
a = rgba(PROBE / 'v2-neighbor-idle.png'); b = rgba(PROBE / 'v2-neighbor-picked.png')
h, w = a.shape[:2]; cx, cy = round(.35 * w), round(.66 * h); radius = max(6, round(.14 * min(w, h)))
ra = a[max(0, cy-radius):min(h, cy+radius+1), max(0, cx-radius):min(w, cx+radius+1)]
rb = b[max(0, cy-radius):min(h, cy+radius+1), max(0, cx-radius):min(w, cx+radius+1)]
out['V2'] = {'badge_mean_abs_diff': mad(ra, rb), 'badge_changed_pixels': changed(ra, rb), 'full_cell_changed_pixels': changed(a, b), 'pass': changed(ra, rb) == 0}

a = rgba(PROBE / 'v11-idle.png'); b = rgba(PROBE / 'v11-spent-a.png'); d = rgba(PROBE / 'v12-drawn.png'); stable = rgba(PROBE / 'v13-spent-b.png')
out['V11'] = {'mean_abs_diff': mad(a, b), 'pass': mad(a, b) >= 20}
out['V12'] = {'mean_abs_diff': mad(b, d), 'pass': mad(b, d) >= 18}
out['V13'] = {'mean_abs_diff': mad(b, stable), 'changed_pixels': changed(b, stable, 2), 'pass': mad(b, stable) <= .1}

visible = rgba(PROBE / 'v3-boat-visible.png'); hidden = rgba(PROBE / 'v3-boat-hidden.png')
height, width = min(visible.shape[0], hidden.shape[0]), min(visible.shape[1], hidden.shape[1])
visible, hidden = visible[:height, :width], hidden[:height, :width]
face = np.asarray(Image.open(ROOT / 'art/r3/deck/chest-work/raft-face-mask.png').convert('L').resize((width, height), Image.Resampling.NEAREST)) > 127
boat_delta = np.abs(visible[:, :, :3] - hidden[:, :, :3]).max(axis=2) > 3
covered = int((face & boat_delta).sum()); total = int(face.sum()); uncovered = 100 * (total - covered) / total
out['V3'] = {'method': 'live A/B at DPR4; numeral hidden; source face mask denominator', 'face_pixels': total, 'covered_pixels': covered, 'uncovered_pct': uncovered, 'pass': uncovered >= 70.7}

out['V8'] = {}
for view in ('desktop', 'pixel7', 'iphone14pro'):
    visible = rgba(CONTRAST / f'{view}-visible.png')[:, :, :3].astype(np.float64)
    background = rgba(CONTRAST / f'{view}-background.png')[:, :, :3].astype(np.float64)
    height, width = min(visible.shape[0], background.shape[0]), min(visible.shape[1], background.shape[1])
    visible, background = visible[:height, :width], background[:height, :width]
    delta = np.max(np.abs(visible - background), axis=2)
    mask = delta > 8
    luminance = rel(visible)
    fill = mask & (luminance >= np.percentile(luminance[mask], 68))
    shadow = mask & (luminance <= np.percentile(luminance[mask], 28))
    fill_rgb = np.median(visible[fill], axis=0)
    shadow_rgb = np.median(visible[shadow], axis=0)
    ratio = contrast(fill_rgb, shadow_rgb)
    out['V8'][view] = {'cream_rgb': fill_rgb.tolist(), 'shadow_rgb': shadow_rgb.tolist(), 'cream_vs_shadow': ratio, 'pass': ratio >= 4.5}
out['V8']['pass'] = all(value['pass'] for key, value in out['V8'].items() if key != 'pass')

print(json.dumps(out, indent=2))
(PROBE / 'pixels.json').write_text(json.dumps(out, indent=2) + '\n', encoding='utf-8')
