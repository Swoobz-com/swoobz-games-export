"""CONTRAST GATE (Tim, S44): every figure must read >= 2.0 against the lane stone.

Measures the figure's mean body ink - the alpha-255 pixels of idle-front cell 0 of the shipped sheet, so the
antialiased rim and the board behind it are excluded - and takes its WCAG 2.1 relative
luminance ratio against the reference lane stone recorded in cast-config.json.

    python output/spine-s41/<figure>/_contrast.py
"""
import json, sys, os
import numpy as np
from PIL import Image

FIGURE = os.path.basename(os.path.dirname(os.path.abspath(__file__)))
CAST = 'output/spine-s41'
ROOT = CAST + '/' + FIGURE
CFG = json.load(open(CAST + '/cast-config.json'))

def merge(d, o):
    out = dict(d)
    for k, v in o.items():
        out[k] = dict(out[k], **v) if isinstance(v, dict) and isinstance(out.get(k), dict) else v
    return out

F = merge(CFG['defaults'], CFG['figures'][FIGURE])
CON = F['contrast']

def lin(c):
    c = np.asarray(c, float) / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)

def relL(rgb):
    r, g, b = lin(rgb[..., 0]), lin(rgb[..., 1]), lin(rgb[..., 2])
    return 0.2126 * r + 0.7152 * g + 0.0722 * b

def lstar(rgb):
    Y = relL(np.asarray(rgb, float))
    return np.where(Y > 0.008856, 116 * np.cbrt(Y) - 16, 903.3 * Y)

sh = json.load(open(ROOT + '/sheets/sheets.json'))
cw, ch = sh['sheets']['idle-front'].get('cell_px', sh['sheets']['idle-front']['cell'])   # the SHIPPED cell (2x), not the board-px cell
im = np.asarray(Image.open(ROOT + '/sheets/idle-front.png').convert('RGBA').crop((0, 0, cw, ch))).astype(float)
m = im[..., 3] >= 255
ink = im[..., :3][m].mean(0)

def wcag(a, b):
    L1, L2 = relL(a), relL(b)
    hi, lo = max(L1, L2), min(L1, L2)
    return (hi + 0.05) / (lo + 0.05)

ref = np.array(CON['lane_stone_reference']['rgb'], float)             # the gate: the LIGHTER posed plate (worst case)
ref_dark = np.array(CON['lane_stone_reference_darker']['rgb'], float)  # reported only
ratio = wcag(ink, ref)
ratio_dark = wcag(ink, ref_dark)
need = CON['min_ratio_vs_lane_stone']
ok = ratio >= need

print('%s  ink rgb [%.1f %.1f %.1f] L* %.1f  (%d alpha-255 px of idle-front cell 0)'
      % (FIGURE.upper(), ink[0], ink[1], ink[2], lstar(ink), int(m.sum())))
print('  lane stone ref rgb [%.1f %.1f %.1f] L* %.1f  (%s)'
      % (ref[0], ref[1], ref[2], CON['lane_stone_reference']['L_star'], CON['lane_stone_reference']['provenance']))
print('  WCAG ratio %.3f vs the lighter plate (THE GATE)   %.3f vs the darker plate [%.1f %.1f %.1f] (reported)   need >= %.2f   %s'
      % (ratio, ratio_dark, ref_dark[0], ref_dark[1], ref_dark[2], need, 'PASS' if ok else 'FAIL'))
json.dump({'figure': FIGURE, 'ink_rgb': [round(float(v), 2) for v in ink], 'ink_Lstar': round(float(lstar(ink)), 2),
           'alpha255_px': int(m.sum()), 'sheet_scale': sh['sheets']['idle-front'].get('scale', 1),
           'reference_rgb': CON['lane_stone_reference']['rgb'], 'ratio': round(float(ratio), 4),
           'reference_rgb_darker': CON['lane_stone_reference_darker']['rgb'], 'ratio_vs_darker': round(float(ratio_dark), 4),
           'min_ratio': need, 'pass': bool(ok)}, open(ROOT + '/_contrast.json', 'w'), indent=1)
sys.exit(0 if ok else 1)
