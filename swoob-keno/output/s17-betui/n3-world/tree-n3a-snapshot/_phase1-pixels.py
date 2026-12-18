"""Phase 1 rendered-pixel checks: d14 numeral contrast/size and no-win dim."""
from pathlib import Path
from PIL import Image
import json
import numpy as np
import sys

root = Path(__file__).resolve().parent
contrast_dir = root / (sys.argv[1] if len(sys.argv) > 1 else 'output/chest-contrast-phase1')
probe_dir = root / (sys.argv[2] if len(sys.argv) > 2 else 'output/chest-probe-phase1')

def rgb(path):
    return np.asarray(Image.open(path).convert('RGB'), dtype=np.float64)

def relative_luminance(values):
    values = values / 255.0
    values = np.where(values <= .04045, values / 12.92, ((values + .055) / 1.055) ** 2.4)
    return .2126 * values[..., 0] + .7152 * values[..., 1] + .0722 * values[..., 2]

def contrast(a, b):
    la = relative_luminance(np.asarray(a, dtype=np.float64))
    lb = relative_luminance(np.asarray(b, dtype=np.float64))
    return float((max(la, lb) + .05) / (min(la, lb) + .05))

result = {'numeral': {}}
for view in ('desktop', 'pixel7', 'iphone14pro'):
    visible = rgb(contrast_dir / f'{view}-visible.png')
    background = rgb(contrast_dir / f'{view}-background.png')
    height = min(visible.shape[0], background.shape[0])
    width = min(visible.shape[1], background.shape[1])
    visible = visible[:height, :width]
    background = background[:height, :width]
    delta = np.max(np.abs(visible - background), axis=2)
    changed = delta > 24
    ys, xs = np.where(changed)
    if not len(xs):
        raise RuntimeError(f'{view}: numeral mask empty')
    lum = relative_luminance(visible)
    fill = changed & (lum >= np.percentile(lum[changed], 68))
    shadow = changed & (lum <= np.percentile(lum[changed], 28))
    fill_rgb = np.median(visible[fill], axis=0)
    shadow_rgb = np.median(visible[shadow], axis=0)
    ratio = contrast(fill_rgb, shadow_rgb)
    bbox_height_pct = 100 * (ys.max() - ys.min() + 1) / visible.shape[0]
    bbox_width_pct = 100 * (xs.max() - xs.min() + 1) / visible.shape[1]
    result['numeral'][view] = {
        'cream_rgb': [round(v, 2) for v in fill_rgb],
        'shadow_rgb': [round(v, 2) for v in shadow_rgb],
        'cream_vs_shadow_contrast': ratio,
        'changed_bbox_height_pct': bbox_height_pct,
        'changed_bbox_width_pct': bbox_width_pct,
        'pass': bool(ratio >= 4.5 and 55 <= bbox_height_pct <= 60),
    }
result['numeral']['pass'] = bool(all(value['pass'] for key, value in result['numeral'].items() if key != 'pass'))

dimmed = rgb(probe_dir / 'v21-nowin.png')
undimmed = rgb(probe_dir / 'v21-nowin-undimmed.png')
height = min(dimmed.shape[0], undimmed.shape[0])
width = min(dimmed.shape[1], undimmed.shape[1])
dimmed = dimmed[:height, :width]
undimmed = undimmed[:height, :width]
dim_l = relative_luminance(dimmed) * 255
a_l = relative_luminance(undimmed) * 255
changed = np.max(np.abs(dimmed - undimmed), axis=2) > 3
mean_drop = float(np.mean(a_l[changed] - dim_l[changed])) if np.any(changed) else 0.0
result['noWinDim'] = {'mean_luminance_drop_L': mean_drop, 'pass': bool(0 < mean_drop <= 15)}

print(json.dumps(result, indent=2))
(probe_dir / 'phase1-pixels.json').write_text(json.dumps(result, indent=2) + '\n', encoding='utf-8')
