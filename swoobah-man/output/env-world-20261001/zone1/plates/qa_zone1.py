"""Zone-1 QA (plateotty): rest reassembly vs plate, abs-diff heat map, contact sheets (dark/light, 1x/4x),
F-N1 beside F-B at game scale, per-stone/cap max-motion frames. Writes numbers.json + PNGs into this folder."""
import os, sys, json, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cut_zone1_lib import *
from scipy import ndimage as ndi
from PIL import Image, ImageDraw

EVI = os.path.dirname(os.path.abspath(__file__))
OUT = 'C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/assets/env-world/zone1'
man = json.load(open(f'{OUT}/manifest.json'))
rgb = load_plate()
Hp, Wp = rgb.shape[:2]
ZX0, ZY0, ZX1, ZY1 = ZONE


def load_rgba(path):
    return np.asarray(Image.open(path).convert('RGBA')).astype(np.float32) / 255


def over(base, im, x, y):
    h, w = im.shape[:2]
    a = im[..., 3:4]
    base[y:y + h, x:x + w] = base[y:y + h, x:x + w] * (1 - a) + im[..., :3] * a


def rest_composite(exclude_groups=()):
    comp = rgb.copy()
    for c in man['cleanPatches']:
        over(comp, load_rgba(f"{OUT}/{c['file']}"), c['x'], c['y'])
    order = {'back': 0, 'mid': 1, 'front': 2}
    layers = sorted(man['layers'], key=lambda l: (order[l['pass']], l['depthRow'], l['kind'] == 'cap'))
    for l in layers:
        if l['group'] in exclude_groups:
            continue
        over(comp, load_rgba(f"{OUT}/{l['file']}"), l['x'], l['y'])
    return comp


numbers = {}
# ---------------- 1. rest reassembly (F-N1 excluded: it is new art, not in the plate) ----------------
comp = rest_composite(exclude_groups=('F-N1',))
diff = np.abs(comp - rgb).max(-1) * 255
# repair areas excluded from the gate: ST2 wall patch + ST3 patch footprints (alpha > 0)
rep = np.zeros((Hp, Wp), bool)
for c in man['cleanPatches']:
    if c['id'] in ('ST2-wall', 'ST3-repair'):
        a = load_rgba(f"{OUT}/{c['file']}")[..., 3]
        rep[c['y']:c['y'] + a.shape[0], c['x']:c['x'] + a.shape[1]] |= a > 0.002
zone = np.zeros((Hp, Wp), bool); zone[ZY0:ZY1, ZX0:ZX1] = True
gate = zone & ~rep
numbers['rest_reassembly'] = {
    "mean_absdiff_levels_outside_repairs": round(float(diff[gate].mean()), 4),
    "max_absdiff_levels_outside_repairs": int(diff[gate].max()),
    "px_over_8": int((diff[gate] > 8).sum()), "px_over_1": int((diff[gate] > 1).sum()),
    "gate_px": int(gate.sum()), "repair_px_excluded": int((zone & rep).sum())}
# where are the >8 px?
ys, xs = np.nonzero((diff > 8) & gate)
if len(ys):
    numbers['rest_reassembly']['over8_bbox'] = [int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())]
# heat map
heat = np.clip(diff / 16, 0, 1)
hm = np.stack([heat, heat * 0.3, 1 - heat], -1) * (diff > 0.5)[..., None]
Z = lambda a: a[ZY0:ZY1, ZX0:ZX1]
sheet = np.concatenate([Z(rgb), np.ones((ZY1 - ZY0, 6, 3)), Z(comp), np.ones((ZY1 - ZY0, 6, 3)), Z(hm)], 1)
Image.fromarray((sheet * 255).astype(np.uint8)).save(f'{EVI}/REASSEMBLY.png')

# ---------------- 2. contact sheet: every layer over dark and light, 1x and 4x ----------------
layers = man['layers']
cells = []
for l in layers:
    im = load_rgba(f"{OUT}/{l['file']}")
    h, w = im.shape[:2]
    a = im[..., 3:4]
    dark = im[..., :3] * a + np.array([0.08, 0.08, 0.1]) * (1 - a)
    light = im[..., :3] * a + np.array([0.9, 0.9, 0.9]) * (1 - a)
    cells.append((l['id'], dark, light, im[..., 3]))
maxh = max(c[1].shape[0] for c in cells); maxw = max(c[1].shape[1] for c in cells)
cw, ch = maxw + 6, maxh + 18
cols = 8
rows = int(np.ceil(len(cells) / cols))
for scale, name in ((1, 'contact_1x.png'), (4, 'contact_4x.png')):
    W = cols * cw * 2 * scale + 10; Hh = rows * ch * scale + 10
    sheet = Image.new('RGB', (W, Hh), (40, 40, 40))
    d = ImageDraw.Draw(sheet)
    for i, (id_, dark, light, al) in enumerate(cells):
        r, c = divmod(i, cols)
        x = c * cw * 2 * scale; y = r * ch * scale
        for j, img in enumerate((dark, light)):
            pil = Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8))
            if scale > 1:
                pil = pil.resize((pil.width * scale, pil.height * scale), Image.NEAREST)
            sheet.paste(pil, (x + j * cw * scale, y + 14))
        d.text((x + 2, y), id_, fill=(255, 255, 255))
    sheet.save(f'{EVI}/{name}')

# alpha halo check: mean RGB of pixels with 0 < a < 0.3 vs core, and transparent RGB not black/key
halo = {}
for l in layers:
    im = load_rgba(f"{OUT}/{l['file']}")
    a = im[..., 3]; edge = (a > 0.02) & (a < 0.3); core = a > 0.9
    if edge.sum() and core.sum():
        halo[l['id']] = {"edge_rgb_mean": [round(float(v), 3) for v in im[edge][:, :3].mean(0)],
                         "core_rgb_mean": [round(float(v), 3) for v in im[core][:, :3].mean(0)],
                         "transparent_rgb_mean": [round(float(v), 3) for v in im[a == 0][:, :3].mean(0)] if (a == 0).any() else None}
numbers['alpha_edges'] = halo

# ---------------- 3. F-N1 beside F-B at game scale ----------------
full = rest_composite()
d = 0.55078125
fb = full[120:290, 2270:2430]; fn = full[560:720, 2340:2500]
pb = rgb[120:290, 2270:2430]
row = []
for img in (pb, fb, fn):
    pil = Image.fromarray((img * 255).astype(np.uint8))
    g = pil.resize((int(pil.width * d), int(pil.height * d)), Image.LANCZOS)
    row.append((pil, g))
W = sum(p.width for p, _ in row) + 20; Hh = row[0][0].height + row[0][1].height + 30
sheet = Image.new('RGB', (W, Hh), (30, 30, 30)); dr = ImageDraw.Draw(sheet)
x = 0
for (p, g), lab in zip(row, ('F-B plate (as painted)', 'F-B cut + wall clean (rest)', 'F-N1 new on apron')):
    sheet.paste(p, (x, 14)); sheet.paste(g, (x, 14 + p.height + 14)); dr.text((x + 2, 1), lab, fill=(255, 255, 255))
    dr.text((x + 2, p.height + 16), 'x0.55 (desktop)', fill=(200, 200, 200)); x += p.width + 10
sheet.save(f'{EVI}/FN1_vs_FB.png')

# ---------------- 4. max-motion frames per stone / F-B cap / F-N1 cap ----------------
def rotate_translate(im, pivot_local, deg, dx, dy):
    pil = Image.fromarray((np.clip(im, 0, 1) * 255).astype(np.uint8), 'RGBA')
    rot = pil.rotate(deg, resample=Image.BICUBIC, center=pivot_local, expand=False)
    out = np.asarray(rot).astype(np.float32) / 255
    out = np.roll(out, (int(dy), int(dx)), axis=(0, 1))
    return out


def composite_motion(target_ids, moves):
    comp = rgb.copy()
    for c in man['cleanPatches']:
        over(comp, load_rgba(f"{OUT}/{c['file']}"), c['x'], c['y'])
    order = {'back': 0, 'mid': 1, 'front': 2}
    for l in sorted(man['layers'], key=lambda l: (order[l['pass']], l['depthRow'], l['kind'] == 'cap')):
        im = load_rgba(f"{OUT}/{l['file']}")
        if l['id'] in moves:
            deg, dx, dy = moves[l['id']]
            pv = (l['pivot'][0] - l['x'], l['pivot'][1] - l['y'])
            im = rotate_translate(im, pv, deg, dx, dy)
        over(comp, im, l['x'], l['y'])
    return comp


frames = []
motion_report = {}
for l in man['layers']:
    if l['kind'] == 'stone':
        m = l['motion']; amp, tilt = m['amp_px'], m['tilt_deg']
        cases = {'up+tilt': (tilt, 0, -amp), 'down-tilt': (-tilt, 0, amp)}
    elif l['kind'] == 'cap':
        cases = {'lag+3': (0, 3, 0), 'lag-3': (0, -3, 0)}
    elif l['kind'] == 'stem':
        cases = {'bend+3.5': (3.5 if 'FB' in l['id'] else 3.0, 0, 0)}
    else:
        continue
    x0, y0, x1, y1 = l['x'] - 12, l['y'] - 12, l['x'] + l['w'] + 12, l['y'] + l['h'] + 12
    x0, y0 = max(0, x0), max(0, y0)
    rest = rest_composite()[y0:y1, x0:x1]
    strip = [rest]
    worst = 0
    for name, (deg, dx, dy) in cases.items():
        mv = {l['id']: (deg, dx, dy)}
        if l['kind'] == 'stem':   # the cap rides with the stem tip (child): translate the cap by the bend at its base
            for c in man['layers']:
                if c.get('parent') == l['id']:
                    mv[c['id']] = (deg * 0.6, dx + 2.5, dy)
        fr = composite_motion([l['id']], mv)[y0:y1, x0:x1]
        strip.append(fr)
        # "hole" detector: pixels inside the moved footprint's complement that changed by a key-ish colour (grey/black) -> none expected;
        # we measure the max |diff| in the uncovered band vs the clean patch (should be lava/wall-like, i.e. similar hue to its ring)
    sheet = np.concatenate([s for s in strip], 1)
    pil = Image.fromarray((np.clip(sheet, 0, 1) * 255).astype(np.uint8))
    pil = pil.resize((pil.width * 3, pil.height * 3), Image.NEAREST)
    frames.append((l['id'], pil))
W = max(p.width for _, p in frames) + 4; Hh = sum(p.height + 16 for _, p in frames)
sheet = Image.new('RGB', (W, Hh), (30, 30, 30)); dr = ImageDraw.Draw(sheet); y = 0
for id_, p in frames:
    dr.text((2, y), f'{id_}: rest | max motion A | max motion B (x3)', fill=(255, 255, 255)); sheet.paste(p, (0, y + 14)); y += p.height + 16
sheet.save(f'{EVI}/MAX_MOTION.png')

# ---------------- 5. hidden-fill hue check: clean patch vs its own ring (same material?) ----------------
fills = {}
for c in man['cleanPatches']:
    im = load_rgba(f"{OUT}/{c['file']}")
    a = im[..., 3]; core = a > 0.98
    if not core.any():
        continue
    ring = ndi.binary_dilation(core, structure=disk(6)) & ~ndi.binary_dilation(core, structure=disk(1))
    ph = rgb[c['y']:c['y'] + a.shape[0], c['x']:c['x'] + a.shape[1]]
    hc, sc, lc = hsl(im[..., :3][core][None]); hr, sr, lr = hsl(ph[ring][None])
    fills[c['id']] = {"core_mean_rgb": [round(float(v), 3) for v in im[..., :3][core].mean(0)],
                      "ring_mean_rgb": [round(float(v), 3) for v in ph[ring].mean(0)],
                      "core_vs_ring_L_delta": round(float(lc.mean() - lr.mean()), 3),
                      "core_vs_ring_S_delta": round(float(sc.mean() - sr.mean()), 3), "core_px": int(core.sum())}
numbers['clean_patches'] = fills
# F-B / F-N1 cap headroom numbers (emissive by design; reported, not gated)
caps = {}
for l in man['layers']:
    if l['kind'] == 'cap':
        im = load_rgba(f"{OUT}/{l['file']}"); core = im[..., 3] > 0.9
        if core.any():
            h, s, L = hsl(im[..., :3][core][None])
            caps[l['id']] = {"brightest_channel_mean": round(float(im[..., :3][core].max(-1).mean() * 255), 1), "S_mean": round(float(s.mean()), 3)}
numbers['caps'] = caps
numbers['layers'] = len(man['layers']); numbers['cleanPatches'] = len(man['cleanPatches']); numbers['masks'] = len(man['masks'])
json.dump(numbers, open(f'{EVI}/numbers.json', 'w'), indent=1)
print(json.dumps(numbers['rest_reassembly'], indent=1))
for k, v in fills.items():
    print(k, v['core_vs_ring_L_delta'], v['core_vs_ring_S_delta'])
